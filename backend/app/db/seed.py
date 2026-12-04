import csv
from datetime import date, timedelta
from pathlib import Path

from sqlalchemy.orm import Session

from app.core.config import ROOT_DIR
from app.core.database import Base, SessionLocal, engine
from app.core.security import get_password_hash
from app.models import (
    Attraction,
    AuditLog,
    Booking,
    BookingStatus,
    Business,
    BusinessService,
    Destination,
    EmergencyContact,
    Expense,
    Group,
    GroupMember,
    HiddenGem,
    Hotel,
    KnowledgeDocument,
    Notification,
    Review,
    SavedPlace,
    User,
    UserPreference,
    UserProfile,
    UserRole,
    VerificationStatus,
)

DESTINATION_IMAGES = {
    "lonavala": "https://images.unsplash.com/photo-1625505826533-5c80aca7d157?auto=format&fit=crop&w=1000&q=80",
    "mahabaleshwar": "https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1000&q=80",
    "panchgani": "https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=1000&q=80",
    "matheran": "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1000&q=80",
    "goa": "https://images.unsplash.com/photo-1512343879784-a960bf40e7f2?auto=format&fit=crop&w=1000&q=80",
    "gokarna": "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=80",
    "udaipur": "https://images.unsplash.com/photo-1561361513-2d000a50f0dc?auto=format&fit=crop&w=1000&q=80",
    "jaipur": "https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1000&q=80",
    "manali": "https://images.unsplash.com/photo-1626621341517-bbf3d9990a23?auto=format&fit=crop&w=1000&q=80",
    "rishikesh": "https://images.unsplash.com/photo-1591017403286-fd8493524e1e?auto=format&fit=crop&w=1000&q=80",
    "munnar": "https://images.unsplash.com/photo-1593693397690-362cb9666fc2?auto=format&fit=crop&w=1000&q=80",
    "alleppey": "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=80",
    "hampi": "https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=1000&q=80",
    "coorg": "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80",
    "pondicherry": "https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=1000&q=80",
    "varanasi": "https://images.unsplash.com/photo-1561361058-c24cecae35ca?auto=format&fit=crop&w=1000&q=80",
    "leh-ladakh": "https://images.unsplash.com/photo-1581793745862-99fde7fa73d2?auto=format&fit=crop&w=1000&q=80",
    "andaman": "https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=1000&q=80",
    "kaziranga": "https://images.unsplash.com/photo-1535941339077-2dd1c7963098?auto=format&fit=crop&w=1000&q=80",
    "shillong": "https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=80",
    "kashmir": "https://images.unsplash.com/photo-1595815771614-ade9d652a65d?auto=format&fit=crop&w=1000&q=80",
    "kerala": "https://images.unsplash.com/photo-1602216056096-3b40cc0c9944?auto=format&fit=crop&w=1000&q=80",
}


def _sync_destinations_from_csv(db: Session) -> dict[str, Destination]:
    dataset_path = ROOT_DIR / "data" / "destinations" / "destinations_dataset.csv"
    existing = {d.slug: d for d in db.query(Destination).all()}
    with open(dataset_path, newline="", encoding="utf-8") as f:
        for idx, row in enumerate(csv.DictReader(f)):
            slug = row["slug"].strip()
            if slug in existing:
                continue
            dest = Destination(
                slug=slug,
                name=row["name"].strip(),
                state=row["state"].strip(),
                country=row["country"].strip(),
                category=row["category"].strip(),
                interests=[x.strip() for x in row["interests"].split(",") if x.strip()],
                description=row["description"].strip(),
                best_seasons=[x.strip() for x in row["best_seasons"].split(",") if x.strip()],
                avg_daily_cost_inr=float(row["avg_daily_cost_inr"]),
                popularity_score=float(row["popularity_score"]),
                sustainability_score=int(row["sustainability_score"]),
                sustainability_notes=(
                    f"Transparency note: {row['name']} scores {row['sustainability_score']}/100 based on "
                    "rail/bus access, eco-certified homestays, and walkable local zones (sample indicator)."
                ),
                latitude=float(row["latitude"]),
                longitude=float(row["longitude"]),
                image_url=DESTINATION_IMAGES.get(slug, DESTINATION_IMAGES["goa"]),
                is_featured=idx < 10 or slug in ("kashmir", "kerala", "rishikesh", "jaipur"),
                is_demo=True,
            )
            db.add(dest)
            existing[slug] = dest
    db.flush()
    return existing


def seed_database(db: Session) -> None:
    if db.query(User).first():
        _sync_destinations_from_csv(db)
        db.commit()
        return

    # 1. Users (Demo Accounts)
    tourist = User(
        email="aarav.tourist@travelsathi.demo",
        hashed_password=get_password_hash("DemoPass@123"),
        full_name="Aarav Deshmukh (Demo Tourist)",
        role=UserRole.TOURIST,
        is_verified=True,
    )
    owner = User(
        email="meera.business@travelsathi.demo",
        hashed_password=get_password_hash("DemoPass@123"),
        full_name="Meera Naik (Demo Business Owner)",
        role=UserRole.BUSINESS_OWNER,
        is_verified=True,
    )
    admin = User(
        email="admin@travelsathi.demo",
        hashed_password=get_password_hash("AdminPass@123"),
        full_name="TravelSathi Administrator",
        role=UserRole.ADMIN,
        is_verified=True,
    )
    friend = User(
        email="rohan.traveller@travelsathi.demo",
        hashed_password=get_password_hash("DemoPass@123"),
        full_name="Rohan Kulkarni (Demo Friend)",
        role=UserRole.TOURIST,
        is_verified=True,
    )
    db.add_all([tourist, owner, admin, friend])
    db.flush()

    db.add_all(
        [
            UserProfile(
                user_id=tourist.id,
                phone="+91-9820000001",
                city="Pune",
                bio="Weekend Sahyadri trekker, coastal food explorer, and eco-conscious traveller.",
                emergency_note="Demo profile for testing TravelSathi.",
            ),
            UserPreference(
                user_id=tourist.id,
                interests=["Nature", "Adventure", "Beaches", "Food and culture"],
                preferred_travel_type="Friends & Solo",
                budget_tier="midrange",
                transport_preference="train",
                accommodation_preference="eco-homestay",
            ),
            UserProfile(user_id=owner.id, phone="+91-9820000002", city="Goa", bio="Eco-resort and coastal tour operator."),
            UserPreference(user_id=owner.id, interests=["Beaches", "Food and culture"]),
            UserProfile(user_id=admin.id, city="Bengaluru", bio="Platform moderation and safety governance."),
            UserPreference(user_id=admin.id, interests=["Nature"]),
            UserProfile(user_id=friend.id, city="Pune", bio="Photography and heritage enthusiast."),
            UserPreference(user_id=friend.id, interests=["Beaches", "Historical places", "Food and culture"]),
        ]
    )

    # 2. Destinations from CSV
    dest_map = _sync_destinations_from_csv(db)

    # 3. Attractions (rich set across key destinations)
    attractions_seed = [
        ("goa", "Baga & Calangute Coastal Trail", "Beaches", "Morning shoreline walk, water sports zone, and beach shacks.", "06:00 - 22:00", 0, 120, True, False, 15.5553, 73.7517),
        ("goa", "Fort Aguada & Lighthouse", "Historical places", "17th-century Portuguese sea fort overlooking the Arabian Sea.", "09:30 - 18:00", 50, 90, True, False, 15.4920, 73.7737),
        ("goa", "Fontainhas Latin Quarter Walk", "Food and culture", "Heritage Portuguese pastel lanes, bakeries, and fado cafes.", "08:00 - 20:00", 0, 110, True, True, 15.4989, 73.8295),
        ("goa", "Sahakari Spice Plantation", "Nature", "Organic spice farm tour with traditional Goan lunch.", "09:00 - 16:30", 500, 150, True, False, 15.4050, 73.9980),
        ("goa", "Dudhsagar Waterfall Edge", "Adventure", "Four-tiered waterfall inside Bhagwan Mahaveer Sanctuary.", "07:00 - 16:00", 400, 210, True, False, 15.3144, 74.3143),
        ("goa", "Anjuna Wednesday Flea & Sunset", "Shopping", "Artisanal crafts, spices, and cliffside sunset views.", "10:00 - 20:00", 0, 120, True, False, 15.5736, 73.7407),
        ("lonavala", "Rajmachi & Lohagad Fort Trek", "Adventure", "Scenic Sahyadri fort trail with misty monsoon viewpoints.", "06:30 - 17:30", 50, 180, True, False, 18.7099, 73.4758),
        ("lonavala", "Karla & Bhaja Buddhist Caves", "Historical places", "Ancient rock-cut chaitya halls dating back to 2nd century BCE.", "09:00 - 17:00", 40, 100, True, True, 18.7834, 73.4706),
        ("lonavala", "Bhushi Dam & Lion's Point", "Nature", "Stepped dam cascades and valley panorama at sunset.", "08:00 - 18:30", 0, 90, True, False, 18.7244, 73.3944),
        ("mahabaleshwar", "Arthur's Seat & Savitri Point", "Nature", "Dramatic canyon cliffs overlooking Konkan valleys.", "06:00 - 18:30", 0, 90, True, False, 17.9498, 73.6352),
        ("mahabaleshwar", "Mapro Garden & Strawberry Farm", "Food and culture", "Fresh berry tastings, farm-to-table sandwiches, and chocolate factory.", "08:30 - 20:30", 0, 90, True, True, 17.9261, 73.7484),
        ("mahabaleshwar", "Pratapgad Hill Fort", "Historical places", "Historic Maratha mountain fortress surrounded by dense forest.", "06:00 - 18:00", 20, 150, True, False, 17.9372, 73.5789),
        ("matheran", "Panorama Point Toy Train Trail", "Nature", "Car-free red laterite forest walk to 360-degree sunrise cliff.", "06:00 - 18:30", 50, 140, True, False, 19.0022, 73.2660),
        ("panchgani", "Table Land Volcanic Plateau", "Adventure", "Vast flat-topped laterite plateau ideal for sunset walks.", "06:00 - 19:00", 20, 100, True, False, 17.9245, 73.8065),
        ("jaipur", "Amber Fort & Maota Lake", "Historical places", "Hilltop Rajput palace complex with Sheesh Mahal mirror work.", "08:00 - 17:30", 100, 150, False, True, 26.9855, 75.8513),
        ("jaipur", "Johari Bazaar & Hawa Mahal", "Shopping", "Iconic sandstone facade and heritage gem/textile market.", "09:00 - 17:00", 50, 120, True, True, 26.9239, 75.8267),
        ("munnar", "Kolukkumalai Tea Estate Sunrise", "Nature", "Organic high-elevation tea gardens and mist trails.", "05:30 - 16:00", 200, 160, True, False, 10.0803, 77.2244),
        ("rishikesh", "Triveni Ghat Ganga Aarti & Rafting", "Adventure", "Class III Himalayan river rapids followed by serene evening lamps.", "07:00 - 19:30", 600, 180, True, False, 30.1033, 78.2948),
    ]
    for slug, name, cat, desc, hrs, fee, dur, eco, indoor, lat, lon in attractions_seed:
        if slug in dest_map:
            db.add(
                Attraction(
                    destination_id=dest_map[slug].id,
                    name=name,
                    category=cat,
                    description=desc,
                    opening_hours=hrs,
                    estimated_entry_fee_inr=fee,
                    estimated_duration_mins=dur,
                    eco_friendly=eco,
                    indoor_alternative=indoor,
                    latitude=lat,
                    longitude=lon,
                    image_url=dest_map[slug].image_url,
                )
            )

    # 4. Hidden Gems (Approved + Pending for Admin moderation demo)
    gems = [
        HiddenGem(
            destination_id=dest_map["goa"].id,
            submitted_by=tourist.id,
            name="Butterfly Beach Secret Cove",
            location_name="Canacona, South Goa",
            category="Beaches",
            description="Secluded crescent cove reachable by forest trail or local fisherman boat, famous for calm waters and sunset crabs.",
            best_time_to_visit="November to February (Morning)",
            latitude=15.0205,
            longitude=73.9985,
            image_url="https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80",
            status=VerificationStatus.APPROVED,
            is_demo=True,
        ),
        HiddenGem(
            destination_id=dest_map["lonavala"].id,
            submitted_by=tourist.id,
            name="Devkund Forest Waterfall",
            location_name="Bhira, Near Lonavala",
            category="Nature",
            description="Emerald plunge waterfall tucked inside lush Sahyadri reserve forest along a guided riverside trek.",
            best_time_to_visit="October to January",
            latitude=18.4583,
            longitude=73.3812,
            image_url="https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80",
            status=VerificationStatus.APPROVED,
            is_demo=True,
        ),
        HiddenGem(
            destination_id=dest_map["hampi"].id,
            submitted_by=friend.id,
            name="Sanapur Lake Boulder Sunset",
            location_name="Anegundi Side, Hampi",
            category="Adventure",
            description="Tranquil reservoir bordered by surreal granite boulders, coracle crossings, and quiet village cafes.",
            best_time_to_visit="October to February (Sunset)",
            latitude=15.3740,
            longitude=76.4470,
            image_url="https://images.unsplash.com/photo-1589308078059-be1415eab4c3?auto=format&fit=crop&w=900&q=80",
            status=VerificationStatus.APPROVED,
            is_demo=True,
        ),
        HiddenGem(
            destination_id=dest_map["coorg"].id,
            submitted_by=tourist.id,
            name="Mandakini Misty Coffee Ridge",
            location_name="Somwarpet, North Coorg",
            category="Nature",
            description="Community-submitted ridge trail passing shade-grown cardamom and Arabica estates.",
            best_time_to_visit="September to March",
            latitude=12.5960,
            longitude=75.8470,
            image_url="https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80",
            status=VerificationStatus.PENDING,
            is_demo=True,
        ),
    ]
    db.add_all(gems)

    # 5. Hotels & Eco-Accommodations
    hotels = [
        Hotel(
            destination_id=dest_map["goa"].id,
            owner_id=owner.id,
            name="Palolem Green Canopy Homestay",
            property_type="Homestay",
            description="Solar-heated coastal cottages 400m from Palolem shore with organic Konkan breakfast.",
            address="Palolem Backroad, Canacona, Goa",
            price_per_night_inr=2600,
            rating=4.7,
            amenities=["Wi-Fi", "Breakfast", "Solar Water", "Bicycle Rental", "AC"],
            eco_certified=True,
            sustainability_score=91,
            sustainability_details="Uses rooftop solar hot water, rainwater harvesting, and refillable glass water bottles (demo listing).",
            available_rooms=6,
            contact_email="palolem.canopy@travelsathi.demo",
            contact_phone="+91-9820000101",
            latitude=15.0100,
            longitude=74.0230,
            image_url="https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80",
            is_demo=True,
        ),
        Hotel(
            destination_id=dest_map["goa"].id,
            owner_id=owner.id,
            name="Casa Fontainhas Heritage Inn",
            property_type="Guest House",
            description="Restored 1920s Indo-Portuguese boutique guest house in Panjim's Latin Quarter.",
            address="Rua 31 de Janeiro, Panjim, Goa",
            price_per_night_inr=3800,
            rating=4.6,
            amenities=["Wi-Fi", "Heritage Courtyard", "Cafe", "AC", "Airport Shuttle"],
            eco_certified=False,
            sustainability_score=78,
            sustainability_details="Adaptive reuse of heritage structure within walking distance of public bus hub.",
            available_rooms=4,
            contact_email="casa.fontainhas@travelsathi.demo",
            contact_phone="+91-9820000102",
            latitude=15.4980,
            longitude=73.8300,
            image_url="https://images.unsplash.com/photo-1582719478250-c89cae4dc85b?auto=format&fit=crop&w=900&q=80",
            is_demo=True,
        ),
        Hotel(
            destination_id=dest_map["lonavala"].id,
            owner_id=owner.id,
            name="Sahyadri Mist Eco Retreat",
            property_type="Hotel",
            description="Hilltop valley-view retreat near Bhushi Dam with zero single-use plastics.",
            address="Tiger Point Road, Lonavala, Maharashtra",
            price_per_night_inr=2900,
            rating=4.5,
            amenities=["Valley View", "Wi-Fi", "Breakfast", "Parking", "Guided Trek"],
            eco_certified=True,
            sustainability_score=88,
            sustainability_details="Zero single-use plastic policy and local farm produce sourcing.",
            available_rooms=8,
            contact_email="sahyadri.mist@travelsathi.demo",
            latitude=18.7200,
            longitude=73.3900,
            image_url="https://images.unsplash.com/photo-1542314831-068cd1dbfeeb?auto=format&fit=crop&w=900&q=80",
            is_demo=True,
        ),
        Hotel(
            destination_id=dest_map["mahabaleshwar"].id,
            owner_id=owner.id,
            name="Strawberry Woods Valley Stay",
            property_type="Homestay",
            description="Family-run eco cottages nestled beside organic berry orchards.",
            address="Panchgani-Mahabaleshwar Rd, Mahabaleshwar",
            price_per_night_inr=3100,
            rating=4.8,
            amenities=["Orchard Walk", "Bonfire", "Wi-Fi", "Home-cooked Meals", "Parking"],
            eco_certified=True,
            sustainability_score=90,
            sustainability_details="Composting kitchen waste and employing 100% local village staff.",
            available_rooms=5,
            contact_email="strawberry.woods@travelsathi.demo",
            latitude=17.9260,
            longitude=73.7100,
            image_url="https://images.unsplash.com/photo-1571896349842-33c89424de2d?auto=format&fit=crop&w=900&q=80",
            is_demo=True,
        ),
        Hotel(
            destination_id=dest_map["munnar"].id,
            owner_id=owner.id,
            name="Cardamom Canopy Eco Lodge",
            property_type="Hotel",
            description="Timber-built forest lodge overlooking misty Munnar tea slopes.",
            address="Chithirapuram, Munnar, Kerala",
            price_per_night_inr=3500,
            rating=4.9,
            amenities=["Tea Trail", "Wi-Fi", "Solar Power", "Ayurveda", "Breakfast"],
            eco_certified=True,
            sustainability_score=94,
            sustainability_details="100% solar microgrid backup and native shade-tree conservation.",
            available_rooms=7,
            contact_email="cardamom.lodge@travelsathi.demo",
            latitude=10.0550,
            longitude=77.0430,
            image_url="https://images.unsplash.com/photo-1520250497591-112f2f40a3f4?auto=format&fit=crop&w=900&q=80",
            is_demo=True,
        ),
    ]
    db.add_all(hotels)
    db.flush()

    # 6. Local Businesses & Services
    b1 = Business(
        owner_id=owner.id,
        destination_id=dest_map["goa"].id,
        name="Konkan Trails & Kayaks",
        category="Adventure activity providers",
        description="Certified mangrove kayaking, sunset paddleboarding, and heritage spice cycling in Goa.",
        location_name="Chapora & Sal Backwaters, Goa",
        contact_email="konkan.trails@travelsathi.demo",
        contact_phone="+91-9820000201",
        photos=["https://images.unsplash.com/photo-1544551763-46a013bb70d5?auto=format&fit=crop&w=900&q=80"],
        rating=4.8,
        eco_friendly=True,
        latitude=15.6050,
        longitude=73.7380,
        status=VerificationStatus.APPROVED,
        is_demo=True,
    )
    b2 = Business(
        owner_id=owner.id,
        destination_id=dest_map["goa"].id,
        name="Verem Spice Kitchen",
        category="Restaurants",
        description="Authentic Goan Saraswat & coastal thali kitchen sourcing catch from local artisanal fishers.",
        location_name="Reis Magos, Goa",
        contact_email="verem.spice@travelsathi.demo",
        contact_phone="+91-9820000202",
        photos=["https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=900&q=80"],
        rating=4.7,
        eco_friendly=True,
        latitude=15.4950,
        longitude=73.8090,
        status=VerificationStatus.APPROVED,
        is_demo=True,
    )
    b3 = Business(
        owner_id=owner.id,
        destination_id=dest_map["lonavala"].id,
        name="Sahyadri Heritage Walkers",
        category="Tour guides",
        description="Local naturalist & fort historians leading safe small-group treks around Lonavala and Rajmachi.",
        location_name="Lonavala Station Plaza, Maharashtra",
        contact_email="sahyadri.walkers@travelsathi.demo",
        contact_phone="+91-9820000203",
        photos=["https://images.unsplash.com/photo-1551632811-561732d1e306?auto=format&fit=crop&w=900&q=80"],
        rating=4.6,
        eco_friendly=True,
        latitude=18.7500,
        longitude=73.4090,
        status=VerificationStatus.PENDING,
        is_demo=True,
    )
    db.add_all([b1, b2, b3])
    db.flush()

    s1 = BusinessService(
        business_id=b1.id,
        title="Sunrise Mangrove Kayaking Tour",
        description="2-hour guided silent kayak exploration through Goa mangrove creeks with lifejackets.",
        price_inr=1200,
        duration_label="2 hours",
        max_capacity=8,
    )
    s2 = BusinessService(
        business_id=b2.id,
        title="Traditional Goan Coastal Tasting Menu",
        description="5-course seasonal Goan thali and kokum mocktail pairing.",
        price_inr=750,
        duration_label="90 mins",
        max_capacity=16,
    )
    s3 = BusinessService(
        business_id=b3.id,
        title="Lohagad Fort Heritage Sunrise Walk",
        description="Guided 4 km historical fort ascent with snacks.",
        price_inr=650,
        duration_label="3.5 hours",
        max_capacity=12,
    )
    db.add_all([s1, s2, s3])
    db.flush()

    # 7. Sample Completed Booking + Review + Saved Place + Group + Emergency Contact
    booking = Booking(
        user_id=tourist.id,
        hotel_id=hotels[0].id,
        check_in_date=date.today() + timedelta(days=14),
        check_out_date=date.today() + timedelta(days=17),
        guests=2,
        estimated_amount_inr=7800,
        notes="Demo enquiry for garden-facing eco cottage.",
        status=BookingStatus.CONFIRMED,
        owner_response_note="Sample confirmed demo enquiry.",
    )
    db.add(booking)
    db.flush()

    db.add_all(
        [
            Review(
                user_id=tourist.id,
                hotel_id=hotels[0].id,
                booking_id=booking.id,
                rating=5,
                comment="Spotless eco cottages, warm hosts, and delicious local breakfast (sample review).",
            ),
            Review(
                user_id=friend.id,
                business_id=b1.id,
                rating=5,
                comment="Peaceful early-morning mangrove kayaking with knowledgeable guides (sample review).",
            ),
            SavedPlace(
                user_id=tourist.id,
                place_type="destination",
                place_id=dest_map["goa"].id,
                place_name="Goa",
                notes="Winter beach + spice farm trip",
            ),
            EmergencyContact(
                user_id=tourist.id,
                name="Sneha Deshmukh",
                relation="Family",
                phone="+91-9820000999",
                email="sneha.demo@travelsathi.demo",
            ),
            Notification(
                user_id=tourist.id,
                title="Welcome to TravelSathi",
                message="Try generating your first AI-powered itinerary or explore hidden gems near Pune.",
                category="info",
                action_url="/planner",
            ),
        ]
    )

    # 8. Sample Group Trip
    group = Group(
        name="Pune to Goa Winter Squad (Demo)",
        destination_id=dest_map["goa"].id,
        destination_name="Goa",
        start_date=date.today() + timedelta(days=20),
        end_date=date.today() + timedelta(days=23),
        invite_code="GOASQUAD",
        created_by=tourist.id,
        common_preferences_json={"top_interests": ["Beaches", "Food and culture", "Adventure"], "avg_budget_inr": 15000},
    )
    db.add(group)
    db.flush()
    db.add_all(
        [
            GroupMember(group_id=group.id, user_id=tourist.id, role="ADMIN", budget_inr=15000, interests=["Beaches", "Adventure", "Food and culture"]),
            GroupMember(group_id=group.id, user_id=friend.id, role="MEMBER", budget_inr=14000, interests=["Beaches", "Historical places", "Food and culture"]),
            Expense(group_id=group.id, user_id=tourist.id, category="Transportation", title="Train Tickets (Pune -> Madgaon)", amount_inr=2400, paid_by_user_id=tourist.id, split_among_user_ids=[tourist.id, friend.id]),
            Expense(group_id=group.id, user_id=friend.id, category="Food", title="Seafood Lunch at Verem", amount_inr=1600, paid_by_user_id=friend.id, split_among_user_ids=[tourist.id, friend.id]),
        ]
    )

    # 9. RAG Knowledge Documents
    kb_docs = [
        ("Goa Travel Essentials & Best Season", "destination_guide", "goa", "Verified Guide: The peak comfortable season for Goa is November to February (21°C–32°C). June to September brings heavy Konkan monsoon rains ideal for Dudhsagar waterfalls and spice farms, though sea swimming is restricted due to strong currents."),
        ("Pune to Goa Budget Transport Options", "transport", "goa", "Verified Guide: Overnight trains from Pune Junction to Madgaon or Thivim (e.g., Goa Express, Poorna Express) cost roughly ₹450–₹1,400 depending on Sleeper/3AC class, while KSRTC/MSRTC sleeper buses run 10–11 hours."),
        ("Lonavala & Mahabaleshwar Weekend Safety", "safety", "lonavala", "Verified Safety Advisory: During peak monsoon (July–August), check district weather advisories before visiting Bhushi Dam or waterfalls due to slippery basalt rocks and sudden flash runoff. Carry grippy trekking shoes and rain shells."),
        ("Trekking Packing Checklist (Western Ghats & Himalayas)", "guidelines", None, "Verified Checklist: Pack 2L reusable water bottle, breathable quick-dry layers, rain poncho, basic blister & antiseptic kit, power bank, offline maps, ID proof, and carry out all non-biodegradable wrappers."),
        ("Sustainable Travel Practices in India", "sustainability", None, "Verified Guideline: Prefer Indian Railways or state electric buses over single-occupant cabs, carry refillable steel bottles, choose locally owned homestays, respect wildlife buffer zones, and ask permission before photographing locals."),
        ("Indian Emergency Helpline Numbers", "safety", None, "Verified Public Helplines (India): National Emergency Single Number: 112 | Police: 100 | Ambulance: 108 / 102 | Fire: 101 | Tourist Helpline (Ministry of Tourism): 1800-11-1363 (or 1363) | Women Helpline: 1091."),
    ]
    for title, cat, slug, content in kb_docs:
        db.add(
            KnowledgeDocument(
                destination_id=dest_map[slug].id if slug and slug in dest_map else None,
                title=title,
                category=cat,
                content=content,
                source_label="TravelSathi Verified Knowledge Base",
                tags=[cat, slug] if slug else [cat],
            )
        )

    db.add(
        AuditLog(
            actor_id=admin.id,
            action="SEED_DATABASE",
            resource_type="system",
            details={"message": "Initial demo tourism ecosystem seeded."},
        )
    )
    db.commit()


if __name__ == "__main__":
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as session:
        seed_database(session)
    print("TravelSathi demo database seeded successfully.")
