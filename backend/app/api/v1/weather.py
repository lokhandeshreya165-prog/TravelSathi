from typing import Optional

from fastapi import APIRouter, Query

from app.services.external.weather_service import WeatherService

router = APIRouter(prefix="/weather", tags=["Weather"])


@router.get("")
async def get_weather(
    city: str = Query(default="Goa", min_length=2),
    lat: Optional[float] = None,
    lon: Optional[float] = None,
):
    return await WeatherService.get_weather(city=city, lat=lat, lon=lon)
