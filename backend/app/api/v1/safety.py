from typing import List

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, log_audit
from app.core.database import get_db
from app.models.operations import EmergencyContact, Notification
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.planner import EmergencyContactCreate, EmergencyContactOut, SosRequest
from app.services.external.maps_service import MapsService

router = APIRouter(prefix="/safety", tags=["Travel Safety & Emergency"])


@router.get("/nearby")
async def get_nearby_emergency(
    lat: float = Query(..., ge=-90, le=90),
    lon: float = Query(..., ge=-180, le=180),
):
    hospitals = await MapsService.get_nearby_emergency_services(lat, lon, "hospital")
    police = await MapsService.get_nearby_emergency_services(lat, lon, "police")
    pharmacies = await MapsService.get_nearby_emergency_services(lat, lon, "pharmacy")
    return {
        "coordinates": {"latitude": lat, "longitude": lon},
        "hospitals": hospitals,
        "police_stations": police,
        "pharmacies": pharmacies,
    }


@router.get("/guidelines")
def get_safety_guidelines():
    return {
        "official_helplines_india": [
            {"label": "National Emergency Helpline", "number": "112"},
            {"label": "Police", "number": "100"},
            {"label": "Ambulance", "number": "108"},
            {"label": "Ministry of Tourism Helpline (24x7)", "number": "1800-11-1363"},
            {"label": "Women Helpline", "number": "1091"},
        ],
        "guidelines": [
            "Share live trip itinerary and check-in times with a trusted family member before remote treks.",
            "During coastal monsoon warnings, avoid swimming in unmarked beaches or crossing overflowing mountain streams.",
            "Keep digital and physical copies of government ID, medical allergies, and local stay contact details.",
            "TravelSathi SOS records your alert and prepares a shareable message for trusted contacts; it does NOT directly dispatch police or ambulance unless integrated with a verified emergency gateway.",
        ],
    }


@router.get("/contacts", response_model=List[EmergencyContactOut])
def list_contacts(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.query(EmergencyContact).filter(EmergencyContact.user_id == current_user.id).all()


@router.post("/contacts", response_model=EmergencyContactOut, status_code=status.HTTP_201_CREATED)
def add_contact(
    payload: EmergencyContactCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = EmergencyContact(user_id=current_user.id, **payload.model_dump())
    db.add(contact)
    db.commit()
    db.refresh(contact)
    return contact


@router.delete("/contacts/{contact_id}", response_model=MessageResponse)
def delete_contact(
    contact_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    contact = (
        db.query(EmergencyContact)
        .filter(EmergencyContact.id == contact_id, EmergencyContact.user_id == current_user.id)
        .first()
    )
    if not contact:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Contact not found.")
    db.delete(contact)
    db.commit()
    return MessageResponse(message="Emergency contact removed.")


@router.post("/sos")
def trigger_sos(
    payload: SosRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not payload.confirmed:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Explicit confirmation is required before triggering an SOS log.",
        )
    contacts = db.query(EmergencyContact).filter(EmergencyContact.user_id == current_user.id).all()
    coords_text = (
        f"https://maps.google.com/?q={payload.latitude},{payload.longitude}"
        if payload.latitude is not None and payload.longitude is not None
        else "Location permission not provided"
    )
    log_audit(
        db,
        current_user.id,
        "SOS_ALERT_RECORDED",
        "safety",
        details={"latitude": payload.latitude, "longitude": payload.longitude, "contacts_count": len(contacts)},
    )
    db.add(
        Notification(
            user_id=current_user.id,
            title="SOS Alert Logged",
            message=f"Alert logged with {len(contacts)} trusted contact(s). Dial 112 directly for immediate official dispatch.",
            category="safety",
        )
    )
    db.commit()
    return {
        "logged": True,
        "dispatched_to_emergency_services": False,
        "honest_status_notice": (
            "Your SOS event has been logged and a shareable emergency summary has been prepared for your trusted contacts. "
            "TravelSathi is NOT directly connected to official 112 dispatch—please call 112 / 100 / 108 immediately in a real emergency."
        ),
        "shareable_message": f"SOS from {current_user.full_name}: {payload.message} | Location: {coords_text}",
        "trusted_contacts": [{"name": c.name, "phone": c.phone, "relation": c.relation} for c in contacts],
    }
