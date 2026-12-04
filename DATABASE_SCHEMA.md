# TravelSathi – Database Schema

TravelSathi uses **PostgreSQL 16 + PostGIS** in production (and `pgvector` where enabled) managed via **SQLAlchemy 2.0** and **Alembic**. For zero-dependency local testing when Docker/PostgreSQL is not running, the schema transparently supports SQLite using indexed `latitude`/`longitude` columns paired with Haversine spatial queries.

## Core Tables (26 Domain Tables + RAG Store)

| # | Table | Purpose | Key Relationships |
|---|---|---|---|
| 1 | `users` | Authentication accounts, hashed password, role (`TOURIST`, `BUSINESS_OWNER`, `ADMIN`), verification & active flags | 1:1 `user_profiles`, 1:1 `user_preferences` |
| 2 | `user_profiles` | Display name, phone, bio, city, avatar URL, emergency trust note | FK `user_id -> users.id` |
| 3 | `user_preferences` | Preferred interests (JSON), travel style, budget tier, transport/accommodation defaults, preferred language | FK `user_id -> users.id` |
| 4 | `destinations` | Curated tourist destinations, state/country, category, best season, avg daily cost, popularity, sustainability score, `latitude`, `longitude`, PostGIS `location` | 1:N `attractions`, `hotels`, `hidden_gems` |
| 5 | `attractions` | Specific sights/activities inside destinations with category, entry fee, duration, opening hours, coordinates | FK `destination_id -> destinations.id` |
| 6 | `hidden_gems` | Lesser-known spots with community submission fields, `status` (`PENDING`, `APPROVED`, `REJECTED`), distance info, coordinates | FK `destination_id`, `submitted_by -> users.id` |
| 7 | `hotels` | Hotels, homestays, guest houses with price/night, rating, amenities JSON, eco-score, sustainability explanation, coordinates | FK `destination_id`, `owner_id -> users.id` |
| 8 | `businesses` | Local business marketplace listings across 8 categories, verification `status` (`PENDING`, `APPROVED`, `REJECTED`), coordinates | FK `owner_id -> users.id`, `destination_id` |
| 9 | `business_services` | Services offered by a business, unit price, duration, availability flag | FK `business_id -> businesses.id` |
| 10 | `trips` | High-level trip header: origin, destination, dates, travellers, total budget, interests, status, share token | FK `user_id -> users.id`, `destination_id`, `group_id` |
| 11 | `itineraries` | Structured itinerary summary JSON, estimated cost breakdown, AI provider metadata, version | FK `trip_id -> trips.id` |
| 12 | `itinerary_activities` | Normalized day-by-day activities (`day_number`, `time_slot`: morning/afternoon/evening, title, description, cost, duration, travel note) | FK `itinerary_id -> itineraries.id`, `attraction_id` |
| 13 | `bookings` | Enquiry / booking request lifecycle (`ENQUIRY`, `PENDING`, `CONFIRMED`, `CANCELLED`, `COMPLETED`) with inventory/availability guard | FK `user_id`, `hotel_id`, `business_id`, `service_id` |
| 14 | `payments` | Razorpay test-mode orders, verified payment IDs, signature status, amount, currency, status (`CREATED`, `PAID`, `FAILED`) | FK `user_id`, `booking_id` |
| 15 | `reviews` | Verified user ratings & comments for hotels/businesses/destinations, moderation status | FK `user_id`, `hotel_id`, `business_id`, `destination_id` |
| 16 | `groups` | Collaborative trip groups with name, destination, dates, invite code, creator | FK `created_by -> users.id`, `destination_id` |
| 17 | `group_members` | Group membership, role (`ADMIN`, `MEMBER`), individual budget & interests JSON | FK `group_id -> groups.id`, `user_id -> users.id` |
| 18 | `group_invitations` | Email / code invitations with expiration & acceptance status | FK `group_id -> groups.id`, `invited_by -> users.id` |
| 19 | `group_votes` | Destination and itinerary option voting per group member | FK `group_id -> groups.id`, `user_id -> users.id` |
| 20 | `expenses` | Personal & group expenses across 8 categories, `is_estimated` vs actual, `paid_by`, split participants JSON | FK `trip_id`, `group_id`, `user_id` |
| 21 | `chat_history` | AI Travel Assistant conversation turns (`session_id`, `role`, `content`, retrieved sources JSON) | FK `user_id -> users.id` |
| 22 | `saved_places` | Tourist bookmarks for destinations, hotels, and hidden gems | FK `user_id -> users.id` |
| 23 | `emergency_contacts` | Trusted personal contacts + SOS alert event history | FK `user_id -> users.id` |
| 24 | `notifications` | In-app notifications (budget warnings, approvals, group invites, booking updates) | FK `user_id -> users.id` |
| 25 | `reports` | User-submitted moderation reports against businesses, reviews, or hidden gems | FK `reporter_id -> users.id` |
| 26 | `audit_logs` | Security and admin action audit trail (`actor_id`, `action`, `resource_type`, `resource_id`, `details`, `ip_address`) | FK `actor_id -> users.id` |
| 27 | `knowledge_documents` | RAG tourism knowledge base documents (category, destination tag, verified content, JSON/vector embedding) | FK `destination_id -> destinations.id` |

## Indexing & Constraints

- Unique indexes on `users.email`, `groups.invite_code`, `trips.share_token`, `payments.razorpay_order_id`.
- Composite indexes on `(destination_id, status)` for `hidden_gems` and `businesses`, `(trip_id, day_number)` for `itinerary_activities`, and `(user_id, created_at)` for `notifications` and `chat_history`.
- PostGIS `GIST` spatial index on `location` (`Geography(POINT, 4326)`) when deployed on PostgreSQL.
- Check constraints enforcing valid ratings (`1 <= rating <= 5`), non-negative amounts, and valid role/status enums.
