import math
from typing import Optional


def haversine_km(lat1: Optional[float], lon1: Optional[float], lat2: Optional[float], lon2: Optional[float]) -> Optional[float]:
    """Calculate great-circle distance in kilometers between two lat/lon coordinates."""
    if None in (lat1, lon1, lat2, lon2):
        return None
    r = 6371.0
    phi1, phi2 = math.radians(lat1), math.radians(lat2)
    dphi = math.radians(lat2 - lat1)
    dlambda = math.radians(lon2 - lon1)
    a = math.sin(dphi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(dlambda / 2) ** 2
    return round(2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a)), 2)


def estimate_travel_minutes(distance_km: Optional[float], mode: str = "car") -> int:
    """Estimate realistic local travel time in minutes based on distance and transport mode."""
    if distance_km is None or distance_km <= 0:
        return 15
    speeds = {"walk": 4.5, "bus": 28.0, "train": 55.0, "car": 36.0, "auto": 25.0}
    speed_kmh = speeds.get(mode.lower(), 35.0)
    return max(5, int(round((distance_km / speed_kmh) * 60)))
