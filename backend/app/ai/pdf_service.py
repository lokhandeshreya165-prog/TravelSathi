from io import BytesIO

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.models.trip import Itinerary, Trip


def build_itinerary_pdf(trip: Trip, itinerary: Itinerary) -> bytes:
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, pagesize=A4, title=f"TravelSathi - {trip.title}")
    styles = getSampleStyleSheet()
    accent = ParagraphStyle("Accent", parent=styles["Heading2"], textColor=colors.HexColor("#FF6B6B"))
    navy = ParagraphStyle("NavyH1", parent=styles["Title"], textColor=colors.HexColor("#263238"))
    story = []

    story.append(Paragraph(f"<b>TravelSathi — {trip.destination_name} Travel Plan</b>", navy))
    story.append(
        Paragraph(
            f"<b>Route:</b> {trip.starting_location} to {trip.destination_name} &nbsp;|&nbsp; "
            f"<b>Dates:</b> {trip.start_date} to {trip.end_date} &nbsp;|&nbsp; "
            f"<b>Travellers:</b> {trip.travellers} &nbsp;|&nbsp; "
            f"<b>Target Budget:</b> INR {int(trip.total_budget_inr):,}",
            styles["Normal"],
        )
    )
    story.append(Spacer(1, 8))
    story.append(Paragraph(f"<b>Overview:</b> {itinerary.summary}", styles["Normal"]))
    story.append(Paragraph(f"<b>Route Sequence:</b> {itinerary.route_overview}", styles["Normal"]))
    story.append(
        Paragraph(
            f"<b>Estimated Total Cost:</b> INR {int(itinerary.estimated_total_cost_inr):,} "
            f"<i>({itinerary.is_estimate_disclaimer})</i>",
            styles["Normal"],
        )
    )
    story.append(Spacer(1, 12))

    # Budget table
    if itinerary.cost_breakdown_json:
        story.append(Paragraph("<b>Estimated Expense Breakdown</b>", accent))
        rows = [["Category", "Estimated Cost (INR)"]] + [
            [str(k), f"INR {int(v):,}"] for k, v in itinerary.cost_breakdown_json.items()
        ]
        tbl = Table(rows, colWidths=[260, 180])
        tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#263238")),
                    ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                    ("GRID", (0, 0), (-1, -1), 0.5, colors.grey),
                    ("PADDING", (0, 0), (-1, -1), 6),
                ]
            )
        )
        story.append(tbl)
        story.append(Spacer(1, 12))

    # Day-wise schedule
    plan = itinerary.detailed_plan_json or {}
    day_meta_map = {d.get("day_number"): d for d in plan.get("days", [])}
    current_day = None
    for act in itinerary.activities:
        if act.day_number != current_day:
            current_day = act.day_number
            d_meta = day_meta_map.get(current_day, {})
            d_title = d_meta.get("day_title", f"Day {current_day}")
            story.append(Paragraph(f"<b>Day {current_day} — {d_title}</b>", accent))
            if d_meta.get("overview"):
                story.append(Paragraph(d_meta["overview"], styles["Normal"]))
                story.append(Spacer(1, 4))

        det = act.details_json or {}
        time_str = act.time_label or act.time_slot.upper()
        story.append(
            Paragraph(
                f"<b>{time_str} — {act.title}</b> ({act.location_name})<br/>"
                f"{act.description}<br/>"
                f"<b>Why visit:</b> {det.get('why_visit', 'Regional highlight')} | "
                f"<b>Duration:</b> {det.get('recommended_duration', '1.5 hours')}<br/>"
                f"<b>Est. Cost:</b> INR {int(act.estimated_cost_inr):,} | "
                f"<b>Travel:</b> ~{act.travel_time_mins} mins ({act.distance_km} km) | "
                f"<b>Hours:</b> {act.opening_hours_note or 'Verify locally'}",
                styles["Normal"],
            )
        )
        story.append(Spacer(1, 8))

    # Restaurants
    restaurants = plan.get("restaurants", [])
    if restaurants:
        story.append(Paragraph("<b>Recommended Nearby Restaurants (Sample / Verify Locally)</b>", accent))
        for r in restaurants[:8]:
            story.append(
                Paragraph(
                    f"<b>{r.get('name')}</b> — {r.get('cuisine')} | {r.get('price_range')} | "
                    f"Dishes: {', '.join(r.get('popular_dishes', []))}",
                    styles["Normal"],
                )
            )
        story.append(Spacer(1, 10))

    # Travel Tips & Emergency
    tips = plan.get("travel_tips", [])
    if tips:
        story.append(Paragraph("<b>Important Travel Tips</b>", accent))
        for t in tips:
            story.append(Paragraph(f"• {t}", styles["Normal"]))
        story.append(Spacer(1, 8))

    story.append(Paragraph("<b>Verified Indian Emergency Helplines</b>", accent))
    story.append(
        Paragraph(
            "National Emergency: 112 | Police: 100 | Ambulance: 108 | "
            "Ministry of Tourism Helpline: 1800-11-1363",
            styles["Normal"],
        )
    )

    doc.build(story)
    return buffer.getvalue()
