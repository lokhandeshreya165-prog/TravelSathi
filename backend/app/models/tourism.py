import enum
from typing import Any, Dict, List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Enum,
    Float,
    ForeignKey,
    Index,
    Integer,
    JSON,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import GeoPointMixin, TimestampMixin


class VerificationStatus(str, enum.Enum):
    PENDING = "PENDING"
    APPROVED = "APPROVED"
    REJECTED = "REJECTED"


class Destination(Base, TimestampMixin, GeoPointMixin):
    __tablename__ = "destinations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    slug: Mapped[str] = mapped_column(String(120), unique=True, index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(160), index=True, nullable=False)
    state: Mapped[str] = mapped_column(String(120), nullable=False)
    country: Mapped[str] = mapped_column(String(120), default="India", nullable=False)
    category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    interests: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    best_seasons: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    avg_daily_cost_inr: Mapped[float] = mapped_column(Float, default=3000.0, nullable=False)
    popularity_score: Mapped[float] = mapped_column(Float, default=0.8, nullable=False)
    sustainability_score: Mapped[int] = mapped_column(Integer, default=80, nullable=False)
    sustainability_notes: Mapped[str] = mapped_column(
        Text,
        default="Score reflects public transit connectivity, eco-stay availability, and local community tourism options.",
        nullable=False,
    )
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    is_featured: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    attractions: Mapped[List["Attraction"]] = relationship(
        back_populates="destination", cascade="all, delete-orphan"
    )
    hidden_gems: Mapped[List["HiddenGem"]] = relationship(
        back_populates="destination", cascade="all, delete-orphan"
    )
    hotels: Mapped[List["Hotel"]] = relationship(
        back_populates="destination", cascade="all, delete-orphan"
    )


class Attraction(Base, TimestampMixin, GeoPointMixin):
    __tablename__ = "attractions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    destination_id: Mapped[int] = mapped_column(
        ForeignKey("destinations.id", ondelete="CASCADE"), index=True, nullable=False
    )
    name: Mapped[str] = mapped_column(String(180), nullable=False)
    category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    opening_hours: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    estimated_entry_fee_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    estimated_duration_mins: Mapped[int] = mapped_column(Integer, default=90, nullable=False)
    eco_friendly: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    indoor_alternative: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)

    destination: Mapped["Destination"] = relationship(back_populates="attractions")


class HiddenGem(Base, TimestampMixin, GeoPointMixin):
    __tablename__ = "hidden_gems"
    __table_args__ = (Index("ix_hidden_gems_dest_status", "destination_id", "status"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    destination_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("destinations.id", ondelete="SET NULL"), nullable=True
    )
    submitted_by: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    name: Mapped[str] = mapped_column(String(180), index=True, nullable=False)
    location_name: Mapped[str] = mapped_column(String(180), nullable=False)
    category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    best_time_to_visit: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    image_url: Mapped[Optional[str]] = mapped_column(String(500), nullable=True)
    status: Mapped[VerificationStatus] = mapped_column(
        Enum(VerificationStatus, name="verification_status"),
        default=VerificationStatus.PENDING,
        nullable=False,
        index=True,
    )
    admin_note: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    destination: Mapped[Optional["Destination"]] = relationship(back_populates="hidden_gems")


class Hotel(Base, TimestampMixin, GeoPointMixin):
    __tablename__ = "hotels"
    __table_args__ = (
        CheckConstraint("rating >= 0 AND rating <= 5", name="ck_hotels_rating"),
        CheckConstraint("price_per_night_inr >= 0", name="ck_hotels_price"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    destination_id: Mapped[int] = mapped_column(
        ForeignKey("destinations.id", ondelete="CASCADE"), index=True, nullable=False
    )
    owner_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), index=True, nullable=True
    )
    name: Mapped[str] = mapped_column(String(180), index=True, nullable=False)
    property_type: Mapped[str] = mapped_column(String(60), default="Hotel", nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    address: Mapped[str] = mapped_column(String(255), nullable=False)
    price_per_night_inr: Mapped[float] = mapped_column(Float, nullable=False)
    rating: Mapped[float] = mapped_column(Float, default=4.2, nullable=False)
    amenities: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    eco_certified: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    sustainability_score: Mapped[int] = mapped_column(Integer, default=75, nullable=False)
    sustainability_details: Mapped[str] = mapped_column(
        String(400),
        default="Includes water conservation practices and local sourcing where reported by property.",
        nullable=False,
    )
    available_rooms: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    contact_email: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    image_url: Mapped[str] = mapped_column(String(500), nullable=False)
    is_demo: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)

    destination: Mapped["Destination"] = relationship(back_populates="hotels")


class SavedPlace(Base, TimestampMixin):
    __tablename__ = "saved_places"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    place_type: Mapped[str] = mapped_column(String(40), nullable=False)  # destination, hotel, hidden_gem
    place_id: Mapped[int] = mapped_column(Integer, nullable=False)
    place_name: Mapped[str] = mapped_column(String(180), nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(String(300), nullable=True)

    user: Mapped["User"] = relationship(back_populates="saved_places")


class KnowledgeDocument(Base, TimestampMixin):
    __tablename__ = "knowledge_documents"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    destination_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("destinations.id", ondelete="SET NULL"), index=True, nullable=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    source_label: Mapped[str] = mapped_column(String(120), default="Verified TravelSathi KB", nullable=False)
    tags: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    embedding_json: Mapped[Optional[List[float]]] = mapped_column(JSON, nullable=True)
    extra_metadata: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
