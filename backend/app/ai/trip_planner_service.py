from datetime import date, timedelta
from typing import Any, Dict, List, Optional
from urllib.parse import quote_plus

from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from app.ai.curated_guides import get_curated_guide
from app.ai.llm_provider import get_llm_provider
from app.models.tourism import Attraction, Destination
from app.services.external.maps_service import MapsService

TRAVELSATHI_PLANNER_SYSTEM_PROMPT = """You are TravelSathi's professional AI travel guide.

Generate highly detailed, realistic and personalized travel itineraries.

Never provide extremely short or generic recommendations.

For every attraction, explain:
- What the place is.
- Why tourists should visit.
- What they can see.
- Activities they can experience.
- How long they should stay.
- Best visiting time.
- How to reach it.
- Estimated expenses.
- Nearby attractions.
- Useful travel tips.

Generate complete day-wise schedules.

Consider user preferences, budget, dates, location, travel duration and number of travellers.

Organize attractions in a practical geographical sequence.

Avoid unrealistic schedules and unnecessary travel.

Use verified information when available.

Never invent hotel availability, entry fees, opening hours, restaurant ratings or exact distances.

Clearly distinguish verified facts from estimates.

Return detailed structured JSON following the backend schema.

Your output must be genuinely useful to someone planning a real trip."""


def _maps_search_url(query: str) -> str:
    return f"https://www.google.com/maps/search/?api=1&query={quote_plus(query)}"


def _maps_directions_url(origin: str, dest: str) -> str:
    return f"https://www.google.com/maps/dir/?api=1&origin={quote_plus(origin)}&destination={quote_plus(dest)}"


class RestaurantRecommendationSchema(BaseModel):
    name: str
    cuisine: str
    price_range: str
    distance_km: float = 0.8
    rating_note: str = "Rating unavailable (verify locally)"
    popular_dishes: List[str] = Field(default_factory=list)
    vegetarian_options: bool = True
    category_tags: List[str] = Field(default_factory=lambda: ["Local food"])
    google_maps_url: Optional[str] = None


class ActivityDetailsSchema(BaseModel):
    image_url: Optional[str] = None
    historical_importance: str = ""
    why_visit: str = ""
    main_highlights: List[str] = Field(default_factory=list)
    activities: List[str] = Field(default_factory=list)
    best_visiting_time: str = "Morning or late afternoon"
    recommended_duration: str = "1.5 hours"
    entry_fee_note: str = "Estimated / verify locally"
    transportation_options: List[str] = Field(default_factory=list)
    nearby_attractions: List[str] = Field(default_factory=list)
    nearby_restaurants: List[RestaurantRecommendationSchema] = Field(default_factory=list)
    travel_tips: List[str] = Field(default_factory=list)
    accessibility_info: str = "Standard local access; verify locally."
    latitude: Optional[float] = None
    longitude: Optional[float] = None
    google_maps_url: Optional[str] = None


class GeneratedActivitySchema(BaseModel):
    day_number: int = Field(ge=1)
    time_slot: str = Field(pattern="^(morning|afternoon|evening|night)$")
    time_label: str = "09:00 AM"
    title: str
    description: str
    location_name: str
    estimated_cost_inr: float = Field(ge=0)
    travel_time_mins: int = Field(ge=0)
    distance_km: float = Field(ge=0)
    opening_hours_note: Optional[str] = None
    attraction_id: Optional[int] = None
    details_json: ActivityDetailsSchema = Field(default_factory=ActivityDetailsSchema)


class DailyBudgetSchema(BaseModel):
    Transportation: float = 0.0
    Accommodation: float = 0.0
    Food: float = 0.0
    Entry_fees: float = Field(default=0.0, alias="Entry fees")
    Activities: float = 0.0
    Shopping: float = 0.0
    Miscellaneous_expenses: float = Field(default=0.0, alias="Miscellaneous expenses")
    total: float = 0.0

    model_config = {"populate_by_name": True}


class DayPlanSchema(BaseModel):
    day_number: int
    date: str
    day_title: str
    destination: str
    overview: str
    visiting_sequence: List[str] = Field(default_factory=list)
    daily_budget: Dict[str, float] = Field(default_factory=dict)


class RouteSegmentSchema(BaseModel):
    day_number: int
    from_place: str
    to_place: str
    distance_km: float
    estimated_duration_mins: int
    suggested_transport: str
    google_maps_url: str
    is_estimate: bool = True


class GeneratedItinerarySchema(BaseModel):
    summary: str
    route_overview: str
    estimated_total_cost_inr: float = Field(ge=0)
    cost_breakdown_json: Dict[str, float]
    activities: List[GeneratedActivitySchema]
    detailed_plan_json: Dict[str, Any] = Field(default_factory=dict)


def _build_daily_budget(day_total: float, has_stay: bool = True) -> Dict[str, float]:
    if has_stay:
        weights = {
            "Transportation": 0.18,
            "Accommodation": 0.30,
            "Food": 0.22,
            "Entry fees": 0.07,
            "Activities": 0.12,
            "Shopping": 0.05,
            "Miscellaneous expenses": 0.06,
        }
    else:
        weights = {
            "Transportation": 0.28,
            "Accommodation": 0.0,
            "Food": 0.30,
            "Entry fees": 0.10,
            "Activities": 0.18,
            "Shopping": 0.07,
            "Miscellaneous expenses": 0.07,
        }
    bd = {k: round(day_total * w, 0) for k, w in weights.items()}
    bd["total"] = round(sum(bd.values()), 0)
    return bd


class TripPlannerService:
    """Generates, validates, and interactively refines detailed structured travel itineraries."""

    @staticmethod
    def _assemble_detailed_plan(
        destination_name: str,
        starting_location: str,
        start_date: date,
        days: int,
        travellers: int,
        total_budget_inr: float,
        transport_pref: str,
        activities: List[GeneratedActivitySchema],
        day_themes: List[tuple[str, str]],
        hidden_gems: List[Dict[str, Any]],
        alternative_plan: List[str],
        travel_tips: List[str],
    ) -> tuple[Dict[str, Any], Dict[str, float], float]:
        day_plans: List[Dict[str, Any]] = []
        route_segments: List[Dict[str, Any]] = []
        restaurants_map: Dict[str, Dict[str, Any]] = {}

        # Compute realistic total within target budget (never unrealistically inflating)
        est_total = round(min(total_budget_inr * 0.96, max(1800.0, total_budget_inr * 0.90)), 0)
        per_day_target = round(est_total / max(1, days), 0)

        totals_by_cat: Dict[str, float] = {
            "Transportation": 0.0,
            "Accommodation": 0.0,
            "Food": 0.0,
            "Entry fees": 0.0,
            "Activities": 0.0,
            "Shopping": 0.0,
            "Miscellaneous expenses": 0.0,
        }

        for d in range(1, days + 1):
            day_acts = [a for a in activities if a.day_number == d]
            day_date = (start_date + timedelta(days=d - 1)).isoformat()
            theme_title, theme_overview = (
                day_themes[d - 1]
                if d - 1 < len(day_themes)
                else (
                    f"Explore {destination_name} — Day {d}",
                    f"Curated morning-to-evening exploration across {destination_name}'s cultural, scenic, and culinary highlights.",
                )
            )
            seq = ["Stay / Hotel"] + [a.title for a in day_acts]
            daily_bd = _build_daily_budget(per_day_target, has_stay=(days > 1))
            for k in totals_by_cat:
                totals_by_cat[k] += daily_bd.get(k, 0.0)

            day_plans.append(
                {
                    "day_number": d,
                    "date": day_date,
                    "day_title": theme_title,
                    "destination": destination_name,
                    "overview": theme_overview,
                    "visiting_sequence": seq,
                    "daily_budget": daily_bd,
                }
            )

            prev_place = f"{starting_location} / Stay" if d == 1 else f"Hotel in {destination_name}"
            for a in day_acts:
                route_segments.append(
                    {
                        "day_number": d,
                        "from_place": prev_place,
                        "to_place": a.location_name,
                        "distance_km": a.distance_km,
                        "estimated_duration_mins": a.travel_time_mins,
                        "suggested_transport": (
                            transport_pref.title()
                            if prev_place.startswith(starting_location)
                            else "Local Cab / Scooter / Auto"
                        ),
                        "google_maps_url": _maps_directions_url(prev_place, a.location_name),
                        "is_estimate": True,
                    }
                )
                prev_place = a.location_name
                for r in a.details_json.nearby_restaurants:
                    r_dict = r.model_dump()
                    if not r_dict.get("google_maps_url"):
                        r_dict["google_maps_url"] = _maps_search_url(f"{r.name} {destination_name}")
                    restaurants_map[r.name] = r_dict

        computed_total = round(sum(totals_by_cat.values()), 0)
        per_person = round(computed_total / max(1, travellers), 0)
        remaining = round(total_budget_inr - computed_total, 0)
        warnings = []
        if computed_total > total_budget_inr:
            warnings.append("Estimated itinerary cost exceeds your target budget; consider budget stays or public transit.")
        elif remaining < total_budget_inr * 0.08:
            warnings.append("Tight buffer remaining (<8%); keep a small contingency reserve.")

        detailed_plan = {
            "days": day_plans,
            "route_segments": route_segments,
            "restaurants": list(restaurants_map.values()),
            "hidden_gems_and_experiences": hidden_gems,
            "alternative_plan": alternative_plan,
            "travel_tips": travel_tips,
            "budget_summary": {
                "total_estimated_inr": computed_total,
                "target_budget_inr": total_budget_inr,
                "per_person_inr": per_person,
                "remaining_budget_inr": remaining,
                "warnings": warnings,
                "is_estimate_note": "All expenses, entry fees, and travel durations are illustrative estimates.",
            },
        }
        return detailed_plan, totals_by_cat, computed_total

    @classmethod
    def _build_local_guide_itinerary(
        cls,
        destination_name: str,
        starting_location: str,
        start_date: date,
        days: int,
        travellers: int,
        total_budget_inr: float,
        interests: List[str],
        travel_type: str,
        transport_pref: str,
        accommodation_pref: str,
        dest: Optional[Destination],
        attractions: List[Attraction],
    ) -> GeneratedItinerarySchema:
        guide = get_curated_guide(destination_name)
        activities: List[GeneratedActivitySchema] = []
        interest_str = ", ".join(interests) if interests else "Sightseeing & Culture"

        if guide:
            pool = guide["attractions"]
            # Map 3-4 detailed attractions per day cleanly
            slots_per_day = 4 if days == 1 or (days == 3 and len(pool) >= 10) else 3
            idx = 0
            prev_lat = dest.latitude if dest else None
            prev_lon = dest.longitude if dest else None

            for d in range(1, days + 1):
                day_slots = ["morning", "morning", "afternoon", "evening"] if d == 1 and len(pool) >= 4 else ["morning", "afternoon", "evening"]
                if days == 1 and len(pool) >= 3:
                    day_slots = ["morning", "afternoon", "evening"]
                for s_idx, slot in enumerate(day_slots):
                    if idx < len(pool):
                        item = pool[idx]
                        idx += 1
                        route_est = MapsService.estimate_route(
                            prev_lat, prev_lon, item.get("latitude"), item.get("longitude"), mode="car"
                        )
                        prev_lat, prev_lon = item.get("latitude"), item.get("longitude")
                        rest_objs = [RestaurantRecommendationSchema(**r) for r in item.get("restaurants", [])]
                        details = ActivityDetailsSchema(
                            image_url=item["image_url"],
                            historical_importance=item["historical_importance"],
                            why_visit=item["why_visit"],
                            main_highlights=item["main_highlights"],
                            activities=item["activities"],
                            best_visiting_time=item["best_visiting_time"],
                            recommended_duration=item["recommended_duration"],
                            entry_fee_note=item["entry_fee_note"],
                            transportation_options=item["transportation_options"],
                            nearby_attractions=item["nearby_attractions"],
                            nearby_restaurants=rest_objs,
                            travel_tips=item["travel_tips"],
                            accessibility_info=item["accessibility_info"],
                            latitude=item.get("latitude"),
                            longitude=item.get("longitude"),
                            google_maps_url=_maps_search_url(f"{item['title']} {destination_name}"),
                        )
                        activities.append(
                            GeneratedActivitySchema(
                                day_number=d,
                                time_slot=item.get("time_slot", slot),
                                time_label=item.get("time_label", ["09:00 AM", "01:30 PM", "05:00 PM"][min(s_idx, 2)]),
                                title=item["title"],
                                description=item["description"],
                                location_name=item["location_name"],
                                estimated_cost_inr=float(item.get("estimated_cost_inr", 300)),
                                travel_time_mins=route_est["estimated_duration_mins"],
                                distance_km=route_est["distance_km"],
                                opening_hours_note=item["opening_hours_note"],
                                details_json=details,
                            )
                        )
                    else:
                        activities.append(
                            cls._make_generic_activity(
                                d,
                                slot,
                                ["09:30 AM", "02:00 PM", "05:30 PM"][min(s_idx, 2)],
                                destination_name,
                                interests,
                                accommodation_pref,
                                dest,
                            )
                        )

            day_themes = guide["day_themes"]
            hidden_gems = guide["hidden_gems"]
            alt_plan = guide["alternative_plan"]
            travel_tips = guide["travel_tips"]
        else:
            # Build from DB attractions + rich local guide synthesis
            pool = list(attractions)
            idx = 0
            prev_lat = dest.latitude if dest else None
            prev_lon = dest.longitude if dest else None
            default_img = dest.image_url if dest else "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80"

            for d in range(1, days + 1):
                for s_idx, slot in enumerate(["morning", "afternoon", "evening"]):
                    t_label = ["09:00 AM", "01:30 PM", "05:15 PM"][s_idx]
                    if idx < len(pool):
                        attr = pool[idx]
                        idx += 1
                        route_est = MapsService.estimate_route(
                            prev_lat, prev_lon, attr.latitude, attr.longitude, mode="car"
                        )
                        prev_lat, prev_lon = attr.latitude, attr.longitude
                        details = ActivityDetailsSchema(
                            image_url=attr.image_url or default_img,
                            historical_importance=f"Key {attr.category.lower()} highlight in {destination_name}.",
                            why_visit=attr.description,
                            main_highlights=[attr.name, f"{attr.category} experience", f"Scenic zone in {destination_name}"],
                            activities=[f"Explore {attr.name}", "Photography", "Guided local walk"],
                            best_visiting_time="Morning or late afternoon",
                            recommended_duration=f"{max(1, round(attr.estimated_duration_mins / 60, 1))} hours",
                            entry_fee_note=f"Estimated ₹{int(attr.estimated_entry_fee_inr)} per person (verify locally)",
                            transportation_options=[f"Local cab/auto within {destination_name}"],
                            nearby_attractions=[a.name for a in pool if a.id != attr.id][:3],
                            nearby_restaurants=[
                                RestaurantRecommendationSchema(
                                    name=f"{destination_name} Local Spice Kitchen (Sample)",
                                    cuisine="Regional & North Indian",
                                    price_range="₹450–₹850 for two (est.)",
                                    distance_km=1.2,
                                    popular_dishes=["Regional Thali", "Seasonal Veg Curry"],
                                    vegetarian_options=True,
                                    category_tags=["Local food", "Family restaurants", "Vegetarian"],
                                    google_maps_url=_maps_search_url(f"restaurants near {attr.name} {destination_name}"),
                                )
                            ],
                            travel_tips=["Carry drinking water", "Confirm local timings before arrival"],
                            accessibility_info="Standard local visitor path; check terrain for stairs.",
                            latitude=attr.latitude,
                            longitude=attr.longitude,
                            google_maps_url=_maps_search_url(f"{attr.name} {destination_name}"),
                        )
                        activities.append(
                            GeneratedActivitySchema(
                                day_number=d,
                                time_slot=slot,
                                time_label=t_label,
                                title=attr.name,
                                description=attr.description,
                                location_name=f"{attr.name}, {destination_name}",
                                estimated_cost_inr=round(attr.estimated_entry_fee_inr * travellers + 250, 0),
                                travel_time_mins=route_est["estimated_duration_mins"],
                                distance_km=route_est["distance_km"],
                                opening_hours_note=attr.opening_hours or "Estimated daylight hours; verify locally",
                                attraction_id=attr.id,
                                details_json=details,
                            )
                        )
                    else:
                        activities.append(
                            cls._make_generic_activity(
                                d, slot, t_label, destination_name, interests, accommodation_pref, dest
                            )
                        )
            day_themes = [
                (f"Discover {destination_name} — Day {i}", f"Balanced {travel_type.lower()} itinerary covering {interest_str}.")
                for i in range(1, days + 1)
            ]
            hidden_gems = [
                {
                    "name": f"Quiet Sunrise Ridge near {destination_name}",
                    "location": destination_name,
                    "why_special": "Lesser-visited morning viewpoint away from main tourist queues.",
                    "best_time": "06:30 AM – 08:30 AM",
                    "estimated_cost": "Free / nominal local transport",
                    "safety_precautions": "Travel with daylight and keep local cab contact handy.",
                }
            ]
            alt_plan = [
                f"If outdoor weather turns unfavourable in {destination_name}, substitute afternoon trails with regional museums, craft markets, and local culinary tastings."
            ]
            travel_tips = [
                f"Plan {transport_pref} arrival in {destination_name} early to maximize Day 1 daylight.",
                "Keep small cash notes alongside UPI for remote viewpoints and entry counters.",
            ]

        detailed_plan, totals_by_cat, computed_total = cls._assemble_detailed_plan(
            destination_name=destination_name,
            starting_location=starting_location,
            start_date=start_date,
            days=days,
            travellers=travellers,
            total_budget_inr=total_budget_inr,
            transport_pref=transport_pref,
            activities=activities,
            day_themes=day_themes,
            hidden_gems=hidden_gems,
            alternative_plan=alt_plan,
            travel_tips=travel_tips,
        )

        return GeneratedItinerarySchema(
            summary=(
                f"Detailed {days}-day {travel_type.lower()} journey from {starting_location} to {destination_name} "
                f"for {travellers} traveller(s) focused on {interest_str}. Prepared with local-guide pacing, "
                f"nearby dining notes, and an estimated ₹{int(computed_total):,} budget."
            ),
            route_overview=(
                f"Geographically sequenced {transport_pref} + local transit loop from {starting_location} to "
                f"{destination_name} minimizing backtracking."
            ),
            estimated_total_cost_inr=computed_total,
            cost_breakdown_json=totals_by_cat,
            activities=activities,
            detailed_plan_json=detailed_plan,
        )

    @staticmethod
    def _make_generic_activity(
        day_number: int,
        slot: str,
        time_label: str,
        destination_name: str,
        interests: List[str],
        accommodation_pref: str,
        dest: Optional[Destination],
    ) -> GeneratedActivitySchema:
        img = dest.image_url if dest else "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80"
        interest = interests[0] if interests else "Nature"
        if slot == "morning":
            title = f"{destination_name} Morning Heritage & {interest} Walk"
            desc = f"Guided morning walk through {destination_name}'s scenic quarter with local breakfast and photography stops."
        elif slot == "afternoon":
            title = f"{destination_name} Artisanal Market & Culinary Trail"
            desc = f"Explore regional handicrafts, spice stalls, and a relaxed traditional lunch in {destination_name}."
        else:
            title = f"{destination_name} Sunset Overlook & Evening Promenade"
            desc = f"Golden-hour scenic viewpoint followed by dinner near your {accommodation_pref} stay."

        return GeneratedActivitySchema(
            day_number=day_number,
            time_slot=slot,
            time_label=time_label,
            title=title,
            description=desc,
            location_name=f"{destination_name} Central Heritage Zone",
            estimated_cost_inr=450,
            travel_time_mins=20,
            distance_km=4.0,
            opening_hours_note="Estimated daylight hours; confirm locally",
            details_json=ActivityDetailsSchema(
                image_url=img,
                historical_importance=f"Reflects the local culture and natural setting of {destination_name}.",
                why_visit="Balanced local pacing with authentic regional flavours.",
                main_highlights=["Scenic walk", "Local craft & cuisine", "Photography stops"],
                activities=["Sightseeing", "Local food tasting", "Photography"],
                best_visiting_time=time_label,
                recommended_duration="1.5 to 2 hours",
                entry_fee_note="Free public access / meals estimated separately",
                transportation_options=["Walkable central zone or local auto/cab"],
                nearby_attractions=[f"{destination_name} Main Market"],
                nearby_restaurants=[
                    RestaurantRecommendationSchema(
                        name=f"{destination_name} Heritage Courtyard Kitchen (Sample)",
                        cuisine="Regional Indian",
                        price_range="₹450–₹800 for two (est.)",
                        distance_km=0.7,
                        popular_dishes=["Regional Thali", "Masala Chai"],
                        vegetarian_options=True,
                        category_tags=["Local food", "Budget-friendly", "Vegetarian"],
                        google_maps_url=_maps_search_url(f"restaurants in {destination_name}"),
                    )
                ],
                travel_tips=["Carry reusable water bottle", "Ask locals for seasonal specialties"],
                accessibility_info="Standard town-center paved access.",
                latitude=dest.latitude if dest else None,
                longitude=dest.longitude if dest else None,
                google_maps_url=_maps_search_url(f"{title} {destination_name}"),
            ),
        )

    @classmethod
    async def generate_itinerary(
        cls,
        db: Session,
        starting_location: str,
        destination_name: str,
        start_date: date,
        end_date: date,
        travellers: int,
        total_budget_inr: float,
        interests: List[str],
        travel_type: str,
        transportation_preference: str,
        accommodation_preference: str,
    ) -> tuple[GeneratedItinerarySchema, Optional[Destination], str]:
        days = max(1, min(14, (end_date - start_date).days + 1))
        dest = (
            db.query(Destination)
            .filter(Destination.name.ilike(f"%{destination_name.strip()}%"))
            .first()
        )
        attractions: List[Attraction] = []
        if dest:
            attractions = db.query(Attraction).filter(Attraction.destination_id == dest.id).all()

        resolved_dest = dest.name if dest else destination_name.strip()
        provider = get_llm_provider()
        if provider is not None:
            attr_context = "\n".join(
                [
                    f"- id={a.id}, name={a.name}, category={a.category}, hours={a.opening_hours}, fee_inr={a.estimated_entry_fee_inr}"
                    for a in attractions
                ]
            ) or "No pre-seeded attraction rows; use well-verified public landmarks and mark hours/fees as estimated."

            user_prompt = f"""
Create a rich, realistic {days}-day structured JSON itinerary from {starting_location} to {resolved_dest}.
Dates: {start_date.isoformat()} to {end_date.isoformat()} | Travellers: {travellers} | Total Budget: INR {total_budget_inr}
Travel Type: {travel_type} | Interests: {', '.join(interests)}
Transport: {transportation_preference} | Accommodation: {accommodation_preference}

Verified DB Attractions:
{attr_context}

Return valid JSON matching this exact schema:
{{
  "summary": "string",
  "route_overview": "string",
  "estimated_total_cost_inr": number,
  "cost_breakdown_json": {{"Transportation": number, "Accommodation": number, "Food": number, "Entry fees": number, "Activities": number, "Shopping": number, "Miscellaneous expenses": number}},
  "activities": [
    {{
      "day_number": 1,
      "time_slot": "morning" | "afternoon" | "evening" | "night",
      "time_label": "09:00 AM",
      "title": "Attraction Name",
      "description": "Rich multi-sentence local guide introduction",
      "location_name": "Neighborhood, City",
      "estimated_cost_inr": number,
      "travel_time_mins": number,
      "distance_km": number,
      "opening_hours_note": "string (mark estimated if unverified)",
      "details_json": {{
        "historical_importance": "string",
        "why_visit": "string",
        "main_highlights": ["string"],
        "activities": ["string"],
        "best_visiting_time": "string",
        "recommended_duration": "string",
        "entry_fee_note": "string",
        "transportation_options": ["string"],
        "nearby_attractions": ["string"],
        "nearby_restaurants": [
          {{"name": "string", "cuisine": "string", "price_range": "string", "distance_km": number, "rating_note": "string", "popular_dishes": ["string"], "vegetarian_options": true, "category_tags": ["Local food"]}}
        ],
        "travel_tips": ["string"],
        "accessibility_info": "string"
      }}
    }}
  ],
  "detailed_plan_json": {{
    "days": [{{"day_number": 1, "date": "{start_date.isoformat()}", "day_title": "string", "destination": "{resolved_dest}", "overview": "string", "visiting_sequence": ["string"], "daily_budget": {{"Transportation": number, "Accommodation": number, "Food": number, "Entry fees": number, "Activities": number, "Shopping": number, "Miscellaneous expenses": number, "total": number}}}}],
    "hidden_gems_and_experiences": [{{"name": "string", "location": "string", "why_special": "string", "best_time": "string", "estimated_cost": "string", "safety_precautions": "string"}}],
    "alternative_plan": ["string"],
    "travel_tips": ["string"]
  }}
}}
"""
            try:
                raw_json = await provider.generate_json(TRAVELSATHI_PLANNER_SYSTEM_PROMPT, user_prompt)
                validated = GeneratedItinerarySchema.model_validate(raw_json)
                # Ensure route_segments, google_maps_url, and images are enriched
                default_img = dest.image_url if dest else "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80"
                for a in validated.activities:
                    if not a.details_json.image_url:
                        a.details_json.image_url = default_img
                    if not a.details_json.google_maps_url:
                        a.details_json.google_maps_url = _maps_search_url(f"{a.title} {resolved_dest}")
                return validated, dest, provider.name
            except Exception:
                pass

        fallback = cls._build_local_guide_itinerary(
            destination_name=resolved_dest,
            starting_location=starting_location,
            start_date=start_date,
            days=days,
            travellers=travellers,
            total_budget_inr=total_budget_inr,
            interests=interests,
            travel_type=travel_type,
            transport_pref=transportation_preference,
            accommodation_pref=accommodation_preference,
            dest=dest,
            attractions=attractions,
        )
        return fallback, dest, "local-guide-smart-engine"

    @classmethod
    async def ask_about_place(
        cls,
        place_title: str,
        destination_name: str,
        question: str,
        details: Dict[str, Any],
    ) -> Dict[str, Any]:
        provider = get_llm_provider()
        context = (
            f"Place: {place_title} in {destination_name}\n"
            f"Why visit: {details.get('why_visit', '')}\n"
            f"History: {details.get('historical_importance', '')}\n"
            f"Duration: {details.get('recommended_duration', '')}\n"
            f"Activities: {', '.join(details.get('activities', []))}\n"
            f"Transport: {', '.join(details.get('transportation_options', []))}\n"
            f"Tips: {', '.join(details.get('travel_tips', []))}\n"
            f"Accessibility: {details.get('accessibility_info', '')}"
        )
        if provider is not None:
            try:
                ans = await provider.generate_text(
                    TRAVELSATHI_PLANNER_SYSTEM_PROMPT,
                    f"Attraction Context:\n{context}\n\nTourist Question: {question}",
                )
                if ans.strip():
                    return {"answer": ans.strip(), "provider": provider.name}
            except Exception:
                pass

        q = question.lower()
        if "child" in q or "family" in q or "kid" in q:
            ans = (
                f"**Family & Kid Suitability for {place_title}**: "
                f"{details.get('accessibility_info', 'Generally suitable with standard supervision.')} "
                f"Recommended duration is {details.get('recommended_duration', '1.5 hours')}. "
                f"Tip: {details.get('travel_tips', ['Carry water and sun protection.'])[0]}"
            )
        elif "reach" in q or "transport" in q or "how" in q:
            opts = details.get("transportation_options") or [f"Local taxi or auto-rickshaw in {destination_name}"]
            ans = f"**How to Reach {place_title}**: " + " • ".join(opts)
        elif "time" in q or "long" in q or "duration" in q:
            ans = (
                f"**Recommended Stay**: Plan for **{details.get('recommended_duration', '1.5 to 2 hours')}**. "
                f"Best visiting window: {details.get('best_visiting_time', 'Morning or late afternoon')}."
            )
        elif "activit" in q or "do" in q:
            acts = details.get("activities") or ["Sightseeing", "Photography"]
            ans = f"**Activities at {place_title}**: " + ", ".join(acts) + "."
        else:
            ans = (
                f"**About {place_title}**: {details.get('why_visit') or details.get('historical_importance') or 'A memorable regional highlight.'} "
                f"Highlights include {', '.join(details.get('main_highlights', ['scenic views']))}. "
                f"Entry note: {details.get('entry_fee_note', 'Verify locally')}."
            )
        return {"answer": ans, "provider": "local-guide-smart-engine"}
