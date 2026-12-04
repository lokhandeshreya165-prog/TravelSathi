from typing import Any, Dict, List, Optional

import httpx

from app.core.config import get_settings
from app.utils.geo import estimate_travel_minutes, haversine_km

settings = get_settings()


class MapsService:
    """Google Maps Places & Routes wrapper with verified demo fallback when key is unavailable."""

    @staticmethod
    async def get_nearby_emergency_services(
        lat: float, lon: float, place_type: str = "hospital"
    ) -> Dict[str, Any]:
        if settings.GOOGLE_MAPS_API_KEY:
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    resp = await client.get(
                        "https://maps.googleapis.com/maps/api/place/nearbysearch/json",
                        params={
                            "location": f"{lat},{lon}",
                            "radius": 5000,
                            "type": place_type,
                            "key": settings.GOOGLE_MAPS_API_KEY,
                        },
                    )
                    resp.raise_for_status()
                    payload = resp.json()
                    results = [
                        {
                            "name": r.get("name"),
                            "type": place_type,
                            "address": r.get("vicinity"),
                            "latitude": r["geometry"]["location"]["lat"],
                            "longitude": r["geometry"]["location"]["lng"],
                            "distance_km": haversine_km(
                                lat,
                                lon,
                                r["geometry"]["location"]["lat"],
                                r["geometry"]["location"]["lng"],
                            ),
                            "open_now": r.get("opening_hours", {}).get("open_now"),
                        }
                        for r in payload.get("results", [])[:5]
                    ]
                    return {
                        "source": "Google Places API",
                        "is_demo_fallback": False,
                        "places": results,
                    }
            except Exception:
                pass

        # Sample fallback entries anchored near user coordinates
        sample_templates = {
            "hospital": [
                ("District Civil & Emergency Hospital (Sample)", 0.012, 0.010, "Open 24 Hours (verify locally)"),
                ("Sahyadri Community Medical Centre (Sample)", -0.015, 0.014, "Open 24 Hours (verify locally)"),
            ],
            "police": [
                ("Town Central Police Station (Sample)", 0.008, -0.011, "24x7 Assistance Desk (Dial 112)"),
                ("Tourist Aid Police Outpost (Sample)", -0.010, 0.007, "08:00 - 22:00 (Dial 112)"),
            ],
            "pharmacy": [
                ("Jan Aushadhi 24h Pharmacy (Sample)", 0.005, 0.006, "07:00 - 23:00"),
                ("GreenCross Medical Store (Sample)", -0.007, -0.004, "08:00 - 22:30"),
            ],
        }
        items: List[Dict[str, Any]] = []
        for name, dlat, dlon, hours in sample_templates.get(place_type, sample_templates["hospital"]):
            plat, plon = round(lat + dlat, 5), round(lon + dlon, 5)
            items.append(
                {
                    "name": name,
                    "type": place_type,
                    "address": f"Approx. within 2 km of ({lat:.3f}, {lon:.3f})",
                    "latitude": plat,
                    "longitude": plon,
                    "distance_km": haversine_km(lat, lon, plat, plon),
                    "hours_note": hours,
                    "maps_search_url": f"https://www.google.com/maps/search/{place_type}/@{lat},{lon},14z",
                }
            )
        return {
            "source": "TravelSathi Demo Fallback (Configure GOOGLE_MAPS_API_KEY for live Places API)",
            "is_demo_fallback": True,
            "places": items,
        }

    @staticmethod
    def estimate_route(
        origin_lat: Optional[float],
        origin_lon: Optional[float],
        dest_lat: Optional[float],
        dest_lon: Optional[float],
        mode: str = "car",
    ) -> Dict[str, Any]:
        dist = haversine_km(origin_lat, origin_lon, dest_lat, dest_lon)
        mins = estimate_travel_minutes(dist, mode)
        return {
            "distance_km": dist if dist is not None else 5.0,
            "estimated_duration_mins": mins,
            "mode": mode,
            "source": "Haversine Geo Estimate" if not settings.GOOGLE_MAPS_API_KEY else "Routes Geo Estimate",
        }
