import secrets
from datetime import date, timedelta
from typing import List

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy.orm import Session, joinedload

from app.ai.curated_guides import get_curated_guide
from app.ai.pdf_service import build_itinerary_pdf
from app.ai.trip_planner_service import TripPlannerService
from app.api.deps import get_current_user
from app.core.database import get_db
from app.models.trip import Expense, Itinerary, ItineraryActivity, Trip
from app.models.user import User
from app.schemas.common import MessageResponse
from app.schemas.planner import (
    AskPlaceRequest,
    BudgetUpdateRequest,
    ItineraryActivityCreate,
    ItineraryActivityOut,
    ItineraryActivityUpdate,
    RegenerateDayRequest,
    ReorderActivitiesRequest,
    ReplaceActivityRequest,
    TripGenerateRequest,
    TripOut,
)

router = APIRouter(tags=["AI Trip Planner & Itineraries"])


def _get_owned_trip(db: Session, trip_id: int, user: User) -> Trip:
    trip = (
        db.query(Trip)
        .options(joinedload(Trip.itineraries).joinedload(Itinerary.activities))
        .filter(Trip.id == trip_id)
        .first()
    )
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Trip not found.")
    if trip.user_id != user.id:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Not authorized to access this trip.")
    return trip


def _persist_activities(db: Session, itinerary_id: int, activities) -> None:
    for idx, act in enumerate(activities):
        db.add(
            ItineraryActivity(
                itinerary_id=itinerary_id,
                attraction_id=act.attraction_id,
                day_number=act.day_number,
                time_slot=act.time_slot,
                time_label=act.time_label,
                sort_order=idx,
                title=act.title,
                description=act.description,
                location_name=act.location_name,
                estimated_cost_inr=act.estimated_cost_inr,
                travel_time_mins=act.travel_time_mins,
                distance_km=act.distance_km,
                opening_hours_note=act.opening_hours_note,
                details_json=act.details_json.model_dump() if hasattr(act.details_json, "model_dump") else (act.details_json or {}),
            )
        )


@router.get("/trip-planner/samples")
async def get_sample_itineraries(db: Session = Depends(get_db)):
    """Public sample itineraries for guest exploration without authentication."""
    presets = [
        ("Pune", "Goa", 3, 2, 15000, ["Beaches", "Adventure", "Food and culture"], "Friends"),
        ("Pune", "Mahabaleshwar", 2, 4, 8000, ["Nature", "Family tourism"], "Family"),
        ("Pune", "Lonavala", 1, 2, 3000, ["Nature", "Adventure"], "Friends"),
    ]
    samples = []
    start = date.today() + timedelta(days=10)
    for origin, dest_name, num_days, travellers, budget, interests, ttype in presets:
        end = start + timedelta(days=num_days - 1)
        gen, _, provider = await TripPlannerService.generate_itinerary(
            db=db,
            starting_location=origin,
            destination_name=dest_name,
            start_date=start,
            end_date=end,
            travellers=travellers,
            total_budget_inr=budget,
            interests=interests,
            travel_type=ttype,
            transportation_preference="train",
            accommodation_preference="midrange",
        )
        samples.append(
            {
                "title": f"{origin} to {dest_name}",
                "starting_location": origin,
                "destination_name": dest_name,
                "days": num_days,
                "travellers": travellers,
                "total_budget_inr": budget,
                "travel_type": ttype,
                "interests": interests,
                "provider": provider,
                "itinerary": gen.model_dump(),
            }
        )
    return {"samples": samples}


@router.post("/trip-planner/preview")
async def preview_trip_itinerary(payload: TripGenerateRequest, db: Session = Depends(get_db)):
    """Generate a rich itinerary preview (accessible to guests; requires login to save)."""
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="End date cannot precede start date.")

    generated, dest, provider_name = await TripPlannerService.generate_itinerary(
        db=db,
        starting_location=payload.starting_location,
        destination_name=payload.destination,
        start_date=payload.start_date,
        end_date=payload.end_date,
        travellers=payload.travellers,
        total_budget_inr=payload.total_budget_inr,
        interests=payload.interests,
        travel_type=payload.travel_type,
        transportation_preference=payload.transportation_preference,
        accommodation_preference=payload.accommodation_preference,
    )
    return {
        "preview_only": True,
        "title": f"{payload.starting_location} to {dest.name if dest else payload.destination}",
        "starting_location": payload.starting_location.strip(),
        "destination_name": dest.name if dest else payload.destination.strip(),
        "start_date": payload.start_date.isoformat(),
        "end_date": payload.end_date.isoformat(),
        "travellers": payload.travellers,
        "total_budget_inr": payload.total_budget_inr,
        "interests": payload.interests,
        "travel_type": payload.travel_type,
        "transportation_preference": payload.transportation_preference,
        "accommodation_preference": payload.accommodation_preference,
        "itineraries": [
            {
                "id": 0,
                "trip_id": 0,
                "version": 1,
                "summary": generated.summary,
                "route_overview": generated.route_overview,
                "estimated_total_cost_inr": generated.estimated_total_cost_inr,
                "cost_breakdown_json": generated.cost_breakdown_json,
                "detailed_plan_json": generated.detailed_plan_json,
                "ai_provider_used": provider_name,
                "is_estimate_disclaimer": "Costs, travel durations, and timings are estimated for planning purposes only.",
                "activities": [
                    {**a.model_dump(), "id": idx + 1, "itinerary_id": 0, "sort_order": idx}
                    for idx, a in enumerate(generated.activities)
                ],
                "created_at": date.today().isoformat(),
            }
        ],
    }


@router.post("/trip-planner/generate", response_model=TripOut, status_code=status.HTTP_201_CREATED)
async def generate_trip_itinerary(
    payload: TripGenerateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if payload.end_date < payload.start_date:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="End date cannot precede start date.")

    generated, dest, provider_name = await TripPlannerService.generate_itinerary(
        db=db,
        starting_location=payload.starting_location,
        destination_name=payload.destination,
        start_date=payload.start_date,
        end_date=payload.end_date,
        travellers=payload.travellers,
        total_budget_inr=payload.total_budget_inr,
        interests=payload.interests,
        travel_type=payload.travel_type,
        transportation_preference=payload.transportation_preference,
        accommodation_preference=payload.accommodation_preference,
    )

    trip = Trip(
        user_id=current_user.id,
        destination_id=dest.id if dest else None,
        title=f"{payload.starting_location} to {dest.name if dest else payload.destination}",
        starting_location=payload.starting_location.strip(),
        destination_name=dest.name if dest else payload.destination.strip(),
        start_date=payload.start_date,
        end_date=payload.end_date,
        travellers=payload.travellers,
        total_budget_inr=payload.total_budget_inr,
        interests=payload.interests,
        travel_type=payload.travel_type,
        transportation_preference=payload.transportation_preference,
        accommodation_preference=payload.accommodation_preference,
        share_token=secrets.token_urlsafe(12),
        is_public=False,
    )
    db.add(trip)
    db.flush()

    itinerary = Itinerary(
        trip_id=trip.id,
        version=1,
        summary=generated.summary,
        route_overview=generated.route_overview,
        estimated_total_cost_inr=generated.estimated_total_cost_inr,
        cost_breakdown_json=generated.cost_breakdown_json,
        detailed_plan_json=generated.detailed_plan_json,
        ai_provider_used=provider_name,
    )
    db.add(itinerary)
    db.flush()

    _persist_activities(db, itinerary.id, generated.activities)

    for cat, amt in generated.cost_breakdown_json.items():
        db.add(
            Expense(
                trip_id=trip.id,
                user_id=current_user.id,
                category=cat,
                title=f"Estimated {cat}",
                amount_inr=float(amt),
                is_estimated=True,
            )
        )

    db.commit()
    return _get_owned_trip(db, trip.id, current_user)


@router.get("/itineraries", response_model=List[TripOut])
def list_my_trips(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return (
        db.query(Trip)
        .options(joinedload(Trip.itineraries).joinedload(Itinerary.activities))
        .filter(Trip.user_id == current_user.id)
        .order_by(Trip.created_at.desc())
        .all()
    )


@router.get("/itineraries/shared/{share_token}", response_model=TripOut)
def get_shared_itinerary(share_token: str, db: Session = Depends(get_db)):
    trip = (
        db.query(Trip)
        .options(joinedload(Trip.itineraries).joinedload(Itinerary.activities))
        .filter(Trip.share_token == share_token, Trip.is_public.is_(True))
        .first()
    )
    if not trip:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Shared itinerary not found or private.")
    return trip


@router.get("/itineraries/{trip_id}", response_model=TripOut)
def get_trip_detail(trip_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _get_owned_trip(db, trip_id, current_user)


@router.post("/itineraries/{trip_id}/share")
def toggle_share_trip(
    trip_id: int,
    is_public: bool = True,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_owned_trip(db, trip_id, current_user)
    if not trip.share_token:
        trip.share_token = secrets.token_urlsafe(12)
    trip.is_public = is_public
    db.commit()
    return {"share_token": trip.share_token, "is_public": trip.is_public}


@router.patch("/itineraries/{trip_id}/budget", response_model=TripOut)
def update_trip_budget(
    trip_id: int,
    payload: BudgetUpdateRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_owned_trip(db, trip_id, current_user)
    trip.total_budget_inr = payload.total_budget_inr
    if trip.itineraries:
        latest = sorted(trip.itineraries, key=lambda x: x.version)[-1]
        plan = dict(latest.detailed_plan_json or {})
        bs = dict(plan.get("budget_summary") or {})
        est = float(latest.estimated_total_cost_inr)
        remaining = round(payload.total_budget_inr - est, 0)
        warnings = []
        if est > payload.total_budget_inr:
            warnings.append("Estimated itinerary cost exceeds updated budget.")
        bs["target_budget_inr"] = payload.total_budget_inr
        bs["remaining_budget_inr"] = remaining
        bs["warnings"] = warnings
        plan["budget_summary"] = bs
        latest.detailed_plan_json = plan
    db.commit()
    return _get_owned_trip(db, trip.id, current_user)


@router.post("/itineraries/{trip_id}/regenerate", response_model=TripOut)
async def regenerate_itinerary(
    trip_id: int,
    new_destination: str | None = None,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_owned_trip(db, trip_id, current_user)
    dest_name = new_destination.strip() if new_destination else trip.destination_name
    generated, dest, provider_name = await TripPlannerService.generate_itinerary(
        db=db,
        starting_location=trip.starting_location,
        destination_name=dest_name,
        start_date=trip.start_date,
        end_date=trip.end_date,
        travellers=trip.travellers,
        total_budget_inr=trip.total_budget_inr,
        interests=trip.interests,
        travel_type=trip.travel_type,
        transportation_preference=trip.transportation_preference,
        accommodation_preference=trip.accommodation_preference,
    )
    if dest:
        trip.destination_id = dest.id
        trip.destination_name = dest.name
        trip.title = f"{trip.starting_location} to {dest.name}"
    elif new_destination:
        trip.destination_name = dest_name
        trip.title = f"{trip.starting_location} to {dest_name}"

    next_ver = max([it.version for it in trip.itineraries], default=0) + 1
    itinerary = Itinerary(
        trip_id=trip.id,
        version=next_ver,
        summary=generated.summary,
        route_overview=generated.route_overview,
        estimated_total_cost_inr=generated.estimated_total_cost_inr,
        cost_breakdown_json=generated.cost_breakdown_json,
        detailed_plan_json=generated.detailed_plan_json,
        ai_provider_used=provider_name,
    )
    db.add(itinerary)
    db.flush()
    _persist_activities(db, itinerary.id, generated.activities)
    db.commit()
    return _get_owned_trip(db, trip.id, current_user)


@router.post("/itineraries/{trip_id}/regenerate-day", response_model=TripOut)
async def regenerate_single_day(
    trip_id: int,
    payload: RegenerateDayRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    trip = _get_owned_trip(db, trip_id, current_user)
    if not trip.itineraries:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No itinerary found.")
    latest = sorted(trip.itineraries, key=lambda x: x.version)[-1]

    # Generate fresh candidate activities and swap ONLY payload.day_number
    fresh, _, _ = await TripPlannerService.generate_itinerary(
        db=db,
        starting_location=trip.starting_location,
        destination_name=trip.destination_name,
        start_date=trip.start_date,
        end_date=trip.end_date,
        travellers=trip.travellers,
        total_budget_inr=trip.total_budget_inr,
        interests=(trip.interests + ([payload.focus_note] if payload.focus_note else [])),
        travel_type=trip.travel_type,
        transportation_preference=trip.transportation_preference,
        accommodation_preference=trip.accommodation_preference,
    )
    db.query(ItineraryActivity).filter(
        ItineraryActivity.itinerary_id == latest.id,
        ItineraryActivity.day_number == payload.day_number,
    ).delete()

    day_candidates = [a for a in fresh.activities if a.day_number == payload.day_number]
    if not day_candidates:
        day_candidates = fresh.activities[:3]
    for idx, act in enumerate(day_candidates):
        act.day_number = payload.day_number
        # Give refreshed label if focus note provided
        if payload.focus_note and idx == 0:
            act.description = f"[Refreshed for {payload.focus_note}] {act.description}"
        db.add(
            ItineraryActivity(
                itinerary_id=latest.id,
                attraction_id=act.attraction_id,
                day_number=payload.day_number,
                time_slot=act.time_slot,
                time_label=act.time_label,
                sort_order=idx,
                title=act.title,
                description=act.description,
                location_name=act.location_name,
                estimated_cost_inr=act.estimated_cost_inr,
                travel_time_mins=act.travel_time_mins,
                distance_km=act.distance_km,
                opening_hours_note=act.opening_hours_note,
                details_json=act.details_json.model_dump(),
            )
        )
    db.commit()
    return _get_owned_trip(db, trip.id, current_user)


@router.post("/itineraries/{itinerary_id}/activities", response_model=ItineraryActivityOut, status_code=status.HTTP_201_CREATED)
def add_activity(
    itinerary_id: int,
    payload: ItineraryActivityCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    itinerary = db.query(Itinerary).join(Trip).filter(Itinerary.id == itinerary_id, Trip.user_id == current_user.id).first()
    if not itinerary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found.")
    act = ItineraryActivity(itinerary_id=itinerary.id, sort_order=len(itinerary.activities) + 1, **payload.model_dump())
    db.add(act)
    db.commit()
    db.refresh(act)
    return act


@router.put("/itineraries/{itinerary_id}/activities/{activity_id}", response_model=ItineraryActivityOut)
def update_activity(
    itinerary_id: int,
    activity_id: int,
    payload: ItineraryActivityUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    act = (
        db.query(ItineraryActivity)
        .join(Itinerary)
        .join(Trip)
        .filter(
            ItineraryActivity.id == activity_id,
            Itinerary.id == itinerary_id,
            Trip.user_id == current_user.id,
        )
        .first()
    )
    if not act:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity not found.")
    for field, val in payload.model_dump(exclude_unset=True).items():
        setattr(act, field, val)
    db.commit()
    db.refresh(act)
    return act


@router.post("/itineraries/{itinerary_id}/activities/{activity_id}/replace", response_model=ItineraryActivityOut)
def replace_activity(
    itinerary_id: int,
    activity_id: int,
    payload: ReplaceActivityRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    itinerary = (
        db.query(Itinerary)
        .join(Trip)
        .options(joinedload(Itinerary.activities))
        .filter(Itinerary.id == itinerary_id, Trip.user_id == current_user.id)
        .first()
    )
    if not itinerary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found.")
    act = next((a for a in itinerary.activities if a.id == activity_id), None)
    if not act:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity not found.")

    trip = db.query(Trip).filter(Trip.id == itinerary.trip_id).first()
    existing_titles = {a.title.lower() for a in itinerary.activities}
    guide = get_curated_guide(trip.destination_name if trip else "")

    replacement = None
    if guide:
        for cand in guide["attractions"]:
            if cand["title"].lower() not in existing_titles:
                replacement = cand
                break

    if replacement:
        act.title = replacement["title"]
        act.description = replacement["description"]
        act.location_name = replacement["location_name"]
        act.estimated_cost_inr = float(replacement.get("estimated_cost_inr", 350))
        act.opening_hours_note = replacement.get("opening_hours_note")
        act.details_json = {
            "image_url": replacement["image_url"],
            "historical_importance": replacement["historical_importance"],
            "why_visit": replacement["why_visit"],
            "main_highlights": replacement["main_highlights"],
            "activities": replacement["activities"],
            "best_visiting_time": replacement["best_visiting_time"],
            "recommended_duration": replacement["recommended_duration"],
            "entry_fee_note": replacement["entry_fee_note"],
            "transportation_options": replacement["transportation_options"],
            "nearby_attractions": replacement["nearby_attractions"],
            "nearby_restaurants": replacement.get("restaurants", []),
            "travel_tips": replacement["travel_tips"],
            "accessibility_info": replacement["accessibility_info"],
        }
    else:
        hint = payload.preference_hint or "Scenic Local Experience"
        act.title = f"{trip.destination_name if trip else 'Local'} {hint} Alternative"
        act.description = f"Curated alternative stop in {trip.destination_name if trip else 'destination'} tailored around {hint}."
        act.details_json = {
            **(act.details_json or {}),
            "why_visit": f"Suggested alternative focusing on {hint}.",
        }

    db.commit()
    db.refresh(act)
    return act


@router.post("/itineraries/{itinerary_id}/activities/reorder", response_model=List[ItineraryActivityOut])
def reorder_activities(
    itinerary_id: int,
    payload: ReorderActivitiesRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    itinerary = (
        db.query(Itinerary)
        .join(Trip)
        .options(joinedload(Itinerary.activities))
        .filter(Itinerary.id == itinerary_id, Trip.user_id == current_user.id)
        .first()
    )
    if not itinerary:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Itinerary not found.")
    act_map = {a.id: a for a in itinerary.activities}
    for idx, aid in enumerate(payload.activity_ids):
        if aid in act_map:
            act_map[aid].sort_order = idx
    db.commit()
    return sorted(itinerary.activities, key=lambda x: (x.day_number, x.sort_order))


@router.post("/itineraries/{itinerary_id}/activities/{activity_id}/ask")
async def ask_about_activity(
    itinerary_id: int,
    activity_id: int,
    payload: AskPlaceRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    act = (
        db.query(ItineraryActivity)
        .join(Itinerary)
        .join(Trip)
        .filter(
            ItineraryActivity.id == activity_id,
            Itinerary.id == itinerary_id,
            Trip.user_id == current_user.id,
        )
        .first()
    )
    if not act:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity not found.")
    trip = db.query(Trip).join(Itinerary).filter(Itinerary.id == itinerary_id).first()
    return await TripPlannerService.ask_about_place(
        place_title=act.title,
        destination_name=trip.destination_name if trip else act.location_name,
        question=payload.question,
        details=act.details_json or {},
    )


@router.delete("/itineraries/{itinerary_id}/activities/{activity_id}", response_model=MessageResponse)
def delete_activity(
    itinerary_id: int,
    activity_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    act = (
        db.query(ItineraryActivity)
        .join(Itinerary)
        .join(Trip)
        .filter(
            ItineraryActivity.id == activity_id,
            Itinerary.id == itinerary_id,
            Trip.user_id == current_user.id,
        )
        .first()
    )
    if not act:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Activity not found.")
    db.delete(act)
    db.commit()
    return MessageResponse(message="Activity removed from itinerary.")


@router.get("/itineraries/{trip_id}/pdf")
def export_itinerary_pdf(trip_id: int, current_user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    trip = _get_owned_trip(db, trip_id, current_user)
    if not trip.itineraries:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="No itinerary generated for this trip.")
    latest = sorted(trip.itineraries, key=lambda x: x.version)[-1]
    pdf_bytes = build_itinerary_pdf(trip, latest)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="TravelSathi_Trip_{trip.id}.pdf"'},
    )
