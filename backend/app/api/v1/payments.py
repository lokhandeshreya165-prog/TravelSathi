from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.marketplace import Booking, Payment, PaymentStatus
from app.models.user import User
from app.schemas.planner import PaymentOrderCreate, PaymentVerifyRequest
from app.services.external.razorpay_service import RazorpayService

router = APIRouter(prefix="/payments", tags=["Payments (Razorpay Test Mode)"])


@router.get("/config")
def get_payment_config():
    return {
        "enabled": RazorpayService.is_configured(),
        "test_mode": True,
        "message": (
            "Razorpay test mode active."
            if RazorpayService.is_configured()
            else "Payments disabled until RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are configured."
        ),
    }


@router.post("/create-order")
async def create_payment_order(
    payload: PaymentOrderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.booking_id:
        booking = db.query(Booking).filter(Booking.id == payload.booking_id, Booking.user_id == current_user.id).first()
        if not booking:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

    order_info = await RazorpayService.create_order(
        amount_inr=payload.amount_inr,
        receipt=f"ts_rcpt_{current_user.id}_{payload.booking_id or 'misc'}",
    )
    if not order_info["enabled"]:
        return order_info

    payment = Payment(
        user_id=current_user.id,
        booking_id=payload.booking_id,
        razorpay_order_id=order_info["order_id"],
        amount_inr=payload.amount_inr,
        status=PaymentStatus.CREATED,
        is_test_mode=True,
    )
    db.add(payment)
    db.commit()
    return order_info


@router.post("/verify")
def verify_payment(
    payload: PaymentVerifyRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    payment = (
        db.query(Payment)
        .filter(Payment.razorpay_order_id == payload.razorpay_order_id, Payment.user_id == current_user.id)
        .first()
    )
    if not payment:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Payment order not found.")

    if not RazorpayService.verify_signature(
        payload.razorpay_order_id, payload.razorpay_payment_id, payload.razorpay_signature
    ):
        payment.status = PaymentStatus.FAILED
        db.commit()
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid Razorpay signature.")

    payment.razorpay_payment_id = payload.razorpay_payment_id
    payment.razorpay_signature = payload.razorpay_signature
    payment.status = PaymentStatus.PAID
    db.commit()
    return {"verified": True, "status": payment.status.value}


@router.get("/history")
def payment_history(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Payment).filter(Payment.user_id == current_user.id).order_by(Payment.created_at.desc()).all()
    return [
        {
            "id": p.id,
            "booking_id": p.booking_id,
            "razorpay_order_id": p.razorpay_order_id,
            "amount_inr": p.amount_inr,
            "currency": p.currency,
            "status": p.status.value,
            "is_test_mode": p.is_test_mode,
            "created_at": p.created_at,
        }
        for p in rows
    ]
