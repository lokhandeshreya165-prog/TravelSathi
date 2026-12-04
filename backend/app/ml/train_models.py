from app.core.config import ROOT_DIR
from app.ml.budget_predictor import BudgetPredictor
from app.ml.recommender import DestinationRecommender


def train_and_evaluate() -> None:
    recommender = DestinationRecommender()
    recommender.fit()
    recommender.save()

    sample_recs = recommender.recommend(
        interests=["Nature", "Adventure"],
        budget_inr=8000,
        duration_days=2,
        origin_city="Pune",
        season="Winter",
        travellers=2,
        top_k=4,
    )

    budget_model = BudgetPredictor()
    metrics = budget_model.fit()
    budget_model.save()

    eval_doc = f"""# TravelSathi ML Evaluation Report

## 1. Content-Based Destination Recommender
- **Algorithm**: TF-IDF (`ngram_range=(1, 2)`, English stop-words) + MinMaxScaler numerical features (`avg_daily_cost_inr`, `popularity_score`, `sustainability_score`) + Cosine Similarity + Haversine distance suitability + seasonal & budget fit adjustments.
- **Dataset**: `data/destinations/destinations_dataset.csv` (20 Indian tourism destinations).
- **Sample Benchmark Query**: Origin=`Pune`, Budget=`₹8,000`, Duration=`2 Days`, Travellers=`2`, Interests=`Nature, Adventure`, Season=`Winter`.
- **Top 4 Recommendations**:
"""
    for i, rec in enumerate(sample_recs, 1):
        eval_doc += f"  {i}. **{rec['name']}** — Match `{rec['match_score']}`, Cosine `{rec['cosine_similarity']}`, Distance `{rec['distance_km']} km` ({rec['explanation']})\n"

    eval_doc += f"""
## 2. Smart Budget Estimator (Random Forest Regressor)
- **Algorithm**: `RandomForestRegressor(n_estimators=180, max_depth=10, random_state=42)` with `OneHotEncoder` + `StandardScaler` preprocessing pipeline.
- **Dataset**: `data/travel_expenses/travel_expenses_dataset.csv` (50 sample multi-factor trip records).
- **Holdout Evaluation (80/20 split)**:
  - `R² Score`: `{metrics.get('r2_score')}`
  - `MAE (INR)`: `₹{metrics.get('mae_inr')}`
  - `Train / Test Split`: `{metrics.get('train_samples')} / {metrics.get('test_samples')}`
- **Important Note**: Predictions are clearly marked in the API and UI as *illustrative estimates* trained on curated sample data until production booking telemetry is collected.
"""

    docs_dir = ROOT_DIR / "docs"
    docs_dir.mkdir(parents=True, exist_ok=True)
    (docs_dir / "ML_EVALUATION.md").write_text(eval_doc, encoding="utf-8")
    print("ML models trained and evaluated successfully.")
    print(f"Budget model metrics: {metrics}")
    print("Top Pune 2-day Nature/Adventure recs:", [r["name"] for r in sample_recs])


if __name__ == "__main__":
    train_and_evaluate()
