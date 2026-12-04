from fastapi import APIRouter

from app.ml.recommender import DestinationRecommender
from app.schemas.planner import RecommendationRequest

router = APIRouter(prefix="/recommendations", tags=["ML Recommendations"])


@router.post("/destinations")
def recommend_destinations(payload: RecommendationRequest):
    model = DestinationRecommender.load()
    recommendations = model.recommend(
        interests=payload.interests,
        budget_inr=payload.budget_inr,
        duration_days=payload.duration_days,
        origin_city=payload.origin_city,
        season=payload.season,
        travellers=payload.travellers,
        top_k=payload.top_k,
    )
    return {
        "model": "Content-Based Filtering (TF-IDF + MinMaxScaler + Cosine Similarity)",
        "query": payload.model_dump(),
        "recommendations": recommendations,
    }
