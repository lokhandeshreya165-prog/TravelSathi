from datetime import date, datetime
from typing import Any, Dict, List, Optional

from pydantic import BaseModel, EmailStr, Field, field_validator


class TripGenerateRequest(BaseModel):
    starting_location: str = Field(min_length=2, max_length=120)
    destination: str = Field(min_length=2, max_length=120)
    start_date: date
    end_date: date
    travellers: int = Field(default=2, ge=1, le=30)
    total_budget_inr: float = Field(gt=0)
    interests: List[str] = Field(default_factory=lambda: ["Nature", "Food and culture"])
    travel_type: str = "Leisure"
    transportation_preference: str = "train"
    accommodation_preference: str = "midrange"
    save_trip: bool = True


class ItineraryActivityCreate(BaseModel):
    day_number: int = Field(ge=1, le=30)
    time_slot: str = Field(pattern="^(morning|afternoon|evening|night)$")
    time_label: Optional[str] = "09:00 AM"
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(min_length=5, max_length=1500)
    location_name: str = Field(min_length=2, max_length=180)
    estimated_cost_inr: float = Field(default=0.0, ge=0)
    travel_time_mins: int = Field(default=20, ge=0)
    distance_km: float = Field(default=3.0, ge=0)
    opening_hours_note: Optional[str] = None
    details_json: Dict[str, Any] = Field(default_factory=dict)


class ItineraryActivityUpdate(BaseModel):
    day_number: Optional[int] = Field(default=None, ge=1, le=30)
    time_slot: Optional[str] = Field(default=None, pattern="^(morning|afternoon|evening|night)$")
    time_label: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    location_name: Optional[str] = None
    estimated_cost_inr: Optional[float] = Field(default=None, ge=0)
    travel_time_mins: Optional[int] = Field(default=None, ge=0)
    distance_km: Optional[float] = Field(default=None, ge=0)
    opening_hours_note: Optional[str] = None
    details_json: Optional[Dict[str, Any]] = None


class ItineraryActivityOut(ItineraryActivityCreate):
    id: int
    itinerary_id: int
    sort_order: int
    details_json: Optional[Dict[str, Any]] = Field(default_factory=dict)

    @field_validator("details_json", mode="before")
    @classmethod
    def _none_details_to_dict(cls, v):
        return v if isinstance(v, dict) else {}

    model_config = {"from_attributes": True}


class ItineraryOut(BaseModel):
    id: int
    trip_id: int
    version: int
    summary: str
    route_overview: str
    estimated_total_cost_inr: float
    cost_breakdown_json: Dict[str, Any]
    detailed_plan_json: Optional[Dict[str, Any]] = Field(default_factory=dict)
    ai_provider_used: str
    is_estimate_disclaimer: str
    activities: List[ItineraryActivityOut] = Field(default_factory=list)
    created_at: datetime

    @field_validator("detailed_plan_json", mode="before")
    @classmethod
    def _none_plan_to_dict(cls, v):
        return v if isinstance(v, dict) else {}

    model_config = {"from_attributes": True}


class RegenerateDayRequest(BaseModel):
    day_number: int = Field(ge=1, le=14)
    focus_note: Optional[str] = None


class ReplaceActivityRequest(BaseModel):
    preference_hint: Optional[str] = None


class ReorderActivitiesRequest(BaseModel):
    activity_ids: List[int] = Field(min_length=1)


class AskPlaceRequest(BaseModel):
    question: str = Field(min_length=2, max_length=500)


class BudgetUpdateRequest(BaseModel):
    total_budget_inr: float = Field(gt=0)


class TripOut(BaseModel):
    id: int
    user_id: int
    destination_id: Optional[int] = None
    title: str
    starting_location: str
    destination_name: str
    start_date: date
    end_date: date
    travellers: int
    total_budget_inr: float
    interests: List[str]
    travel_type: str
    transportation_preference: str
    accommodation_preference: str
    share_token: Optional[str] = None
    is_public: bool
    itineraries: List[ItineraryOut] = Field(default_factory=list)
    created_at: datetime

    model_config = {"from_attributes": True}


class RecommendationRequest(BaseModel):
    origin_city: Optional[str] = "Pune"
    budget_inr: float = Field(default=10000, gt=0)
    duration_days: int = Field(default=2, ge=1, le=30)
    travellers: int = Field(default=2, ge=1, le=30)
    interests: List[str] = Field(default_factory=lambda: ["Nature", "Adventure"])
    season: Optional[str] = "Winter"
    top_k: int = Field(default=5, ge=1, le=12)


class BudgetEstimateRequest(BaseModel):
    destination_slug: str = "goa"
    travellers: int = Field(default=2, ge=1, le=30)
    days: int = Field(default=3, ge=1, le=30)
    season: str = "Winter"
    transport_type: str = "train"
    accommodation_category: str = "midrange"


class ExpenseCreate(BaseModel):
    trip_id: Optional[int] = None
    group_id: Optional[int] = None
    category: str = Field(min_length=2, max_length=60)
    title: str = Field(min_length=2, max_length=180)
    amount_inr: float = Field(ge=0)
    is_estimated: bool = False
    split_among_user_ids: List[int] = Field(default_factory=list)


class ExpenseOut(ExpenseCreate):
    id: int
    user_id: int
    paid_by_user_id: Optional[int] = None
    created_at: datetime

    model_config = {"from_attributes": True}


class ChatbotAskRequest(BaseModel):
    question: str = Field(min_length=2, max_length=1500)
    session_id: str = "default"
    language: str = "en"


class GroupCreate(BaseModel):
    name: str = Field(min_length=3, max_length=180)
    destination_name: str = Field(min_length=2, max_length=160)
    destination_id: Optional[int] = None
    start_date: Optional[date] = None
    end_date: Optional[date] = None
    budget_inr: float = Field(default=15000, gt=0)
    interests: List[str] = Field(default_factory=lambda: ["Beaches", "Food and culture"])


class GroupJoinRequest(BaseModel):
    invite_code: str = Field(min_length=4, max_length=24)


class GroupMemberPrefUpdate(BaseModel):
    budget_inr: float = Field(gt=0)
    interests: List[str] = Field(default_factory=list)


class GroupVoteCreate(BaseModel):
    vote_type: str = Field(pattern="^(destination|itinerary)$")
    option_label: str = Field(min_length=2, max_length=200)


class GroupInviteCreate(BaseModel):
    email: EmailStr


class EmergencyContactCreate(BaseModel):
    name: str = Field(min_length=2, max_length=120)
    relation: str = Field(min_length=2, max_length=60)
    phone: str = Field(min_length=6, max_length=40)
    email: Optional[EmailStr] = None


class EmergencyContactOut(EmergencyContactCreate):
    id: int

    model_config = {"from_attributes": True}


class SosRequest(BaseModel):
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    message: str = Field(default="Emergency assistance requested via TravelSathi SOS.", max_length=400)
    confirmed: bool = False


class PaymentOrderCreate(BaseModel):
    booking_id: Optional[int] = None
    amount_inr: float = Field(gt=0)


class PaymentVerifyRequest(BaseModel):
    razorpay_order_id: str
    razorpay_payment_id: str
    razorpay_signature: str


class ReportCreate(BaseModel):
    target_type: str = Field(pattern="^(business|review|hidden_gem)$")
    target_id: int
    reason: str = Field(min_length=3, max_length=150)
    details: Optional[str] = Field(default=None, max_length=1000)
