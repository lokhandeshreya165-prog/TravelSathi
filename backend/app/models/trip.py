from typing import Any, Dict, List, Optional

from sqlalchemy import Boolean, Date, Float, ForeignKey, Index, Integer, JSON, String, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.mixins import TimestampMixin


class Trip(Base, TimestampMixin):
    __tablename__ = "trips"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    destination_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("destinations.id", ondelete="SET NULL"), index=True, nullable=True
    )
    group_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("groups.id", ondelete="SET NULL"), index=True, nullable=True
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    starting_location: Mapped[str] = mapped_column(String(120), nullable=False)
    destination_name: Mapped[str] = mapped_column(String(120), nullable=False)
    start_date: Mapped[Date] = mapped_column(Date, nullable=False)
    end_date: Mapped[Date] = mapped_column(Date, nullable=False)
    travellers: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    total_budget_inr: Mapped[float] = mapped_column(Float, nullable=False)
    interests: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    travel_type: Mapped[str] = mapped_column(String(60), default="Leisure", nullable=False)
    transportation_preference: Mapped[str] = mapped_column(String(60), default="train", nullable=False)
    accommodation_preference: Mapped[str] = mapped_column(String(60), default="midrange", nullable=False)
    share_token: Mapped[Optional[str]] = mapped_column(String(64), unique=True, index=True, nullable=True)
    is_public: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    user: Mapped["User"] = relationship(back_populates="trips")
    itineraries: Mapped[List["Itinerary"]] = relationship(
        back_populates="trip", cascade="all, delete-orphan"
    )
    expenses: Mapped[List["Expense"]] = relationship(
        back_populates="trip", cascade="all, delete-orphan"
    )


class Itinerary(Base, TimestampMixin):
    __tablename__ = "itineraries"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    trip_id: Mapped[int] = mapped_column(
        ForeignKey("trips.id", ondelete="CASCADE"), index=True, nullable=False
    )
    version: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False)
    route_overview: Mapped[str] = mapped_column(Text, nullable=False)
    estimated_total_cost_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    cost_breakdown_json: Mapped[Dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    detailed_plan_json: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, default=dict, nullable=True)
    ai_provider_used: Mapped[str] = mapped_column(String(60), default="deterministic-fallback", nullable=False)
    is_estimate_disclaimer: Mapped[str] = mapped_column(
        String(300),
        default="Costs, travel durations, and timings are estimated for planning purposes only.",
        nullable=False,
    )

    trip: Mapped["Trip"] = relationship(back_populates="itineraries")
    activities: Mapped[List["ItineraryActivity"]] = relationship(
        back_populates="itinerary",
        cascade="all, delete-orphan",
        order_by="ItineraryActivity.day_number, ItineraryActivity.sort_order",
    )


class ItineraryActivity(Base, TimestampMixin):
    __tablename__ = "itinerary_activities"
    __table_args__ = (Index("ix_itinerary_day_order", "itinerary_id", "day_number"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    itinerary_id: Mapped[int] = mapped_column(
        ForeignKey("itineraries.id", ondelete="CASCADE"), index=True, nullable=False
    )
    attraction_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("attractions.id", ondelete="SET NULL"), nullable=True
    )
    day_number: Mapped[int] = mapped_column(Integer, nullable=False)
    time_slot: Mapped[str] = mapped_column(String(30), nullable=False)  # morning, afternoon, evening, night
    time_label: Mapped[Optional[str]] = mapped_column(String(30), nullable=True)
    sort_order: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    location_name: Mapped[str] = mapped_column(String(180), nullable=False)
    estimated_cost_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    travel_time_mins: Mapped[int] = mapped_column(Integer, default=20, nullable=False)
    distance_km: Mapped[float] = mapped_column(Float, default=4.0, nullable=False)
    opening_hours_note: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    details_json: Mapped[Optional[Dict[str, Any]]] = mapped_column(JSON, default=dict, nullable=True)

    itinerary: Mapped["Itinerary"] = relationship(back_populates="activities")


class Expense(Base, TimestampMixin):
    __tablename__ = "expenses"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    trip_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("trips.id", ondelete="CASCADE"), index=True, nullable=True
    )
    group_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("groups.id", ondelete="CASCADE"), index=True, nullable=True
    )
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    category: Mapped[str] = mapped_column(String(60), index=True, nullable=False)
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    amount_inr: Mapped[float] = mapped_column(Float, nullable=False)
    is_estimated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    paid_by_user_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    split_among_user_ids: Mapped[List[int]] = mapped_column(JSON, default=list, nullable=False)

    trip: Mapped[Optional["Trip"]] = relationship(back_populates="expenses")
