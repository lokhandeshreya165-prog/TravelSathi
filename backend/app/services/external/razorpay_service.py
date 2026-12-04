import hashlib
import hmac
import uuid
from typing import Any, Dict

import httpx

from app.core.config import get_settings

settings = get_settings()


class RazorpayService:
    """Razorpay test-mode payment service. Disabled until valid credentials are configured."""

    @staticmethod
    def is_configured() -> bool:
        return bool(settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET)

    @classmethod
    async def create_order(cls, amount_inr: float, receipt: str) -> Dict[str, Any]:
        if not cls.is_configured():
            return {
                "enabled": False,
                "order_id": f"order_disabled_{uuid.uuid4().hex[:10]}",
                "amount_paise": int(round(amount_inr * 100)),
                "currency": "INR",
                "message": (
                    "Razorpay credentials are not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET "
                    "in .env to enable live test-mode payment orders."
                ),
            }

        amount_paise = int(round(amount_inr * 100))
        async with httpx.AsyncClient(timeout=10.0) as client:
            resp = await client.post(
                "https://api.razorpay.com/v1/orders",
                auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET),
                json={"amount": amount_paise, "currency": "INR", "receipt": receipt},
            )
            resp.raise_for_status()
            data = resp.json()
            return {
                "enabled": True,
                "order_id": data["id"],
                "amount_paise": data["amount"],
                "currency": data["currency"],
                "key_id": settings.RAZORPAY_KEY_ID,
            }

    @classmethod
    def verify_signature(cls, order_id: str, payment_id: str, signature: str) -> bool:
        if not cls.is_configured():
            return False
        payload = f"{order_id}|{payment_id}".encode("utf-8")
        expected = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            payload,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature)
