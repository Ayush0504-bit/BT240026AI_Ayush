"""Image safety checks (magic bytes, size limit, EXIF strip) and AI vision pipeline."""

import json
import logging
import re
from io import BytesIO

from fastapi import HTTPException, status
from PIL import Image, ImageOps, UnidentifiedImageError
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy.orm import Session

from app.models import MealType
from app.schemas.meal import AnalyzedFoodItemResponse, AnalyzeMealResponse, MacroTotalsResponse
from app.services.llm import LLMClient, LLMProviderError, get_llm_client
from app.services.nutrition_lookup import calculate_item, match_food
from app.services.storage import StorageBackend, get_storage_backend

logger = logging.getLogger(__name__)

MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
MAX_IMAGE_DIMENSION = 1280


class _VisionFoodDetection(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    grams: float = Field(gt=0, le=5000)
    confidence: float = Field(ge=0.0, le=1.0)


class _VisionAnalysisOutput(BaseModel):
    items: list[_VisionFoodDetection] = Field(min_length=1)


def detect_image_signature(raw_bytes: bytes) -> tuple[str, str, str] | None:
    """Inspect magic bytes to accept only real JPEG, PNG, or WebP images."""
    if raw_bytes.startswith(b"\xff\xd8\xff"):
        return ("image/jpeg", "jpg", "JPEG")
    if raw_bytes.startswith(b"\x89PNG\r\n\x1a\n"):
        return ("image/png", "png", "PNG")
    if len(raw_bytes) >= 12 and raw_bytes[:4] == b"RIFF" and raw_bytes[8:12] == b"WEBP":
        return ("image/webp", "webp", "WEBP")
    return None


def validate_and_sanitize_image(raw_bytes: bytes) -> tuple[bytes, str, str]:
    """Validate size/signature, resize <=1280px, and strip EXIF/GPS via re-encoding."""
    if not raw_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please upload a valid meal photo.",
        )

    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail="Image must be 5 MB or smaller.",
        )

    detected = detect_image_signature(raw_bytes)
    if detected is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image format. Please upload a JPEG, PNG, or WebP photo.",
        )

    mime_type, ext, pil_format = detected
    try:
        with Image.open(BytesIO(raw_bytes)) as img:
            transposed = ImageOps.exif_transpose(img)
            if pil_format == "JPEG" and transposed.mode not in ("RGB", "L"):
                clean_img = transposed.convert("RGB")
            elif pil_format == "WEBP" and transposed.mode not in ("RGB", "RGBA"):
                clean_img = transposed.convert("RGB")
            else:
                clean_img = transposed.copy()

        clean_img.thumbnail((MAX_IMAGE_DIMENSION, MAX_IMAGE_DIMENSION))
        output = BytesIO()
        save_kwargs = {"quality": 88} if pil_format in {"JPEG", "WEBP"} else {}
        clean_img.save(output, format=pil_format, **save_kwargs)
        return output.getvalue(), mime_type, ext
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Could not process the uploaded image. Please choose another photo.",
        ) from exc


def _strip_markdown_fences(raw_text: str) -> str:
    """Remove optional ```json ... ``` markdown code fences around LLM output."""
    cleaned = raw_text.strip()
    fence_match = re.match(
        r"^```(?:json)?\s*(.*?)\s*```$", cleaned, flags=re.DOTALL | re.IGNORECASE
    )
    if fence_match:
        return fence_match.group(1).strip()
    return cleaned


def _build_vision_prompt(meal_type: MealType | None, *, strict_retry: bool = False) -> str:
    """Construct the strict JSON-only prompt asking for food names and gram weights."""
    meal_hint = f"The user selected meal type: {meal_type.value}. " if meal_type else ""
    retry_note = (
        "IMPORTANT: Your previous reply was not valid JSON. Return ONLY raw JSON with no markdown. "
        if strict_retry
        else ""
    )
    return (
        f"{retry_note}{meal_hint}"
        "Identify every distinct food item visible in this meal photo and estimate the portion "
        "weight in grams and your confidence (0 to 1). Do NOT compute calories or macros. "
        "Respond with JSON ONLY matching this exact schema: "
        '{"items":[{"name": "Food Name", "grams": 150, "confidence": 0.9}]}'
    )


def _parse_vision_output(raw_text: str) -> _VisionAnalysisOutput:
    """Strip markdown fences, parse JSON, and validate against the Pydantic schema."""
    stripped = _strip_markdown_fences(raw_text)
    data = json.loads(stripped)
    return _VisionAnalysisOutput.model_validate(data)


def analyze_meal_photo(
    db: Session,
    *,
    raw_bytes: bytes,
    meal_type: MealType | None = None,
    llm_client: LLMClient | None = None,
    storage_backend: StorageBackend | None = None,
) -> AnalyzeMealResponse:
    """Validate/store image, detect foods via LLM (with 1 JSON retry), and compute macros."""
    sanitized_bytes, mime_type, ext = validate_and_sanitize_image(raw_bytes)
    storage = storage_backend or get_storage_backend()
    photo_url = storage.save(sanitized_bytes, extension=ext, content_type=mime_type)

    llm = llm_client or get_llm_client()
    parsed: _VisionAnalysisOutput | None = None

    for attempt in range(2):
        prompt = _build_vision_prompt(meal_type, strict_retry=(attempt == 1))
        try:
            raw_reply = llm.analyze_image(sanitized_bytes, mime_type, prompt)
            parsed = _parse_vision_output(raw_reply)
            break
        except (LLMProviderError, ValueError, json.JSONDecodeError, ValidationError) as exc:
            logger.warning("Vision analysis attempt %d failed: %s", attempt + 1, type(exc).__name__)

    if parsed is None:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="We couldn't analyze this photo, please try again",
        )

    draft_items: list[AnalyzedFoodItemResponse] = []
    total_kcal = 0.0
    total_protein = 0.0
    total_carbs = 0.0
    total_fat = 0.0

    for detected in parsed.items:
        grams = round(detected.grams, 1)
        matched_food = match_food(db, detected.name)

        if matched_food is not None:
            calc = calculate_item(matched_food, grams)
            draft_items.append(
                AnalyzedFoodItemResponse(
                    food_id=matched_food.id,
                    name=matched_food.name,
                    grams=grams,
                    kcal=calc.kcal,
                    protein=calc.protein,
                    carbs=calc.carbs,
                    fat=calc.fat,
                    confidence=round(detected.confidence, 2),
                    unmatched=False,
                    kcal100g=matched_food.kcal_100g,
                    protein100g=matched_food.protein_100g,
                    carbs100g=matched_food.carbs_100g,
                    fat100g=matched_food.fat_100g,
                )
            )
            total_kcal = round(total_kcal + calc.kcal, 1)
            total_protein = round(total_protein + calc.protein, 1)
            total_carbs = round(total_carbs + calc.carbs, 1)
            total_fat = round(total_fat + calc.fat, 1)
        else:
            # Keep unmatched items so the user can swap/select a known food in the editor.
            lowered_confidence = round(min(detected.confidence, 0.45), 2)
            draft_items.append(
                AnalyzedFoodItemResponse(
                    food_id=None,
                    name=detected.name.strip(),
                    grams=grams,
                    kcal=0.0,
                    protein=0.0,
                    carbs=0.0,
                    fat=0.0,
                    confidence=lowered_confidence,
                    unmatched=True,
                )
            )

    return AnalyzeMealResponse(
        photo_url=photo_url,
        items=draft_items,
        totals=MacroTotalsResponse(
            kcal=total_kcal,
            protein=total_protein,
            carbs=total_carbs,
            fat=total_fat,
        ),
    )
