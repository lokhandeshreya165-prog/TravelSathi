from typing import Any, Dict, List, Optional

import joblib
import numpy as np
import pandas as pd
from scipy.sparse import hstack
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.preprocessing import MinMaxScaler

from app.ml.preprocessing import ARTIFACTS_DIR, load_destinations_df, resolve_city_coords
from app.utils.geo import haversine_km

RECOMMENDER_ARTIFACT = ARTIFACTS_DIR / "destination_recommender.joblib"


class DestinationRecommender:
    """Content-based destination recommender combining TF-IDF and scaled numerical features."""

    def __init__(self) -> None:
        self.vectorizer = TfidfVectorizer(stop_words="english", ngram_range=(1, 2))
        self.scaler = MinMaxScaler()
        self.df: Optional[pd.DataFrame] = None
        self.feature_matrix = None

    def fit(self, df: Optional[pd.DataFrame] = None) -> "DestinationRecommender":
        self.df = df if df is not None else load_destinations_df()
        tfidf_matrix = self.vectorizer.fit_transform(self.df["combined_text"])
        num_features = self.scaler.fit_transform(
            self.df[["avg_daily_cost_inr", "popularity_score", "sustainability_score"]]
        )
        # Weight TF-IDF content stronger than pure numeric features
        self.feature_matrix = hstack([tfidf_matrix * 1.4, num_features * 0.6]).tocsr()
        return self

    def save(self, path=RECOMMENDER_ARTIFACT) -> None:
        joblib.dump(
            {
                "vectorizer": self.vectorizer,
                "scaler": self.scaler,
                "df": self.df,
                "feature_matrix": self.feature_matrix,
            },
            path,
        )

    @classmethod
    def load(cls, path=RECOMMENDER_ARTIFACT) -> "DestinationRecommender":
        instance = cls()
        if path.exists():
            data = joblib.load(path)
            instance.vectorizer = data["vectorizer"]
            instance.scaler = data["scaler"]
            instance.df = data["df"]
            instance.feature_matrix = data["feature_matrix"]
        else:
            instance.fit()
            instance.save(path)
        return instance

    def recommend(
        self,
        interests: List[str],
        budget_inr: float,
        duration_days: int,
        origin_city: Optional[str] = None,
        season: Optional[str] = None,
        travellers: int = 1,
        top_k: int = 5,
    ) -> List[Dict[str, Any]]:
        if self.df is None or self.feature_matrix is None:
            self.fit()

        daily_budget_per_person = max(1000.0, budget_inr / max(1, duration_days * max(1, travellers)))
        query_text = " ".join(interests) + (f" {season}" if season else "")
        if not query_text.strip():
            query_text = "Nature Adventure Food and culture"

        query_tfidf = self.vectorizer.transform([query_text])
        query_num_df = pd.DataFrame(
            [[daily_budget_per_person, 0.9, 85.0]],
            columns=["avg_daily_cost_inr", "popularity_score", "sustainability_score"],
        )
        query_num = self.scaler.transform(query_num_df)
        query_vec = hstack([query_tfidf * 1.4, query_num * 0.6]).tocsr()

        cos_scores = cosine_similarity(query_vec, self.feature_matrix).flatten()
        origin_coords = resolve_city_coords(origin_city)

        results = []
        for idx, row in self.df.iterrows():
            base_sim = float(cos_scores[idx])
            dist_km = None
            distance_bonus = 0.0
            if origin_coords is not None:
                dist_km = haversine_km(
                    origin_coords[0], origin_coords[1], float(row["latitude"]), float(row["longitude"])
                )
                # For short weekend trips (<=3 days), nearby destinations receive a practical proximity boost
                if dist_km is not None:
                    if duration_days <= 3:
                        distance_bonus = max(0.0, 0.25 * (1.0 - min(dist_km, 800.0) / 800.0))
                    else:
                        distance_bonus = max(0.0, 0.08 * (1.0 - min(dist_km, 2000.0) / 2000.0))

            # Budget fit check
            est_trip_cost = float(row["avg_daily_cost_inr"]) * duration_days * max(1, travellers) * 0.82
            budget_ratio = budget_inr / max(1.0, est_trip_cost)
            budget_fit_bonus = 0.12 if budget_ratio >= 0.95 else -0.10 * min(1.0, (1.0 - budget_ratio))

            # Seasonal match bonus
            seasons_list = [s.strip().lower() for s in str(row["best_seasons"]).split(",")]
            season_bonus = 0.10 if (season and season.strip().lower() in seasons_list) else 0.0

            final_score = round(min(0.99, max(0.05, base_sim + distance_bonus + budget_fit_bonus + season_bonus)), 4)

            dest_interests = [i.strip() for i in str(row["interests"]).split(",")]
            matched_interests = [i for i in interests if any(i.lower() in d.lower() or d.lower() in i.lower() for d in dest_interests)]

            reasons = []
            if matched_interests:
                reasons.append(f"Matches your interests in {', '.join(matched_interests)}")
            if dist_km is not None and dist_km <= 350 and duration_days <= 3:
                reasons.append(f"Ideal {duration_days}-day trip distance (~{int(dist_km)} km from {origin_city})")
            elif dist_km is not None:
                reasons.append(f"~{int(dist_km)} km from {origin_city}")
            if budget_ratio >= 0.95:
                reasons.append(f"Fits well within your ₹{int(budget_inr):,} budget")
            else:
                reasons.append(f"Estimated cost (~₹{int(est_trip_cost):,}) slightly above target budget")
            if season_bonus > 0:
                reasons.append(f"Suitable for {season} season")

            results.append(
                {
                    "slug": row["slug"],
                    "name": row["name"],
                    "state": row["state"],
                    "category": row["category"],
                    "match_score": final_score,
                    "cosine_similarity": round(base_sim, 4),
                    "distance_km": dist_km,
                    "estimated_cost_inr": round(est_trip_cost, 0),
                    "sustainability_score": int(row["sustainability_score"]),
                    "best_seasons": [s.strip() for s in str(row["best_seasons"]).split(",")],
                    "matched_interests": matched_interests,
                    "explanation": " • ".join(reasons),
                }
            )

        results.sort(key=lambda x: x["match_score"], reverse=True)
        return results[:top_k]
