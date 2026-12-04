export type UserRole = 'TOURIST' | 'BUSINESS_OWNER' | 'ADMIN';

export interface UserProfile {
  phone?: string;
  city?: string;
  bio?: string;
  avatar_url?: string;
  emergency_note?: string;
}

export interface UserPreference {
  interests: string[];
  preferred_travel_type: string;
  budget_tier: string;
  transport_preference: string;
  accommodation_preference: string;
  preferred_language: string;
}

export interface UserMe {
  id: number;
  email: string;
  full_name: string;
  role: UserRole;
  is_active: boolean;
  is_verified: boolean;
  created_at: string;
  profile?: UserProfile;
  preferences?: UserPreference;
}

export interface Destination {
  id: number;
  slug: string;
  name: string;
  state: string;
  country: string;
  category: string;
  interests: string[];
  description: string;
  best_seasons: string[];
  avg_daily_cost_inr: number;
  popularity_score: number;
  sustainability_score: number;
  sustainability_notes: string;
  latitude?: number;
  longitude?: number;
  image_url: string;
  is_featured: boolean;
  is_demo: boolean;
  distance_km?: number;
  attractions?: Attraction[];
}

export interface Attraction {
  id: number;
  destination_id: number;
  name: string;
  category: string;
  description: string;
  opening_hours?: string;
  estimated_entry_fee_inr: number;
  estimated_duration_mins: number;
  eco_friendly: boolean;
  indoor_alternative: boolean;
  latitude?: number;
  longitude?: number;
  image_url?: string;
}

export interface HiddenGem {
  id: number;
  destination_id?: number;
  name: string;
  location_name: string;
  category: string;
  description: string;
  best_time_to_visit?: string;
  latitude?: number;
  longitude?: number;
  image_url?: string;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  is_demo: boolean;
  distance_km?: number;
  created_at: string;
}

export interface Hotel {
  id: number;
  destination_id: number;
  owner_id?: number;
  name: string;
  property_type: string;
  description: string;
  address: string;
  price_per_night_inr: number;
  rating: number;
  amenities: string[];
  eco_certified: boolean;
  sustainability_score: number;
  sustainability_details: string;
  available_rooms: number;
  contact_email?: string;
  contact_phone?: string;
  image_url: string;
  is_demo: boolean;
  ai_match_score?: number;
}

export interface BusinessService {
  id: number;
  business_id: number;
  title: string;
  description: string;
  price_inr: number;
  duration_label: string;
  is_available: boolean;
  max_capacity: number;
}

export interface Business {
  id: number;
  owner_id: number;
  destination_id?: number;
  name: string;
  category: string;
  description: string;
  location_name: string;
  contact_email: string;
  contact_phone?: string;
  photos: string[];
  rating: number;
  eco_friendly: boolean;
  status: 'PENDING' | 'APPROVED' | 'REJECTED';
  is_demo: boolean;
  services: BusinessService[];
}

export interface RestaurantRecommendation {
  name: string;
  cuisine: string;
  price_range: string;
  distance_km: number;
  rating_note: string;
  popular_dishes: string[];
  vegetarian_options: boolean;
  category_tags: string[];
  google_maps_url?: string;
}

export interface ActivityDetails {
  image_url?: string;
  historical_importance?: string;
  why_visit?: string;
  main_highlights?: string[];
  activities?: string[];
  best_visiting_time?: string;
  recommended_duration?: string;
  entry_fee_note?: string;
  transportation_options?: string[];
  nearby_attractions?: string[];
  nearby_restaurants?: RestaurantRecommendation[];
  travel_tips?: string[];
  accessibility_info?: string;
  latitude?: number;
  longitude?: number;
  google_maps_url?: string;
}

export interface ItineraryActivity {
  id: number;
  itinerary_id: number;
  day_number: number;
  time_slot: 'morning' | 'afternoon' | 'evening' | 'night';
  time_label?: string;
  sort_order: number;
  title: string;
  description: string;
  location_name: string;
  estimated_cost_inr: number;
  travel_time_mins: number;
  distance_km: number;
  opening_hours_note?: string;
  details_json?: ActivityDetails;
}

export interface DayPlanMeta {
  day_number: number;
  date: string;
  day_title: string;
  destination: string;
  overview: string;
  visiting_sequence: string[];
  daily_budget: Record<string, number>;
}

export interface RouteSegment {
  day_number: number;
  from_place: string;
  to_place: string;
  distance_km: number;
  estimated_duration_mins: number;
  suggested_transport: string;
  google_maps_url: string;
  is_estimate: boolean;
}

export interface DetailedPlan {
  days?: DayPlanMeta[];
  route_segments?: RouteSegment[];
  restaurants?: RestaurantRecommendation[];
  hidden_gems_and_experiences?: Array<{
    name: string;
    location: string;
    why_special: string;
    best_time: string;
    estimated_cost: string;
    safety_precautions: string;
  }>;
  alternative_plan?: string[];
  travel_tips?: string[];
  budget_summary?: {
    total_estimated_inr: number;
    target_budget_inr: number;
    per_person_inr: number;
    remaining_budget_inr: number;
    warnings: string[];
    is_estimate_note: string;
  };
}

export interface Itinerary {
  id: number;
  trip_id: number;
  version: number;
  summary: string;
  route_overview: string;
  estimated_total_cost_inr: number;
  cost_breakdown_json: Record<string, number>;
  detailed_plan_json?: DetailedPlan;
  ai_provider_used: string;
  is_estimate_disclaimer: string;
  activities: ItineraryActivity[];
}

export interface Trip {
  id: number;
  user_id?: number;
  preview_only?: boolean;
  title: string;
  starting_location: string;
  destination_name: string;
  start_date: string;
  end_date: string;
  travellers: number;
  total_budget_inr: number;
  interests: string[];
  travel_type: string;
  transportation_preference: string;
  accommodation_preference: string;
  share_token?: string;
  is_public?: boolean;
  itineraries: Itinerary[];
  created_at?: string;
}

export interface RecommendationItem {
  slug: string;
  name: string;
  state: string;
  category: string;
  match_score: number;
  cosine_similarity: number;
  distance_km?: number;
  estimated_cost_inr: number;
  sustainability_score: number;
  best_seasons: string[];
  matched_interests: string[];
  explanation: string;
}
