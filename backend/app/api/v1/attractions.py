from typing import List, Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.tourism import Attraction, HiddenGem, VerificationStatus
from app.models.user import User
from app.schemas.tourism import AttractionOut, HiddenGemCreate, HiddenGemOut
from app.utils.geo import haversine_km

router = APIRouter(tags=["Attractions & Hidden Gems"])


@router.get("/attractions", response_model=List[AttractionOut])
def list_attractions(
    destination_id: Optional[int] = None,
    category: Optional[str] = None,
    indoor_only: bool = False,
    db: Session = Depends(get_db),
):
    query = db.query(Attraction)
    if destination_id is not None:
        query = query.filter(Attraction.destination_id == destination_id)
    if category:
        query = query.filter(Attraction.category.ilike(f"%{category.strip()}%"))
    if indoor_only:
        query = query.filter(Attraction.indoor_alternative.is_(True))
    return query.all()


@router.get("/hidden-gems", response_model=List[HiddenGemOut])
def list_hidden_gems(
    q: Optional[str] = None,
    category: Optional[str] = None,
    lat: Optional[float] = None,
    lon: Optional[float] = None,
    include_mine: bool = False,
    db: Session = Depends(get_db),
):
    query = db.query(HiddenGem).filter(HiddenGem.status == VerificationStatus.APPROVED)
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(
            or_(
                HiddenGem.name.ilike(like),
                HiddenGem.location_name.ilike(like),
                HiddenGem.description.ilike(like),
            )
        )
    if category:
        query = query.filter(HiddenGem.category.ilike(f"%{category.strip()}%"))

    gems = query.order_by(HiddenGem.created_at.desc()).all()
    results = []
    for g in gems:
        out = HiddenGemOut.model_validate(g)
        if lat is not None and lon is not None:
            out.distance_km = haversine_km(lat, lon, g.latitude, g.longitude)
        results.append(out)
    return results


@router.post("/hidden-gems", response_model=HiddenGemOut, status_code=status.HTTP_201_CREATED)
def submit_hidden_gem(
    payload: HiddenGemCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    gem = HiddenGem(
        destination_id=payload.destination_id,
        submitted_by=current_user.id,
        name=payload.name.strip(),
        location_name=payload.location_name.strip(),
        category=payload.category.strip(),
        description=payload.description.strip(),
        best_time_to_visit=payload.best_time_to_visit,
        latitude=payload.latitude,
        longitude=payload.longitude,
        image_url=payload.image_url
        or "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80",
        status=VerificationStatus.PENDING,
        is_demo=False,
    )
    db.add(gem)
    db.commit()
    db.refresh(gem)
    return gem
