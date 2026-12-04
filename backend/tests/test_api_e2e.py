from datetime import date, timedelta


def _login(client, email: str, password: str) -> str:
    resp = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert resp.status_code == 200, resp.text
    return resp.json()["access_token"]


def test_health_check(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json()["status"] == "healthy"


def test_register_login_and_rbac_protection(client):
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "email": "pytest.tourist@travelsathi.demo",
            "password": "StrongPassword@123",
            "full_name": "Pytest Tourist",
            "role": "ADMIN",  # Should safely downgrade public registration to TOURIST
        },
    )
    assert reg.status_code == 201, reg.text
    data = reg.json()
    assert data["user"]["role"] == "TOURIST"
    token = data["access_token"]

    # Tourist must NOT access admin analytics
    forbidden = client.get("/api/v1/admin/analytics", headers={"Authorization": f"Bearer {token}"})
    assert forbidden.status_code == 403


def test_ml_destination_recommendation_and_budget_prediction(client):
    rec = client.post(
        "/api/v1/recommendations/destinations",
        json={
            "origin_city": "Pune",
            "budget_inr": 8000,
            "duration_days": 2,
            "travellers": 2,
            "interests": ["Nature", "Adventure"],
            "season": "Winter",
            "top_k": 4,
        },
    )
    assert rec.status_code == 200, rec.text
    names = [r["name"] for r in rec.json()["recommendations"]]
    assert any(n in names for n in ["Lonavala", "Mahabaleshwar", "Matheran", "Panchgani"])

    bud = client.post(
        "/api/v1/budget/estimate",
        json={
            "destination_slug": "goa",
            "travellers": 2,
            "days": 3,
            "season": "Winter",
            "transport_type": "train",
            "accommodation_category": "midrange",
        },
    )
    assert bud.status_code == 200, bud.text
    bjson = bud.json()
    assert bjson["predicted_total_inr"] > 0
    assert len(bjson["category_breakdown"]) == 8


def test_ai_trip_planner_edit_and_pdf_export(client):
    token = _login(client, "aarav.tourist@travelsathi.demo", "DemoPass@123")
    headers = {"Authorization": f"Bearer {token}"}

    start = date.today() + timedelta(days=10)
    end = start + timedelta(days=2)
    gen = client.post(
        "/api/v1/trip-planner/generate",
        headers=headers,
        json={
            "starting_location": "Pune",
            "destination": "Goa",
            "start_date": start.isoformat(),
            "end_date": end.isoformat(),
            "travellers": 2,
            "total_budget_inr": 15000,
            "interests": ["Beaches", "Adventure", "Food and culture"],
            "travel_type": "Friends",
            "transportation_preference": "train",
            "accommodation_preference": "midrange",
        },
    )
    assert gen.status_code == 201, gen.text
    trip = gen.json()
    assert trip["destination_name"] == "Goa"
    itinerary = trip["itineraries"][0]
    assert len(itinerary["activities"]) >= 6

    # Add custom activity
    add_act = client.post(
        f"/api/v1/itineraries/{itinerary['id']}/activities",
        headers=headers,
        json={
            "day_number": 1,
            "time_slot": "evening",
            "title": "Chapora Sunset Walk",
            "description": "Evening walk along Chapora fort ridge.",
            "location_name": "Chapora, Goa",
            "estimated_cost_inr": 250,
            "travel_time_mins": 20,
            "distance_km": 4.2,
        },
    )
    assert add_act.status_code == 201, add_act.text

    # Export PDF
    pdf = client.get(f"/api/v1/itineraries/{trip['id']}/pdf", headers=headers)
    assert pdf.status_code == 200
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content[:4] == b"%PDF"


def test_advanced_planner_test_cases_samples_and_controls(client):
    # Public samples for guest dashboard
    samples = client.get("/api/v1/trip-planner/samples")
    assert samples.status_code == 200, samples.text
    assert len(samples.json()["samples"]) == 3

    token = _login(client, "aarav.tourist@travelsathi.demo", "DemoPass@123")
    headers = {"Authorization": f"Bearer {token}"}
    start = date.today() + timedelta(days=15)

    # Test Case 1: Pune to Goa 3 days, 15000, 2 travellers
    r1 = client.post(
        "/api/v1/trip-planner/generate",
        headers=headers,
        json={
            "starting_location": "Pune",
            "destination": "Goa",
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=2)).isoformat(),
            "travellers": 2,
            "total_budget_inr": 15000,
            "interests": ["Beaches", "Adventure", "Food and culture"],
            "travel_type": "Friends",
        },
    )
    assert r1.status_code == 201, r1.text
    t1 = r1.json()
    it1 = t1["itineraries"][0]
    assert it1["detailed_plan_json"]["days"][0]["day_title"]
    assert it1["activities"][0]["details_json"]["why_visit"]
    assert len(it1["detailed_plan_json"]["route_segments"]) >= 3

    # Ask AI about first attraction
    first_act_id = it1["activities"][0]["id"]
    ask_res = client.post(
        f"/api/v1/itineraries/{it1['id']}/activities/{first_act_id}/ask",
        headers=headers,
        json={"question": "Why should I visit this place?"},
    )
    assert ask_res.status_code == 200
    assert ask_res.json()["answer"]

    # Replace attraction
    rep_res = client.post(
        f"/api/v1/itineraries/{it1['id']}/activities/{first_act_id}/replace",
        headers=headers,
        json={"preference_hint": "Photography"},
    )
    assert rep_res.status_code == 200

    # Regenerate single day
    regen_day = client.post(
        f"/api/v1/itineraries/{t1['id']}/regenerate-day",
        headers=headers,
        json={"day_number": 2, "focus_note": "Relaxed culture"},
    )
    assert regen_day.status_code == 200

    # Test Case 2: Pune to Mahabaleshwar 2 days, 8000, Family
    r2 = client.post(
        "/api/v1/trip-planner/generate",
        headers=headers,
        json={
            "starting_location": "Pune",
            "destination": "Mahabaleshwar",
            "start_date": start.isoformat(),
            "end_date": (start + timedelta(days=1)).isoformat(),
            "travellers": 4,
            "total_budget_inr": 8000,
            "interests": ["Nature", "Family activities"],
            "travel_type": "Family",
        },
    )
    assert r2.status_code == 201
    assert len(r2.json()["itineraries"][0]["detailed_plan_json"]["days"]) == 2

    # Test Case 3: Pune to Lonavala 1 day, 3000, Nature & Adventure
    r3 = client.post(
        "/api/v1/trip-planner/generate",
        headers=headers,
        json={
            "starting_location": "Pune",
            "destination": "Lonavala",
            "start_date": start.isoformat(),
            "end_date": start.isoformat(),
            "travellers": 2,
            "total_budget_inr": 3000,
            "interests": ["Nature", "Adventure"],
            "travel_type": "Friends",
        },
    )
    assert r3.status_code == 201
    assert len(r3.json()["itineraries"][0]["detailed_plan_json"]["days"]) == 1


def test_rag_chatbot_and_group_settlements(client):
    token = _login(client, "aarav.tourist@travelsathi.demo", "DemoPass@123")
    headers = {"Authorization": f"Bearer {token}"}

    ask = client.post(
        "/api/v1/chatbot/ask",
        headers=headers,
        json={"question": "Which places should I visit in Goa?", "session_id": "pytest"},
    )
    assert ask.status_code == 200, ask.text
    assert len(ask.json()["sources"]) >= 1
    assert "Goa" in ask.json()["answer"]

    # Create group & compute settlements
    grp = client.post(
        "/api/v1/groups",
        headers=headers,
        json={"name": "Pytest Group", "destination_name": "Goa", "budget_inr": 12000, "interests": ["Beaches"]},
    )
    assert grp.status_code == 201, grp.text
    group_id = grp.json()["id"]

    # Second member joins via invite code
    t2 = _login(client, "rohan.traveller@travelsathi.demo", "DemoPass@123")
    join = client.post(
        "/api/v1/groups/join",
        headers={"Authorization": f"Bearer {t2}"},
        json={"invite_code": grp.json()["invite_code"]},
    )
    assert join.status_code == 200
    assert len(join.json()["members"]) == 2

    # Add group expense and verify settlement
    client.post(
        "/api/v1/expenses",
        headers=headers,
        json={"group_id": group_id, "category": "Food", "title": "Group Dinner", "amount_inr": 2000},
    )
    settle = client.get(f"/api/v1/groups/{group_id}/settlements", headers=headers)
    assert settle.status_code == 200
    assert settle.json()["total_group_spend_inr"] == 2000.0
    assert settle.json()["settlements"][0]["amount_inr"] == 1000.0


def test_hidden_gems_and_admin_moderation(client):
    tourist_token = _login(client, "aarav.tourist@travelsathi.demo", "DemoPass@123")
    admin_token = _login(client, "admin@travelsathi.demo", "AdminPass@123")

    sub = client.post(
        "/api/v1/hidden-gems",
        headers={"Authorization": f"Bearer {tourist_token}"},
        json={
            "name": "Kaas Secret Ridge",
            "location_name": "Satara, Maharashtra",
            "category": "Nature",
            "description": "Seasonal wildflower plateau lookout away from main crowds.",
            "latitude": 17.72,
            "longitude": 73.82,
        },
    )
    assert sub.status_code == 201
    gem_id = sub.json()["id"]
    assert sub.json()["status"] == "PENDING"

    # Admin approves it
    ver = client.patch(
        f"/api/v1/admin/hidden-gems/{gem_id}/verify?status_value=APPROVED",
        headers={"Authorization": f"Bearer {admin_token}"},
    )
    assert ver.status_code == 200
    assert ver.json()["status"] == "APPROVED"

    # Now visible in public approved list
    pub = client.get("/api/v1/hidden-gems")
    assert any(g["id"] == gem_id for g in pub.json())


def test_weather_safety_and_hotels(client):
    w = client.get("/api/v1/weather?city=Goa")
    assert w.status_code == 200
    assert "fetched_at" in w.json()

    hotels = client.get("/api/v1/hotels?eco_only=true&target_budget=3000")
    assert hotels.status_code == 200
    assert len(hotels.json()) >= 1

    token = _login(client, "aarav.tourist@travelsathi.demo", "DemoPass@123")
    sos = client.post(
        "/api/v1/safety/sos",
        headers={"Authorization": f"Bearer {token}"},
        json={"latitude": 15.2993, "longitude": 74.124, "confirmed": True},
    )
    assert sos.status_code == 200
    assert sos.json()["dispatched_to_emergency_services"] is False
