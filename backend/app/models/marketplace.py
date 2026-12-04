import enum
from typing import List, Optional

from sqlalchemy import (
    Boolean,
    CheckConstraint,
    Date,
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
from app.models.tourism import VerificationStatus


class BookingStatus(str, enum.Enum):
    ENQUIRY = "ENQUIRY"
    PENDING = "PENDING"
    CONFIRMED = "CONFIRMED"
    CANCELLED = "CANCELLED"
    COMPLETED = "COMPLETED"


class PaymentStatus(str, enum.Enum):
    CREATED = "CREATED"
    PAID = "PAID"
    FAILED = "FAILED"


class Business(Base, TimestampMixin, GeoPointMixin):
    __tablename__ = "businesses"
    __table_args__ = (Index("ix_businesses_dest_status", "destination_id", "status"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    owner_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    destination_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("destinations.id", ondelete="SET NULL"), index=True, nullable=True
    )
    name: Mapped[str] = mapped_column(String(180), index=True, nullable=False)
    category: Mapped[str] = mapped_column(String(80), index=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    location_name: Mapped[str] = mapped_column(String(180), nullable=False)
    contact_email: Mapped[str] = mapped_column(String(255), nullable=False)
    contact_phone: Mapped[Optional[str]] = mapped_column(String(40), nullable=True)
    photos: Mapped[List[str]] = mapped_column(JSON, default=list, nullable=False)
    rating: Mapped[float] = mapped_column(Float, default=4.5, nullable=False)
    eco_friendly: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    status: Mapped[VerificationStatus] = mapped_column(
        Enum(VerificationStatus, name="verification_status", create_type=False),
        default=VerificationStatus.PENDING,
        nullable=False,
        index=True,
    )
    is_demo: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    services: Mapped[List["BusinessService"]] = relationship(
        back_populates="business", cascade="all, delete-orphan"
    )


class BusinessService(Base, TimestampMixin):
    __tablename__ = "business_services"
    __table_args__ = (CheckConstraint("price_inr >= 0", name="ck_service_price"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    business_id: Mapped[int] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=False
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    price_inr: Mapped[float] = mapped_column(Float, nullable=False)
    duration_label: Mapped[str] = mapped_column(String(80), default="2 hours", nullable=False)
    is_available: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    max_capacity: Mapped[int] = mapped_column(Integer, default=10, nullable=False)

    business: Mapped["Business"] = relationship(back_populates="services")


class Booking(Base, TimestampMixin):
    __tablename__ = "bookings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    hotel_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("hotels.id", ondelete="SET NULL"), index=True, nullable=True
    )
    business_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("businesses.id", ondelete="SET NULL"), index=True, nullable=True
    )
    service_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("business_services.id", ondelete="SET NULL"), nullable=True
    )
    check_in_date: Mapped[Optional[Date]] = mapped_column(Date, nullable=True)
    check_out_date: Mapped[Optional[Date]] = mapped_column(Date, nullable=True)
    guests: Mapped[int] = mapped_column(Integer, default=1, nullable=False)
    estimated_amount_inr: Mapped[float] = mapped_column(Float, default=0.0, nullable=False)
    notes: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    status: Mapped[BookingStatus] = mapped_column(
        Enum(BookingStatus, name="booking_status"),
        default=BookingStatus.ENQUIRY,
        nullable=False,
        index=True,
    )
    owner_response_note: Mapped[Optional[str]] = mapped_column(String(400), nullable=True)


class Payment(Base, TimestampMixin):
    __tablename__ = "payments"
    __table_args__ = (CheckConstraint("amount_inr >= 0", name="ck_payment_amount"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    booking_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("bookings.id", ondelete="SET NULL"), index=True, nullable=True
    )
    razorpay_order_id: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    razorpay_payment_id: Mapped[Optional[str]] = mapped_column(String(120), nullable=True)
    razorpay_signature: Mapped[Optional[str]] = mapped_column(String(255), nullable=True)
    amount_inr: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="INR", nullable=False)
    status: Mapped[PaymentStatus] = mapped_column(
        Enum(PaymentStatus, name="payment_status"),
        default=PaymentStatus.CREATED,
        nullable=False,
    )
    is_test_mode: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)


class Review(Base, TimestampMixin):
    __tablename__ = "reviews"
    __table_args__ = (CheckConstraint("rating >= 1 AND rating <= 5", name="ck_review_rating"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    user_id: Mapped[int] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), index=True, nullable=False
    )
    destination_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("destinations.id", ondelete="CASCADE"), index=True, nullable=True
    )
    hotel_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("hotels.id", ondelete="CASCADE"), index=True, nullable=True
    )
    business_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("businesses.id", ondelete="CASCADE"), index=True, nullable=True
    )
    booking_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("bookings.id", ondelete="SET NULL"), nullable=True
    )
    rating: Mapped[int] = mapped_column(Integer, nullable=False)
    comment: Mapped[str] = mapped_column(Text, nullable=False)
    is_moderated: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    is_visible: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
