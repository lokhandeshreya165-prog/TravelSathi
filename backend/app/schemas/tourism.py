from datetime import date, datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field

from app.models.marketplace import BookingStatus
from app.models.tourism import VerificationStatus


class AttractionOut(BaseModel):
    id: int
    destination_id: int
    name: str
    category: str
    description: str
    opening_hours: Optional[str] = None
    estimated_entry_fee_inr: float
    estimated_duration_mins: int
    eco_friendly: bool
    indoor_alternative: bool
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: Optional[str] = None

    model_config = {"from_attributes": True}


class DestinationOut(BaseModel):
    id: int
    slug: str
    name: str
    state: str
    country: str
    category: str
    interests: List[str]
    description: str
    best_seasons: List[str]
    avg_daily_cost_inr: float
    popularity_score: float
    sustainability_score: int
    sustainability_notes: str
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: str
    is_featured: bool
    is_demo: bool
    distance_km: Optional[float] = None

    model_config = {"from_attributes": True}


class DestinationDetailOut(DestinationOut):
    attractions: List[AttractionOut] = Field(default_factory=list)


class HiddenGemCreate(BaseModel):
    destination_id: Optional[int] = None
    name: str = Field(min_length=3, max_length=180)
    location_name: str = Field(min_length=2, max_length=180)
    category: str = Field(min_length=2, max_length=80)
    description: str = Field(min_length=15, max_length=2000)
    best_time_to_visit: Optional[str] = Field(default=None, max_length=120)
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: Optional[str] = None


class HiddenGemOut(BaseModel):
    id: int
    destination_id: Optional[int] = None
    submitted_by: Optional[int] = None
    name: str
    location_name: str
    category: str
    description: str
    best_time_to_visit: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: Optional[str] = None
    status: VerificationStatus
    admin_note: Optional[str] = None
    is_demo: bool
    distance_km: Optional[float] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class HotelCreate(BaseModel):
    destination_id: int
    name: str = Field(min_length=3, max_length=180)
    property_type: str = Field(default="Hotel", max_length=60)
    description: str = Field(min_length=15, max_length=2000)
    address: str = Field(min_length=5, max_length=255)
    price_per_night_inr: float = Field(ge=0)
    amenities: List[str] = Field(default_factory=list)
    eco_certified: bool = False
    sustainability_score: int = Field(default=75, ge=0, le=100)
    sustainability_details: str = "Reported property sustainability practices."
    available_rooms: int = Field(default=0, ge=0)
    contact_email: Optional[EmailStr] = None
    contact_phone: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: str = "https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80"


class HotelOut(BaseModel):
    id: int
    destination_id: int
    owner_id: Optional[int] = None
    name: str
    property_type: str
    description: str
    address: str
    price_per_night_inr: float
    rating: float
    amenities: List[str]
    eco_certified: bool
    sustainability_score: int
    sustainability_details: str
    available_rooms: int
    contact_email: Optional[str] = None
    contact_phone: Optional[str] = None
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    image_url: str
    is_demo: bool
    ai_match_score: Optional[float] = None

    model_config = {"from_attributes": True}


class HotelCompareRequest(BaseModel):
    hotel_ids: List[int] = Field(min_length=2, max_length=4)


class BusinessServiceCreate(BaseModel):
    title: str = Field(min_length=3, max_length=180)
    description: str = Field(min_length=10, max_length=1500)
    price_inr: float = Field(ge=0)
    duration_label: str = "2 hours"
    is_available: bool = True
    max_capacity: int = Field(default=10, ge=1)


class BusinessServiceOut(BusinessServiceCreate):
    id: int
    business_id: int

    model_config = {"from_attributes": True}


class BusinessCreate(BaseModel):
    destination_id: Optional[int] = None
    name: str = Field(min_length=3, max_length=180)
    category: str = Field(min_length=2, max_length=80)
    description: str = Field(min_length=15, max_length=2000)
    location_name: str = Field(min_length=2, max_length=180)
    contact_email: EmailStr
    contact_phone: Optional[str] = None
    photos: List[str] = Field(default_factory=list)
    eco_friendly: bool = False
    latitude: Optional[float] = None
    longitude: Optional[float] = None


class BusinessOut(BaseModel):
    id: int
    owner_id: int
    destination_id: Optional[int] = None
    name: str
    category: str
    description: str
    location_name: str
    contact_email: str
    contact_phone: Optional[str] = None
    photos: List[str]
    rating: float
    eco_friendly: bool
    status: VerificationStatus
    is_demo: bool
    services: List[BusinessServiceOut] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class BookingCreate(BaseModel):
    hotel_id: Optional[int] = None
    business_id: Optional[int] = None
    service_id: Optional[int] = None
    check_in_date: Optional[date] = None
    check_out_date: Optional[date] = None
    guests: int = Field(default=1, ge=1, le=30)
    notes: Optional[str] = Field(default=None, max_length=1000)


class BookingStatusUpdate(BaseModel):
    status: BookingStatus
    owner_response_note: Optional[str] = Field(default=None, max_length=400)


class BookingOut(BaseModel):
    id: int
    user_id: int
    hotel_id: Optional[int] = None
    business_id: Optional[int] = None
    service_id: Optional[int] = None
    check_in_date: Optional[date] = None
    check_out_date: Optional[date] = None
    guests: int
    estimated_amount_inr: float
    notes: Optional[str] = None
    status: BookingStatus
    owner_response_note: Optional[str] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ReviewCreate(BaseModel):
    destination_id: Optional[int] = None
    hotel_id: Optional[int] = None
    business_id: Optional[int] = None
    booking_id: Optional[int] = None
    rating: int = Field(ge=1, le=5)
    comment: str = Field(min_length=5, max_length=1500)


class ReviewOut(ReviewCreate):
    id: int
    user_id: int
    is_visible: bool
    created_at: datetime

    model_config = {"from_attributes": True}
