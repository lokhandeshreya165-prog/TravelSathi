# TravelSathi – REST API Documentation

Base URL: `/api/v1`  
Interactive Swagger UI: `http://localhost:8000/docs`  
ReDoc: `http://localhost:8000/redoc`

## Authentication & Users (`/auth`, `/users`)
- `POST /auth/register` – Register a Tourist or Business Owner (returns user + verification token info in dev).
- `POST /auth/login` – Authenticate with email & password, returning JWT `access_token` and `refresh_token`.
- `POST /auth/refresh` – Exchange valid refresh token for a new access token.
- `POST /auth/logout` – Invalidate/acknowledge logout.
- `POST /auth/verify-email` – Verify email with verification token.
- `POST /auth/forgot-password` – Request password reset token.
- `POST /auth/reset-password` – Reset password using reset token.
- `GET /auth/google/url` & `POST /auth/google/callback` – Google OAuth integration (requires `GOOGLE_CLIENT_ID`/`SECRET`).
- `GET /users/me` & `PUT /users/me` – Read/update current user profile & travel preferences.
- `POST /users/me/avatar` – Upload profile photo (S3 presigned or local validated upload).
- `GET /users/me/saved` / `POST /users/me/saved` / `DELETE /users/me/saved/{id}` – Manage saved destinations, hotels, and hidden gems.

## Discovery, Hidden Gems & Sustainability (`/destinations`, `/attractions`, `/hidden-gems`)
- `GET /destinations` – Paginated search & filter by category, budget, season, sustainability score, or lat/lng radius.
- `GET /destinations/{id}` – Full destination details, attractions, sustainability breakdown, and weather summary.
- `GET /attractions` – List attractions with destination and category filters.
- `GET /hidden-gems` – List approved hidden gems with location/category filters and distance calculation.
- `POST /hidden-gems` – Submit a new hidden gem (`PENDING` until admin approval).

## Machine Learning (`/recommendations`, `/budget`)
- `POST /recommendations/destinations` – Content-based ML destination recommendations (TF-IDF + numerical features + Cosine Similarity) with explanation scores.
- `POST /budget/estimate` – Random Forest ML trip cost prediction + 8-category breakdown (per-person & daily).
- `GET /budget/trips/{trip_id}` – Estimated vs. actual expense summary, remaining budget, and warning alerts.

## AI Trip Planner & Itineraries (`/trip-planner`, `/itineraries`)
- `POST /trip-planner/generate` – Generate structured JSON day-wise itinerary using Gemini/OpenAI (with deterministic fallback when no API key is set) + save option.
- `GET /itineraries` – List user's saved itineraries.
- `GET /itineraries/{id}` – View itinerary with morning/afternoon/evening activities and cost breakdown.
- `GET /itineraries/shared/{share_token}` – View publicly shared itinerary.
- `PUT /itineraries/{id}` – Update itinerary metadata or regenerate.
- `POST /itineraries/{id}/activities` / `PUT /itineraries/{id}/activities/{activity_id}` / `DELETE /itineraries/{id}/activities/{activity_id}` – Add, edit, replace, or remove activities.
- `GET /itineraries/{id}/pdf` – Download formatted PDF itinerary.

## AI Travel Assistant (`/chatbot`)
- `POST /chatbot/ask` – RAG-augmented travel chatbot (retrieves verified tourism knowledge docs, distinguishes verified facts from estimates, supports multilingual prompt hint).
- `GET /chatbot/history` – Retrieve chat history for current user/session.
- `DELETE /chatbot/history` – Clear chat history.

## Hotels, Marketplace, Bookings & Payments (`/hotels`, `/businesses`, `/bookings`, `/payments`)
- `GET /hotels` – Search/filter hotels, homestays, guest houses; supports AI recommendation ranking (`?budget=&interests=`).
- `POST /hotels/compare` – Side-by-side comparison of up to 4 accommodations.
- `POST /hotels` / `PUT /hotels/{id}` – Business Owner hotel creation & management.
- `GET /businesses` – Search local businesses across 8 categories.
- `POST /businesses` / `PUT /businesses/{id}` – Register & manage business profile and services.
- `POST /businesses/{id}/services` – Add business service & pricing.
- `POST /bookings` / `GET /bookings` / `PATCH /bookings/{id}/status` – Booking enquiries & status management (no fake instant confirmations without owner availability).
- `POST /reviews` / `GET /reviews` – Submit & fetch verified reviews.
- `POST /payments/create-order` / `POST /payments/verify` / `GET /payments/history` – Razorpay test-mode integration (disabled unless credentials configured).

## Collaborative Groups & Expenses (`/groups`, `/expenses`)
- `POST /groups` / `GET /groups` / `GET /groups/{id}` – Create & access private groups (members only).
- `POST /groups/join` – Join via invite code.
- `POST /groups/{id}/preferences` – Submit member budget & interests.
- `POST /groups/{id}/generate-itinerary` – Generate consensus group itinerary.
- `POST /groups/{id}/vote` – Vote on destination or itinerary options.
- `POST /expenses` / `GET /expenses/trip/{trip_id}` / `GET /expenses/group/{group_id}/settlements` – Track expenses & compute split settlements.

## Safety, Weather, Notifications & Admin (`/safety`, `/weather`, `/notifications`, `/admin`)
- `GET /safety/nearby` – Nearby hospitals, police stations, pharmacies (Google Places API or verified fallback).
- `GET /safety/guidelines` – Travel safety & official advisory info.
- `GET /safety/contacts` / `POST /safety/contacts` / `DELETE /safety/contacts/{id}` – Trusted emergency contacts.
- `POST /safety/sos` – Record SOS alert & prepare trusted contact payload (explicitly reports delivery status without pretending emergency dispatch).
- `GET /weather` – Current weather, forecast, alerts, indoor activity suggestions, timestamp & source.
- `GET /notifications` / `PATCH /notifications/{id}/read` – User notifications.
- `GET /admin/analytics` – Platform metrics & charts (Admin only).
- `GET /admin/approvals` / `PATCH /admin/businesses/{id}/verify` / `PATCH /admin/hidden-gems/{id}/verify` – Moderation queues.
- `GET /admin/users` / `PATCH /admin/users/{id}/status` / `GET /admin/reports` / `PATCH /admin/reports/{id}` / `GET /admin/audit-logs` – Admin governance.
