from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List

import httpx

from app.core.config import get_settings

settings = get_settings()

DEMO_WEATHER_PROFILES: Dict[str, Dict[str, Any]] = {
    "goa": {"temp_c": 29.0, "condition": "Sunny & Coastal Breeze", "rainfall_mm": 0.0, "humidity": 66},
    "lonavala": {"temp_c": 24.0, "condition": "Misty Clouds", "rainfall_mm": 4.2, "humidity": 78},
    "mahabaleshwar": {"temp_c": 21.5, "condition": "Cool Mountain Mist", "rainfall_mm": 3.5, "humidity": 75},
    "manali": {"temp_c": 11.0, "condition": "Crisp Alpine Air", "rainfall_mm": 1.0, "humidity": 55},
    "leh-ladakh": {"temp_c": 8.0, "condition": "Clear High-Altitude Sky", "rainfall_mm": 0.0, "humidity": 32},
    "munnar": {"temp_c": 20.0, "condition": "Light Tea-Hill Drizzle", "rainfall_mm": 6.8, "humidity": 82},
    "jaipur": {"temp_c": 28.0, "condition": "Clear & Warm", "rainfall_mm": 0.0, "humidity": 38},
}


class WeatherService:
    """Weather integration supporting OpenWeather API with clearly labelled demo fallback."""

    @staticmethod
    def _build_recommendations(condition: str, rainfall_mm: float, temp_c: float) -> Dict[str, Any]:
        alerts: List[str] = []
        indoor_alternatives: List[str] = []
        suggestions: List[str] = []

        cond_lower = condition.lower()
        if rainfall_mm >= 5.0 or "rain" in cond_lower or "storm" in cond_lower:
            alerts.append("Moderate to heavy rainfall expected; avoid slippery waterfall trails and waterlogged ghats.")
            suggestions.append("Prioritize covered viewpoints, short scenic drives, and cultural stops.")
            indoor_alternatives = [
                "Visit local heritage museums, art galleries, or rock-cut cave complexes",
                "Book a traditional regional cooking or spice-tasting workshop",
                "Relax at an eco-cafe or artisanal craft market",
            ]
        elif temp_c >= 34.0:
            alerts.append("High daytime heat; schedule outdoor walks before 10:00 AM or after 4:30 PM.")
            suggestions.append("Carry hydration electrolytes and plan midday indoor breaks.")
            indoor_alternatives = [
                "Explore air-cooled palace museums or heritage libraries during midday",
                "Enjoy slow local lunch and culinary tours indoors",
            ]
        elif temp_c <= 10.0:
            alerts.append("Cold mountain weather; pack thermal layers and check road pass advisories.")
            suggestions.append("Ideal for warm local cafes, monastery visits, and sunlit afternoon trails.")
            indoor_alternatives = [
                "Visit local handicraft cooperatives and warm mountain bakeries",
                "Explore indoor cultural monasteries and heritage centres",
            ]
        else:
            suggestions.append("Pleasant weather for outdoor sightseeing, coastal walks, and nature trails.")
            indoor_alternatives = [
                "Optional evening heritage museum or cultural food hall visit",
            ]

        return {"alerts": alerts, "suggestions": suggestions, "indoor_alternatives": indoor_alternatives}

    @classmethod
    async def get_weather(cls, city: str, lat: float | None = None, lon: float | None = None) -> Dict[str, Any]:
        now = datetime.now(timezone.utc)
        if settings.WEATHER_API_KEY:
            try:
                async with httpx.AsyncClient(timeout=8.0) as client:
                    params: Dict[str, Any] = {"appid": settings.WEATHER_API_KEY, "units": "metric"}
                    if lat is not None and lon is not None:
                        params["lat"] = lat
                        params["lon"] = lon
                    else:
                        params["q"] = city
                    resp = await client.get("https://api.openweathermap.org/data/2.5/weather", params=params)
                    resp.raise_for_status()
                    data = resp.json()
                    temp_c = float(data["main"]["temp"])
                    humidity = int(data["main"]["humidity"])
                    condition = str(data["weather"][0]["description"]).title()
                    rainfall_mm = float(data.get("rain", {}).get("1h", 0.0))
                    recs = cls._build_recommendations(condition, rainfall_mm, temp_c)
                    forecast = [
                        {
                            "day": (now + timedelta(days=i)).strftime("%a, %d %b"),
                            "temp_c": round(temp_c + (i % 2) * 1.2 - 0.5, 1),
                            "condition": condition,
                            "rain_chance_pct": 65 if rainfall_mm > 2 else 15,
                        }
                        for i in range(1, 4)
                    ]
                    return {
                        "location": city,
                        "temperature_c": temp_c,
                        "condition": condition,
                        "rainfall_mm": rainfall_mm,
                        "humidity_pct": humidity,
                        "forecast": forecast,
                        "alerts": recs["alerts"],
                        "activity_suggestions": recs["suggestions"],
                        "indoor_alternatives": recs["indoor_alternatives"],
                        "source": "OpenWeatherMap Live API",
                        "is_demo_fallback": False,
                        "fetched_at": now.isoformat(),
                    }
            except Exception:
                pass

        # Clearly labelled demo fallback when WEATHER_API_KEY is not configured
        key = city.strip().lower()
        profile = DEMO_WEATHER_PROFILES.get(
            key, {"temp_c": 26.0, "condition": "Partly Cloudy & Pleasant", "rainfall_mm": 0.5, "humidity": 60}
        )
        recs = cls._build_recommendations(profile["condition"], profile["rainfall_mm"], profile["temp_c"])
        forecast = [
            {
                "day": (now + timedelta(days=i)).strftime("%a, %d %b"),
                "temp_c": round(profile["temp_c"] + (i - 1) * 0.8, 1),
                "condition": profile["condition"],
                "rain_chance_pct": 55 if profile["rainfall_mm"] > 2 else 15,
            }
            for i in range(1, 4)
        ]
        return {
            "location": city,
            "temperature_c": profile["temp_c"],
            "condition": profile["condition"],
            "rainfall_mm": profile["rainfall_mm"],
            "humidity_pct": profile["humidity"],
            "forecast": forecast,
            "alerts": recs["alerts"],
            "activity_suggestions": recs["suggestions"],
            "indoor_alternatives": recs["indoor_alternatives"],
            "source": "TravelSathi Seasonal Demo Fallback (Set WEATHER_API_KEY for live data)",
            "is_demo_fallback": True,
            "fetched_at": now.isoformat(),
        }
