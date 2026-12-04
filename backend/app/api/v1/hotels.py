from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session

from app.api.deps import require_roles
from app.core.database import get_db
from app.models.tourism import Hotel
from app.models.user import User, UserRole
from app.schemas.tourism import HotelCompareRequest, HotelCreate, HotelOut

router = APIRouter(prefix="/hotels", tags=["Hotels & Accommodations"])


@router.get("", response_model=List[HotelOut])
def list_hotels(
    destination_id: Optional[int] = None,
    property_type: Optional[str] = None,
    max_price: Optional[float] = None,
    min_rating: Optional[float] = None,
    amenity: Optional[str] = None,
    eco_only: bool = False,
    q: Optional[str] = None,
    target_budget: Optional[float] = Query(default=None, description="Used for AI match scoring"),
    db: Session = Depends(get_db),
):
    query = db.query(Hotel)
    if destination_id is not None:
        query = query.filter(Hotel.destination_id == destination_id)
    if property_type:
        query = query.filter(Hotel.property_type.ilike(f"%{property_type.strip()}%"))
    if max_price is not None:
        query = query.filter(Hotel.price_per_night_inr <= max_price)
    if min_rating is not None:
        query = query.filter(Hotel.rating >= min_rating)
    if eco_only:
        query = query.filter(Hotel.eco_certified.is_(True))
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(or_(Hotel.name.ilike(like), Hotel.address.ilike(like), Hotel.description.ilike(like)))

    hotels = query.order_by(Hotel.rating.desc()).all()
    results: List[HotelOut] = []
    for h in hotels:
        if amenity and not any(amenity.lower() in a.lower() for a in h.amenities):
            continue
        out = HotelOut.model_validate(h)
        # AI-weighted suitability score based on rating, sustainability, and budget fit
        score = (h.rating / 5.0) * 0.5 + (h.sustainability_score / 100.0) * 0.25
        if target_budget and target_budget > 0:
            diff_ratio = abs(h.price_per_night_inr - target_budget) / max(1.0, target_budget)
            score += max(0.0, 0.25 * (1.0 - min(1.0, diff_ratio)))
        else:
            score += 0.20
        out.ai_match_score = round(min(0.99, score), 3)
        results.append(out)

    if target_budget:
        results.sort(key=lambda x: x.ai_match_score or 0.0, reverse=True)
    return results


@router.post("/compare", response_model=List[HotelOut])
def compare_hotels(payload: HotelCompareRequest, db: Session = Depends(get_db)):
    hotels = db.query(Hotel).filter(Hotel.id.in_(payload.hotel_ids)).all()
    if not hotels:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No matching hotels found.")
    return hotels


@router.post("", response_model=HotelOut, status_code=status.HTTP_201_CREATED)
def create_hotel(
    payload: HotelCreate,
    current_user: User = Depends(require_roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    hotel = Hotel(
        destination_id=payload.destination_id,
        owner_id=current_user.id,
        name=payload.name.strip(),
        property_type=payload.property_type,
        description=payload.description.strip(),
        address=payload.address.strip(),
        price_per_night_inr=payload.price_per_night_inr,
        amenities=payload.amenities,
        eco_certified=payload.eco_certified,
        sustainability_score=payload.sustainability_score,
        sustainability_details=payload.sustainability_details,
        available_rooms=payload.available_rooms,
        contact_email=payload.contact_email or current_user.email,
        contact_phone=payload.contact_phone,
        latitude=payload.latitude,
        longitude=payload.longitude,
        image_url=payload.image_url,
        is_demo=False,
    )
    db.add(hotel)
    db.commit()
    db.refresh(hotel)
    return hotel


@router.put("/{hotel_id}", response_model=HotelOut)
def update_hotel(
    hotel_id: int,
    payload: HotelCreate,
    current_user: User = Depends(require_roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    hotel = db.query(Hotel).filter(Hotel.id == hotel_id).first()
    if not hotel:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hotel not found.")
    if current_user.role != UserRole.ADMIN and hotel.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to update this listing.")

    for field, val in payload.model_dump().items():
        setattr(hotel, field, val)
    db.commit()
    db.refresh(hotel)
    return hotel
