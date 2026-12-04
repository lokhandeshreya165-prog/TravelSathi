# TravelSathi – AI-Powered Smart Tourism Ecosystem

TravelSathi is a full-stack, production-oriented smart tourism platform connecting tourists, local businesses, and destination ecosystems with Generative AI trip planning, Scikit-learn machine learning recommendations, Retrieval-Augmented Generation (RAG) travel assistance, collaborative group planning, smart budgeting, weather intelligence, sustainable tourism indicators, and travel safety tools.

---

## Core Features

1. **AI-Powered Smart Trip Planner**: Structured JSON day-wise itineraries (morning, afternoon, evening) using Google Gemini (`google-genai`) or an OpenAI-compatible provider (with deterministic offline fallback when keys are unconfigured), travel time & distance estimates, interactive activity editing, regeneration, PDF export, and shareable links.
2. **ML Destination Recommendation Engine**: Content-based filtering using TF-IDF + normalized numerical features + Cosine Similarity to rank destinations with transparent explanation breakdowns.
3. **Smart Budget Estimator (ML + Expense Tracker)**: Random Forest Regressor cost prediction across 8 travel categories, per-person/daily breakdowns, actual vs. estimated expense tracking, and budget alert notifications.
4. **RAG AI Travel Assistant**: Context-aware conversational assistant backed by a curated tourism knowledge base distinguishing verified facts from estimates, supporting multi-language prompts and chat history persistence.
5. **Hotel & Accommodation Discovery**: Search, filter, compare up to 4 stays, view sustainability explanations, save favourites, and submit booking enquiries.
6. **Discover Hidden Gems**: Community-submitted lesser-known destinations with admin verification workflow and location distance calculation.
7. **Local Business Marketplace**: 8 business categories, owner onboarding, services & pricing, enquiry/booking management, verified reviews, and analytics.
8. **Smart Group Trip Planner**: Invite codes, member preference & budget aggregation, consensus itinerary generation, destination/activity voting, and automated split-expense settlement calculations.
9. **Travel Safety & Emergency Assistance**: Browser geolocation sharing (with explicit consent & stop sharing), nearby hospitals/police/pharmacies, trusted emergency contacts, and transparent SOS recording.
10. **Weather & Sustainable Tourism**: Real-time/forecast weather integration with timestamped sources, indoor activity fallbacks, and transparent eco-sustainability indicators.
11. **Role-Based Dashboards**: Dedicated experiences for **Tourists**, **Business Owners**, and **Administrators**.

---

## Tech Stack

- **Frontend**: React, Vite, TypeScript, Tailwind CSS, React Router DOM, Axios, TanStack Query, React Hook Form, Zod, Lucide React, Recharts, Framer Motion.
- **Backend**: Python, FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, JWT Auth (`python-jose`, `passlib`), SlowAPI.
- **Database**: PostgreSQL 16 + PostGIS (Docker / AWS RDS) with zero-config SQLite + Haversine compatibility for local quickstart.
- **AI & ML**: `google-genai`, OpenAI-compatible HTTP client, Scikit-learn, Pandas, NumPy, Joblib, ReportLab.
- **Testing**: Pytest, Vitest, React Testing Library, Playwright.
- **Cloud & Deployment**: Docker, Docker Compose, AWS EC2, S3 (presigned URLs), RDS, CloudFront, IAM, CloudWatch.

---

## Quick Start (Local Development)

### 1. Environment Configuration
```bash
cp .env.example .env
```
The app runs locally out of the box using SQLite (`DATABASE_URL=sqlite:///./travelsathi.db`) and demo fallbacks for optional external API keys. To use PostgreSQL + PostGIS, start the database via Docker Compose:
```bash
docker compose up -d db
```
and update `DATABASE_URL` in `.env` to:
```
DATABASE_URL=postgresql+psycopg://travelsathi:travelsathi_pass@localhost:5432/travelsathi
```

### 2. Backend Setup
```bash
cd backend
python -m venv .venv
# Windows PowerShell:
.\.venv\Scripts\Activate.ps1
# macOS/Linux:
# source .venv/bin/activate

pip install -r requirements.txt
python -m app.ml.train_models
alembic upgrade head
python -m app.db.seed
uvicorn app.main:app --reload --port 8000
```
API Swagger UI: `http://localhost:8000/docs`

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Frontend URL: `http://localhost:5173`

### 4. Demo Accounts (Seed Data)
> **Note**: These accounts and tourism listings are clearly marked sample/demo data created by `app/db/seed.py`.
- **Tourist**: `aarav.tourist@travelsathi.demo` / `DemoPass@123`
- **Business Owner**: `meera.business@travelsathi.demo` / `DemoPass@123`
- **Admin**: `admin@travelsathi.demo` / `AdminPass@123`

---

## Verification & Testing

### Backend (Pytest)
```bash
cd backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend (Vitest + Production Build)
```bash
cd frontend
npm test
npm run build
```

### End-to-End (Playwright)
Start the backend (`uvicorn app.main:app --port 8000`) and frontend (`npm run preview -- --port 5173`), then run:
```bash
cd frontend
npx playwright test --reporter=list
```

---
<!--
## Documentation
- [Project Architecture](PROJECT_ARCHITECTURE.md)
- [Implementation Plan](IMPLEMENTATION_PLAN.md)
- [Database Schema](DATABASE_SCHEMA.md)
- [API Documentation](API_DOCUMENTATION.md)
- [AWS Deployment Guide](docs/AWS_DEPLOYMENT.md)
-->
