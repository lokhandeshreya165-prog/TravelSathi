from pathlib import Path
from typing import Dict, Optional, Tuple

import pandas as pd

from app.core.config import ROOT_DIR

DESTINATIONS_CSV = ROOT_DIR / "data" / "destinations" / "destinations_dataset.csv"
EXPENSES_CSV = ROOT_DIR / "data" / "travel_expenses" / "travel_expenses_dataset.csv"
ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

# Reference coordinates for common Indian origin cities used in distance scoring
CITY_COORDINATES: Dict[str, Tuple[float, float]] = {
    "pune": (18.5204, 73.8567),
    "mumbai": (19.0760, 72.8777),
    "bengaluru": (12.9716, 77.5946),
    "bangalore": (12.9716, 77.5946),
    "delhi": (28.6139, 77.2090),
    "new delhi": (28.6139, 77.2090),
    "hyderabad": (17.3850, 78.4867),
    "chennai": (13.0827, 80.2707),
    "kolkata": (22.5726, 88.3639),
    "ahmedabad": (23.0225, 72.5714),
    "goa": (15.2993, 74.1240),
    "jaipur": (26.9124, 75.7873),
    "nagpur": (21.1458, 79.0882),
    "kochi": (9.9312, 76.2673),
}


def resolve_city_coords(city_name: Optional[str]) -> Optional[Tuple[float, float]]:
    if not city_name:
        return None
    cleaned = city_name.strip().lower()
    if cleaned in CITY_COORDINATES:
        return CITY_COORDINATES[cleaned]
    for key, coords in CITY_COORDINATES.items():
        if key in cleaned or cleaned in key:
            return coords
    return None


def load_destinations_df() -> pd.DataFrame:
    df = pd.read_csv(DESTINATIONS_CSV)
    df["combined_text"] = (
        df["category"].fillna("")
        + " "
        + df["interests"].fillna("").str.replace(",", " ", regex=False)
        + " "
        + df["best_seasons"].fillna("").str.replace(",", " ", regex=False)
        + " "
        + df["description"].fillna("")
    )
    return df


def load_expenses_df() -> pd.DataFrame:
    return pd.read_csv(EXPENSES_CSV)
