# TravelSathi – Implementation Plan

## Phase 1: Repository Setup, Documentation & Configuration
- Inspect repository state and verify runtime tools.
- Author `README.md`, `PROJECT_ARCHITECTURE.md`, `IMPLEMENTATION_PLAN.md`, `DATABASE_SCHEMA.md`, `API_DOCUMENTATION.md`, `.env.example`, `.gitignore`, and `docker-compose.yml`.
- Provision Python virtual environment (`backend/.venv`) and install backend dependencies.
- Scaffold React + Vite + TypeScript + Tailwind frontend (`frontend/`).

## Phase 2: Database Architecture, Migrations & Seed Data
- Implement SQLAlchemy 2.0 base, session management, and spatial `GeoPoint` abstraction (PostGIS on PostgreSQL, numeric lat/lng + Haversine on SQLite).
- Implement all 26 domain tables plus `knowledge_documents` for RAG.
- Configure Alembic (`backend/migrations/`) and generate the initial schema migration.
- Build curated datasets (`data/destinations/`, `data/travel_expenses/`) and idempotent seed script (`backend/app/db/seed.py`) with clearly marked demo accounts, destinations, attractions, hidden gems, hotels, businesses, services, reviews, groups, and tourism knowledge base entries.

## Phase 3: Authentication, ML Models & Discovery APIs
- Implement JWT access/refresh tokens, password hashing, email verification & password reset token workflows, Google OAuth stub/handler, profile photo upload, and RBAC dependencies.
- Build and train ML models:
  - Content-based Destination Recommender (`TF-IDF + numeric features + Cosine Similarity`) saved with Joblib + evaluation script.
  - Smart Budget Estimator (`RandomForestRegressor`) saved with Joblib + evaluation metrics.
- Build APIs for Destinations, Attractions, Hidden Gems (including community submission + admin approval), Hotels (filtering, comparison, AI scoring), Local Business Marketplace, Weather, Sustainability scoring, and Travel Safety/SOS.

## Phase 4: AI Trip Planner, RAG Assistant, Groups, Payments & Admin
- Implement LLM provider abstraction (`GeminiProvider` via `google-genai`, `OpenAICompatibleProvider`, deterministic fallback).
- Implement Smart Trip Planner with structured JSON validation, distance/travel-time estimation, activity CRUD, regeneration, PDF export (ReportLab/FPDF), and share links.
- Implement RAG AI Travel Assistant with semantic retrieval over `knowledge_documents` and conversation persistence in `chat_history`.
- Implement Group Trip Planner (create/join via invite code, member preferences aggregation, destination/itinerary voting, shared expenses & split settlements).
- Implement Bookings, Razorpay test payment order + HMAC verification, Notifications, and Admin Analytics/Moderation APIs.

## Phase 5: Frontend Design System, Landing Page & Auth
- Configure Tailwind theme (`forest`, `emerald`, `cream`, `beige`, `charcoal`) and typography.
- Build reusable UI components (Skeletons, EmptyStates, Toasts, Modals, Badges, Cards).
- Build responsive Navbar, Footer, Landing Page (Hero, Quick AI Trip Search, Popular Destinations, Hidden Gems, Hotels, Local Experiences, How It Works, Sample Testimonials).
- Build Login, Register, Forgot/Reset Password, Verify Email, and Profile/Preferences pages.

## Phase 6: Frontend Feature Modules & Role Dashboards
- Build interactive pages for AI Trip Planner (with edit/add/remove/PDF/share), ML Destination Recommender, Smart Budget Estimator (with Recharts + actual vs estimated tracking), AI Travel Assistant, Hotels & Comparison, Discover Hidden Gems + Submission form, Local Business Marketplace, Group Trip Planner + Settlements, Travel Safety & SOS + Browser Geolocation, Weather & Sustainable Tourism.
- Build Tourist Dashboard, Business Owner Dashboard (listings, services, enquiries, bookings, analytics), and Admin Dashboard (KPIs, charts, approval queues, user/review/report moderation, audit logs).

## Phase 7: Testing, AWS Deployment Readiness & Full-Stack Verification
- Write and run backend `pytest` suite covering auth, RBAC, ML models, trip planner, budget, groups, safety, payments, and admin.
- Write and run frontend `vitest` + React Testing Library tests.
- Configure AWS deployment artifacts (Dockerfiles, IAM policy template, CloudWatch config, `docs/AWS_DEPLOYMENT.md`).
- Run database seed, start live backend and frontend servers, and run Playwright end-to-end tests across all key user journeys. Fix any defects found and verify everything passes cleanly.
