from typing import Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.models.tourism import Destination
from app.schemas.common import PaginatedResponse
from app.schemas.tourism import DestinationDetailOut, DestinationOut
from app.utils.geo import haversine_km

router = APIRouter(prefix="/destinations", tags=["Destinations"])


@router.get("", response_model=PaginatedResponse[DestinationOut])
def list_destinations(
    q: Optional[str] = None,
    category: Optional[str] = None,
    season: Optional[str] = None,
    max_daily_cost: Optional[float] = None,
    min_sustainability: Optional[int] = None,
    featured_only: bool = False,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    radius_km: Optional[float] = None,
    page: int = Query(1, ge=1),
    page_size: int = Query(12, ge=1, le=50),
    db: Session = Depends(get_db),
):
    query = db.query(Destination)
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                Destination.name.ilike(like),
                Destination.state.ilike(like),
                Destination.description.ilike(like),
            )
        )
    if category:
        query = query.filter(Destination.category.ilike(f"%{category.strip()}%"))
    if max_daily_cost is not None:
        query = query.filter(Destination.avg_daily_cost_inr <= max_daily_cost)
    if min_sustainability is not None:
        query = query.filter(Destination.sustainability_score >= min_sustainability)
    if featured_only:
        query = query.filter(Destination.is_featured.is_(True))

    rows = query.order_by(Destination.popularity_score.desc()).all()

    filtered = []
    for d in rows:
        if season:
            if not any(season.lower() in s.lower() for s in d.best_seasons):
                continue
        dist = haversine_km(lat, lon, d.latitude, d.longitude) if (lat is not None and lon is not None) else None
        if radius_km is not None and dist is not None and dist > radius_km:
            continue
        out = DestinationOut.model_validate(d)
        out.distance_km = dist
        filtered.append(out)

    total = len(filtered)
    start = (page - 1) * page_size
    return PaginatedResponse(
        items=filtered[start : start + page_size],
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/{destination_id}", response_model=DestinationDetailOut)
def get_destination(destination_id: int, db: Session = Depends(get_db)):
    dest = (
        db.query(Destination)
        .options(joinedload(Destination.attractions))
        .filter(Destination.id == destination_id)
        .first()
    )
    if not dest:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Destination not found.")
    return dest
