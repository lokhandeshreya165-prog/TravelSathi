# TravelSathi – Project Architecture

## 1. Architectural Overview

TravelSathi is a modular, full-stack, AI-powered smart tourism ecosystem built with a clean separation between presentation, API orchestration, machine learning inference, generative AI services, and spatial/relational persistence.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                         Client Layer (SPA)                              │
│  React 19 + TypeScript + Vite + Tailwind CSS + TanStack Query + Zod     │
│  - Public Discovery & Landing  - AI Trip Planner  - ML Recommendations  │
│  - Group Collaborative Planner - Safety & Weather - Role Dashboards     │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS / REST JSON (JWT Bearer)
┌───────────────────────────────────▼─────────────────────────────────────┐
│                      API Gateway / Backend Layer                        │
│              FastAPI + Pydantic v2 + SlowAPI Rate Limiter               │
│  - Modular Routers (/api/v1/*)  - RBAC Dependencies (Tourist/Biz/Admin) │
│  - Presigned S3 / Local Upload  - OpenAPI / Swagger Docs (/docs)        │
└──────┬─────────────────────┬──────────────────────┬─────────────────────┘
       │                     │                      │
┌──────▼──────┐     ┌────────▼────────┐    ┌────────▼────────┐
│  AI / RAG   │     │   ML Engine     │    │ External APIs   │
│  Provider   │     │  (Scikit-Learn) │    │                 │
│  Abstraction│     │ - Content-Based │    │ - Google Maps   │
│ - Gemini    │     │   TF-IDF Cosine │    │ - OpenWeather   │
│ - OpenAI    │     │ - Random Forest │    │ - Razorpay      │
│ - RAG Index │     │   Budget Model  │    │ - AWS S3/CW     │
└──────┬──────┘     └─────────────────┘    └─────────────────┘
       │
┌──────▼──────────────────────────────────────────────────────────────────┐
│                        Persistence Layer                                │
│       SQLAlchemy 2.0 ORM + Alembic Migrations                           │
│  Production: PostgreSQL 16 + PostGIS + pgvector (AWS RDS)               │
│  Local Quickstart: SQLite with Haversine spatial compatibility          │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Backend Layering (`backend/app/`)

- `core/`: Application configuration (`pydantic-settings`), structured logging, security (Argon2/bcrypt hashing, JWT access/refresh tokens, RBAC dependencies), rate limiting, and database engine/session factory.
- `models/`: SQLAlchemy 2.0 declarative models covering all 26 core domain entities plus the RAG `knowledge_documents` store, with PostGIS `POINT` support on PostgreSQL and transparent latitude/longitude indexing for SQLite fallback.
- `schemas/`: Strict Pydantic v2 request/response schemas with field validation, pagination envelopes, and sanitized error outputs.
- `services/`: Business logic encapsulated away from HTTP routers:
  - `ai/`: `LLMProvider` interface with `GeminiProvider` (`google-genai`), `OpenAICompatibleProvider`, structured JSON itinerary generator, RAG retrieval over tourism knowledge documents, and transparent deterministic fallback when API keys are unconfigured.
  - `ml/`: Scikit-learn training and inference pipelines (`DestinationRecommender` with TF-IDF + MinMax scaled numerical features + Cosine Similarity; `BudgetPredictor` with Random Forest Regressor).
  - `external/`: `WeatherService`, `MapsService`, `RazorpayService`, and `StorageService` (AWS S3 presigned URLs + local upload fallback).
- `api/v1/`: Versioned FastAPI routers grouped by module (`auth`, `users`, `destinations`, `attractions`, `recommendations`, `trip_planner`, `itineraries`, `hotels`, `businesses`, `bookings`, `payments`, `budget`, `chatbot`, `groups`, `expenses`, `safety`, `weather`, `notifications`, `admin`).

## 3. Frontend Layering (`frontend/src/`)

- `context/`: `AuthContext` (token lifecycle, silent refresh, role helpers) and `ToastContext` (accessible toast notifications).
- `services/`: Axios instance with automatic JWT injection, 401 refresh retry, and typed API clients per domain.
- `components/`: Reusable nature-inspired design system (`Button`, `Card`, `Badge`, `Skeleton`, `EmptyState`, `Modal`, `Navbar`, `Footer`, `SustainabilityBadge`, `WeatherWidget`, `DestinationCard`).
- `layouts/`: Public marketing layout and Role-based dashboard shell (Tourist, Business Owner, Admin).
- `pages/` & `features/`: Dedicated pages and interactive workflows for every module with React Hook Form + Zod validation and Recharts analytics.

## 4. Security & Privacy Boundaries

- Passwords hashed with `passlib` (`bcrypt` / `argon2`).
- Secrets kept strictly in backend environment variables; frontend only receives `VITE_*` public keys.
- Private resources (saved places, trips, budgets, groups, business enquiries, bookings, admin endpoints) enforce server-side ownership and role checks.
- Razorpay signatures verified server-side via HMAC-SHA256 before updating payment records.
- File uploads validated for MIME type, extension, and byte size.
