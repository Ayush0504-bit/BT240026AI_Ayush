"""Photo storage backends (local /uploads directory or Cloudinary)."""

import base64
import hashlib
import time
import uuid
from abc import ABC, abstractmethod
from pathlib import Path
from urllib.parse import urlparse

import httpx

from app.core.config import settings

UPLOADS_DIR = Path(__file__).resolve().parents[2] / "uploads"


class StorageBackend(ABC):
    """Abstract interface for persisting validated meal images."""

    @abstractmethod
    def save(self, data: bytes, *, extension: str, content_type: str) -> str:
        """Persist image bytes and return a public URL or path for the frontend."""


class LocalStorageBackend(StorageBackend):
    """Stores images under backend/uploads and serves them at /uploads/<filename>."""

    def __init__(self, base_dir: Path = UPLOADS_DIR, public_prefix: str = "/uploads") -> None:
        self.base_dir = base_dir
        self.public_prefix = public_prefix.rstrip("/")

    def save(self, data: bytes, *, extension: str, content_type: str) -> str:
        _ = content_type
        self.base_dir.mkdir(parents=True, exist_ok=True)
        clean_ext = extension.lstrip(".").lower()
        filename = f"{uuid.uuid4()}.{clean_ext}"
        file_path = self.base_dir / filename
        file_path.write_bytes(data)
        return f"{self.public_prefix}/{filename}"


class CloudinaryStorageBackend(StorageBackend):
    """Uploads meal photos to Cloudinary using a signed CLOUDINARY_URL upload."""

    def __init__(
        self,
        cloudinary_url: str,
        *,
        transport: httpx.BaseTransport | None = None,
    ) -> None:
        parsed = urlparse(cloudinary_url)
        if parsed.scheme != "cloudinary" or not (
            parsed.username and parsed.password and parsed.hostname
        ):
            raise ValueError("Invalid CLOUDINARY_URL format.")
        self.api_key = parsed.username
        self.api_secret = parsed.password
        self.cloud_name = parsed.hostname
        self.transport = transport

    def save(self, data: bytes, *, extension: str, content_type: str) -> str:
        _ = extension
        timestamp = str(int(time.time()))
        folder = "fitcoach/meals"
        signature_base = f"folder={folder}&timestamp={timestamp}{self.api_secret}"
        signature = hashlib.sha1(signature_base.encode("utf-8")).hexdigest()

        encoded = base64.standard_b64encode(data).decode("ascii")
        data_uri = f"data:{content_type};base64,{encoded}"

        upload_url = f"https://api.cloudinary.com/v1_1/{self.cloud_name}/image/upload"
        with httpx.Client(timeout=15.0, transport=self.transport) as client:
            response = client.post(
                upload_url,
                data={
                    "file": data_uri,
                    "folder": folder,
                    "api_key": self.api_key,
                    "timestamp": timestamp,
                    "signature": signature,
                },
            )
            response.raise_for_status()
            payload = response.json()

        return str(payload["secure_url"])


def get_storage_backend() -> StorageBackend:
    """Select local or Cloudinary image storage based on STORAGE_BACKEND env."""
    if settings.STORAGE_BACKEND == "cloudinary" and settings.CLOUDINARY_URL.strip():
        return CloudinaryStorageBackend(settings.CLOUDINARY_URL)
    return LocalStorageBackend()
