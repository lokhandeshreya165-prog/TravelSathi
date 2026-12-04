from typing import Any, Dict

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, r2_score
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler

from app.ml.preprocessing import ARTIFACTS_DIR, load_expenses_df

BUDGET_ARTIFACT = ARTIFACTS_DIR / "budget_predictor.joblib"

EXPENSE_CATEGORY_WEIGHTS = {
    "Transportation": 0.24,
    "Accommodation": 0.30,
    "Food": 0.18,
    "Tourist attractions": 0.08,
    "Adventure activities": 0.07,
    "Local transportation": 0.06,
    "Shopping": 0.04,
    "Miscellaneous expenses": 0.03,
}


class BudgetPredictor:
    """Random Forest Regressor for estimating multi-factor travel budgets."""

    def __init__(self) -> None:
        self.pipeline: Pipeline | None = None
        self.metrics: Dict[str, float] = {}

    def fit(self, df: pd.DataFrame | None = None) -> Dict[str, float]:
        data = df if df is not None else load_expenses_df()
        feature_cols = [
            "destination_slug",
            "travellers",
            "days",
            "season",
            "transport_type",
            "accommodation_category",
        ]
        X = data[feature_cols]
        y = data["total_cost_inr"]

        preprocessor = ColumnTransformer(
            transformers=[
                (
                    "cat",
                    OneHotEncoder(handle_unknown="ignore"),
                    ["destination_slug", "season", "transport_type", "accommodation_category"],
                ),
                ("num", StandardScaler(), ["travellers", "days"]),
            ]
        )

        self.pipeline = Pipeline(
            steps=[
                ("preprocessor", preprocessor),
                ("regressor", RandomForestRegressor(n_estimators=180, max_depth=10, random_state=42)),
            ]
        )

        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)
        self.pipeline.fit(X_train, y_train)
        preds = self.pipeline.predict(X_test)
        self.metrics = {
            "r2_score": round(float(r2_score(y_test, preds)), 4),
            "mae_inr": round(float(mean_absolute_error(y_test, preds)), 2),
            "train_samples": int(len(X_train)),
            "test_samples": int(len(X_test)),
        }
        # Refit on full sample dataset for serving
        self.pipeline.fit(X, y)
        return self.metrics

    def save(self, path=BUDGET_ARTIFACT) -> None:
        joblib.dump({"pipeline": self.pipeline, "metrics": self.metrics}, path)

    @classmethod
    def load(cls, path=BUDGET_ARTIFACT) -> "BudgetPredictor":
        instance = cls()
        if path.exists():
            data = joblib.load(path)
            instance.pipeline = data["pipeline"]
            instance.metrics = data.get("metrics", {})
        else:
            instance.fit()
            instance.save(path)
        return instance

    def predict(
        self,
        destination_slug: str,
        travellers: int,
        days: int,
        season: str,
        transport_type: str,
        accommodation_category: str,
    ) -> Dict[str, Any]:
        if self.pipeline is None:
            self.fit()

        input_df = pd.DataFrame(
            [
                {
                    "destination_slug": destination_slug.strip().lower(),
                    "travellers": max(1, travellers),
                    "days": max(1, days),
                    "season": season.strip().title(),
                    "transport_type": transport_type.strip().lower(),
                    "accommodation_category": accommodation_category.strip().lower(),
                }
            ]
        )
        raw_pred = float(self.pipeline.predict(input_df)[0])
        # Guard against small-sample extrapolation edge cases
        min_floor = max(1500.0, travellers * days * 900.0)
        predicted_total = round(max(min_floor, raw_pred), 2)

        # Adjust category split slightly by accommodation/transport choice
        weights = dict(EXPENSE_CATEGORY_WEIGHTS)
        if transport_type.lower() == "flight":
            weights["Transportation"] += 0.08
            weights["Accommodation"] -= 0.04
            weights["Food"] -= 0.04
        if accommodation_category.lower() == "luxury":
            weights["Accommodation"] += 0.08
            weights["Food"] -= 0.04
            weights["Local transportation"] -= 0.04

        breakdown = {cat: round(predicted_total * w, 2) for cat, w in weights.items()}
        per_person = round(predicted_total / max(1, travellers), 2)
        per_day = round(predicted_total / max(1, days), 2)

        return {
            "predicted_total_inr": predicted_total,
            "per_person_inr": per_person,
            "daily_inr": per_day,
            "category_breakdown": breakdown,
            "model_metrics": self.metrics,
            "disclaimer": (
                "Illustrative ML estimate generated by RandomForestRegressor trained on sample tourism expense data; "
                "actual market prices vary by booking date and availability."
            ),
        }
