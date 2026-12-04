from datetime import datetime
from typing import List, Optional

from pydantic import BaseModel, EmailStr, Field

from app.models.user import UserRole


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    full_name: str = Field(min_length=2, max_length=150)
    role: UserRole = UserRole.TOURIST

    def allowed_public_role(self) -> UserRole:
        # Prevent self-assigning ADMIN during public registration
        if self.role == UserRole.ADMIN:
            return UserRole.TOURIST
        return self.role


class LoginRequest(BaseModel):
    email: EmailStr
    password: str


class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    role: UserRole
    user_id: int
    full_name: str
    email: EmailStr


class RefreshRequest(BaseModel):
    refresh_token: str


class VerifyEmailRequest(BaseModel):
    token: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    new_password: str = Field(min_length=8, max_length=128)


class UserProfileSchema(BaseModel):
    phone: Optional[str] = None
    city: Optional[str] = None
    bio: Optional[str] = None
    avatar_url: Optional[str] = None
    emergency_note: Optional[str] = None

    model_config = {"from_attributes": True}


class UserPreferenceSchema(BaseModel):
    interests: List[str] = Field(default_factory=list)
    preferred_travel_type: str = "Leisure"
    budget_tier: str = "midrange"
    transport_preference: str = "train"
    accommodation_preference: str = "midrange"
    preferred_language: str = "en"

    model_config = {"from_attributes": True}


class UserMeUpdate(BaseModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=150)
    profile: Optional[UserProfileSchema] = None
    preferences: Optional[UserPreferenceSchema] = None


class UserMeResponse(BaseModel):
    id: int
    email: EmailStr
    full_name: str
    role: UserRole
    is_active: bool
    is_verified: bool
    created_at: datetime
    profile: Optional[UserProfileSchema] = None
    preferences: Optional[UserPreferenceSchema] = None

    model_config = {"from_attributes": True}


class SavedPlaceCreate(BaseModel):
    place_type: str = Field(pattern="^(destination|hotel|hidden_gem)$")
    place_id: int
    place_name: str = Field(min_length=1, max_length=180)
    notes: Optional[str] = Field(default=None, max_length=300)


class SavedPlaceOut(SavedPlaceCreate):
    id: int
    created_at: datetime

    model_config = {"from_attributes": True}
