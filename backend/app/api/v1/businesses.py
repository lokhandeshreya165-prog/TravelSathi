from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.api.deps import get_current_user, require_roles
from app.core.database import get_db
from app.models.marketplace import Booking, BookingStatus, Business, BusinessService, Review
from app.models.operations import Notification
from app.models.tourism import Hotel, VerificationStatus
from app.models.user import User, UserRole
from app.schemas.tourism import (
    BookingCreate,
    BookingOut,
    BookingStatusUpdate,
    BusinessCreate,
    BusinessOut,
    BusinessServiceCreate,
    BusinessServiceOut,
    ReviewCreate,
    ReviewOut,
)

router = APIRouter(tags=["Businesses, Bookings & Reviews"])


@router.get("/businesses", response_model=List[BusinessOut])
def list_businesses(
    category: Optional[str] = None,
    location: Optional[str] = None,
    q: Optional[str] = None,
    eco_only: bool = False,
    db: Session = Depends(get_db),
):
    query = (
        db.query(Business)
        .options(joinedload(Business.services))
        .filter(Business.status == VerificationStatus.APPROVED)
    )
    if category:
        query = query.filter(Business.category.ilike(f"%{category.strip()}%"))
    if location:
        query = query.filter(Business.location_name.ilike(f"%{location.strip()}%"))
    if eco_only:
        query = query.filter(Business.eco_friendly.is_(True))
    if q:
        like = f"%{q.strip()}%"
        query = query.filter(or_(Business.name.ilike(like), Business.description.ilike(like)))
    return query.order_by(Business.rating.desc()).all()


@router.get("/businesses/mine", response_model=List[BusinessOut])
def list_my_businesses(
    current_user: User = Depends(require_roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    return (
        db.query(Business)
        .options(joinedload(Business.services))
        .filter(Business.owner_id == current_user.id)
        .order_by(Business.created_at.desc())
        .all()
    )


@router.post("/businesses", response_model=BusinessOut, status_code=status.HTTP_201_CREATED)
def register_business(
    payload: BusinessCreate,
    current_user: User = Depends(require_roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    business = Business(
        owner_id=current_user.id,
        destination_id=payload.destination_id,
        name=payload.name.strip(),
        category=payload.category.strip(),
        description=payload.description.strip(),
        location_name=payload.location_name.strip(),
        contact_email=str(payload.contact_email),
        contact_phone=payload.contact_phone,
        photos=payload.photos or ["https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80"],
        eco_friendly=payload.eco_friendly,
        latitude=payload.latitude,
        longitude=payload.longitude,
        status=VerificationStatus.PENDING if current_user.role != UserRole.ADMIN else VerificationStatus.APPROVED,
        is_demo=False,
    )
    db.add(business)
    db.commit()
    db.refresh(business)
    return business


@router.post("/businesses/{business_id}/services", response_model=BusinessServiceOut, status_code=status.HTTP_201_CREATED)
def add_business_service(
    business_id: int,
    payload: BusinessServiceCreate,
    current_user: User = Depends(require_roles(UserRole.BUSINESS_OWNER, UserRole.ADMIN)),
    db: Session = Depends(get_db),
):
    business = db.query(Business).filter(Business.id == business_id).first()
    if not business:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Business not found.")
    if current_user.role != UserRole.ADMIN and business.owner_id != current_user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to modify this business.")

    service = BusinessService(business_id=business.id, **payload.model_dump())
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.post("/bookings", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking_enquiry(
    payload: BookingCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.hotel_id and not payload.business_id:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Specify either hotel_id or business_id.")

    estimated_amount = 0.0
    owner_user_id: Optional[int] = None
    initial_status = BookingStatus.ENQUIRY

    if payload.hotel_id:
        hotel = db.query(Hotel).filter(Hotel.id == payload.hotel_id).first()
        if not hotel:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Hotel not found.")
        nights = 1
        if payload.check_in_date and payload.check_out_date and payload.check_out_date > payload.check_in_date:
            nights = (payload.check_out_date - payload.check_in_date).days
        estimated_amount = round(hotel.price_per_night_inr * nights, 2)
        owner_user_id = hotel.owner_id
        # Only enter PENDING request if rooms are configured (>0), never fake instant confirmation
        initial_status = BookingStatus.PENDING if hotel.available_rooms > 0 else BookingStatus.ENQUIRY

    if payload.business_id:
        business = db.query(Business).filter(Business.id == payload.business_id).first()
        if not business:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Business not found.")
        owner_user_id = business.owner_id
        if payload.service_id:
            service = (
                db.query(BusinessService)
                .filter(BusinessService.id == payload.service_id, BusinessService.business_id == business.id)
                .first()
            )
            if not service:
                raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Service not found.")
            if not service.is_available:
                raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Service currently unavailable.")
            estimated_amount = round(service.price_inr * payload.guests, 2)
            initial_status = BookingStatus.PENDING

    booking = Booking(
        user_id=current_user.id,
        hotel_id=payload.hotel_id,
        business_id=payload.business_id,
        service_id=payload.service_id,
        check_in_date=payload.check_in_date,
        check_out_date=payload.check_out_date,
        guests=payload.guests,
        estimated_amount_inr=estimated_amount,
        notes=payload.notes,
        status=initial_status,
        owner_response_note="Awaiting provider confirmation; not a confirmed reservation yet.",
    )
    db.add(booking)
    db.flush()

    if owner_user_id:
        db.add(
            Notification(
                user_id=owner_user_id,
                title="New Booking Enquiry Received",
                message=f"{current_user.full_name} sent an enquiry (#{booking.id}) for {payload.guests} guest(s).",
                category="booking",
                action_url="/dashboard/business",
            )
        )
    db.commit()
    db.refresh(booking)
    return booking


@router.get("/bookings", response_model=List[BookingOut])
def list_bookings(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if current_user.role == UserRole.ADMIN:
        return db.query(Booking).order_by(Booking.created_at.desc()).all()
    if current_user.role == UserRole.BUSINESS_OWNER:
        my_hotel_ids = [h.id for h in db.query(Hotel).filter(Hotel.owner_id == current_user.id).all()]
        my_biz_ids = [b.id for b in db.query(Business).filter(Business.owner_id == current_user.id).all()]
        return (
            db.query(Booking)
            .filter(
                or_(
                    Booking.user_id == current_user.id,
                    Booking.hotel_id.in_(my_hotel_ids or [-1]),
                    Booking.business_id.in_(my_biz_ids or [-1]),
                )
            )
            .order_by(Booking.created_at.desc())
            .all()
        )
    return db.query(Booking).filter(Booking.user_id == current_user.id).order_by(Booking.created_at.desc()).all()


@router.patch("/bookings/{booking_id}/status", response_model=BookingOut)
def update_booking_status(
    booking_id: int,
    payload: BookingStatusUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    booking = db.query(Booking).filter(Booking.id == booking_id).first()
    if not booking:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    is_owner = False
    if booking.hotel_id:
        h = db.query(Hotel).filter(Hotel.id == booking.hotel_id).first()
        is_owner = bool(h and h.owner_id == current_user.id)
    if booking.business_id:
        b = db.query(Business).filter(Business.id == booking.business_id).first()
        is_owner = is_owner or bool(b and b.owner_id == current_user.id)

    if current_user.role != UserRole.ADMIN and not is_owner:
        # Tourists can only cancel their own bookings
        if booking.user_id == current_user.id and payload.status == BookingStatus.CANCELLED:
            pass
        else:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to update booking status.")

    booking.status = payload.status
    if payload.owner_response_note:
        booking.owner_response_note = payload.owner_response_note
    db.add(
        Notification(
            user_id=booking.user_id,
            title=f"Booking Enquiry #{booking.id} Updated",
            message=f"Status updated to {payload.status.value}.",
            category="booking",
        )
    )
    db.commit()
    db.refresh(booking)
    return booking


@router.get("/reviews", response_model=List[ReviewOut])
def list_reviews(
    destination_id: Optional[int] = None,
    hotel_id: Optional[int] = None,
    business_id: Optional[int] = None,
    db: Session = Depends(get_db),
):
    query = db.query(Review).filter(Review.is_visible.is_(True))
    if destination_id is not None:
        query = query.filter(Review.destination_id == destination_id)
    if hotel_id is not None:
        query = query.filter(Review.hotel_id == hotel_id)
    if business_id is not None:
        query = query.filter(Review.business_id == business_id)
    return query.order_by(Review.created_at.desc()).all()


@router.post("/reviews", response_model=ReviewOut, status_code=status.HTTP_201_CREATED)
def submit_review(
    payload: ReviewCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.booking_id:
        b = db.query(Booking).filter(Booking.id == payload.booking_id, Booking.user_id == current_user.id).first()
        if not b or b.status not in (BookingStatus.CONFIRMED, BookingStatus.COMPLETED):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Reviews tied to bookings require a confirmed or completed transaction.",
            )
    review = Review(user_id=current_user.id, **payload.model_dump())
    db.add(review)
    db.commit()
    db.refresh(review)
    return review
