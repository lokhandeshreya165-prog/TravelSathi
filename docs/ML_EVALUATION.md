# TravelSathi ML Evaluation Report

## 1. Content-Based Destination Recommender
- **Algorithm**: TF-IDF (`ngram_range=(1, 2)`, English stop-words) + MinMaxScaler numerical features (`avg_daily_cost_inr`, `popularity_score`, `sustainability_score`) + Cosine Similarity + Haversine distance suitability + seasonal & budget fit adjustments.
- **Dataset**: `data/destinations/destinations_dataset.csv` (20 Indian tourism destinations).
- **Sample Benchmark Query**: Origin=`Pune`, Budget=`₹8,000`, Duration=`2 Days`, Travellers=`2`, Interests=`Nature, Adventure`, Season=`Winter`.
- **Top 4 Recommendations**:
  1. **Mahabaleshwar** — Match `0.5455`, Cosine `0.241`, Distance `69.57 km` (Matches your interests in Nature, Adventure • Ideal 2-day trip distance (~69 km from Pune) • Estimated cost (~₹10,496) slightly above target budget • Suitable for Winter season)
  2. **Matheran** — Match `0.5387`, Cosine `0.2201`, Distance `80.69 km` (Matches your interests in Nature, Adventure • Ideal 2-day trip distance (~80 km from Pune) • Estimated cost (~₹8,528) slightly above target budget • Suitable for Winter season)
  3. **Lonavala** — Match `0.533`, Cosine `0.2128`, Distance `54.14 km` (Matches your interests in Nature, Adventure • Ideal 2-day trip distance (~54 km from Pune) • Estimated cost (~₹9,184) slightly above target budget • Suitable for Winter season)
  4. **Panchgani** — Match `0.5325`, Cosine `0.2129`, Distance `66.48 km` (Matches your interests in Nature, Adventure • Ideal 2-day trip distance (~66 km from Pune) • Estimated cost (~₹8,856) slightly above target budget • Suitable for Winter season)

## 2. Smart Budget Estimator (Random Forest Regressor)
- **Algorithm**: `RandomForestRegressor(n_estimators=180, max_depth=10, random_state=42)` with `OneHotEncoder` + `StandardScaler` preprocessing pipeline.
- **Dataset**: `data/travel_expenses/travel_expenses_dataset.csv` (50 sample multi-factor trip records).
- **Holdout Evaluation (80/20 split)**:
  - `R² Score`: `0.9323`
  - `MAE (INR)`: `₹4423.42`
  - `Train / Test Split`: `40 / 10`
- **Important Note**: Predictions are clearly marked in the API and UI as *illustrative estimates* trained on curated sample data until production booking telemetry is collected.
