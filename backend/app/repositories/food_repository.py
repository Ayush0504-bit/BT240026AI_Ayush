"""Thin database repository helpers for food catalog queries and caching."""

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import Food, FoodSource


def _trigrams(text: str) -> set[str]:
    """Generate PostgreSQL pg_trgm-style 3-character padded trigrams."""
    padded = f"  {text} "
    return {padded[i : i + 3] for i in range(max(0, len(padded) - 2))}


def trigram_similarity(first: str, second: str) -> float:
    """Compute Jaccard similarity over padded trigrams (mirrors pg_trgm similarity)."""
    if not first or not second:
        return 0.0
    a = _trigrams(first)
    b = _trigrams(second)
    union_len = len(a | b)
    if union_len == 0:
        return 0.0
    return len(a & b) / union_len


def _is_postgres(db: Session) -> bool:
    bind = db.get_bind()
    return bind is not None and bind.dialect.name == "postgresql"


def get_food_by_normalized_name(db: Session, name_normalized: str) -> Food | None:
    """Fetch a food row by exact normalized name."""
    stmt = select(Food).where(Food.name_normalized == name_normalized)
    return db.scalar(stmt)


def find_fuzzy_food_match(
    db: Session,
    name_normalized: str,
    *,
    threshold: float = 0.45,
) -> Food | None:
    """Return the best matching Food above the trigram similarity threshold."""
    if _is_postgres(db):
        sim_expr = func.similarity(Food.name_normalized, name_normalized)
        stmt = select(Food).where(sim_expr >= threshold).order_by(sim_expr.desc()).limit(1)
        return db.scalar(stmt)

    # Pure-Python trigram similarity for local SQLite test runs.
    candidates = db.scalars(select(Food)).all()
    best_food: Food | None = None
    best_score = 0.0
    for candidate in candidates:
        score = trigram_similarity(name_normalized, candidate.name_normalized)
        if score >= threshold and score > best_score:
            best_score = score
            best_food = candidate
    return best_food


def search_foods_by_query(
    db: Session,
    *,
    raw_query: str,
    normalized_query: str,
    limit: int = 10,
) -> list[Food]:
    """Search foods by ILIKE / trigram similarity, returning up to `limit` items."""
    trimmed = raw_query.strip()
    if not trimmed:
        return list(db.scalars(select(Food).order_by(Food.name.asc()).limit(limit)).all())

    pattern = f"%{trimmed}%"
    norm_pattern = f"%{normalized_query}%" if normalized_query else pattern

    if _is_postgres(db):
        sim_expr = func.similarity(Food.name_normalized, normalized_query)
        stmt = (
            select(Food)
            .where(
                or_(
                    Food.name.ilike(pattern),
                    Food.name_normalized.ilike(norm_pattern),
                    sim_expr >= 0.25,
                )
            )
            .order_by(sim_expr.desc(), Food.name.asc())
            .limit(limit)
        )
        return list(db.scalars(stmt).all())

    # SQLite: ILIKE first, then top up with trigram fuzzy matches if needed.
    direct_matches = list(
        db.scalars(
            select(Food)
            .where(or_(Food.name.ilike(pattern), Food.name_normalized.ilike(norm_pattern)))
            .order_by(Food.name.asc())
            .limit(limit)
        ).all()
    )
    if len(direct_matches) >= limit or not normalized_query:
        return direct_matches[:limit]

    seen_ids = {item.id for item in direct_matches}
    scored_extras: list[tuple[float, Food]] = []
    for candidate in db.scalars(select(Food)).all():
        if candidate.id in seen_ids:
            continue
        score = trigram_similarity(normalized_query, candidate.name_normalized)
        if score >= 0.25:
            scored_extras.append((score, candidate))

    scored_extras.sort(key=lambda pair: pair[0], reverse=True)
    needed = limit - len(direct_matches)
    return direct_matches + [food for _, food in scored_extras[:needed]]


def create_food_entry(
    db: Session,
    *,
    name: str,
    name_normalized: str,
    category: str,
    source: FoodSource,
    kcal_100g: float,
    protein_100g: float,
    carbs_100g: float,
    fat_100g: float,
    default_serving_grams: float = 100.0,
) -> Food:
    """Persist a food record (used for caching USDA results) and return it."""
    existing = get_food_by_normalized_name(db, name_normalized)
    if existing is not None:
        return existing

    food = Food(
        name=name[:200],
        name_normalized=name_normalized[:200],
        category=category[:100],
        source=source,
        kcal_100g=round(max(0.0, kcal_100g), 1),
        protein_100g=round(max(0.0, protein_100g), 1),
        carbs_100g=round(max(0.0, carbs_100g), 1),
        fat_100g=round(max(0.0, fat_100g), 1),
        default_serving_grams=round(max(1.0, default_serving_grams), 1),
    )
    db.add(food)
    db.commit()
    db.refresh(food)
    return food
