import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute, PublicLayout } from './layouts/Layouts';
import { LandingPage } from './pages/LandingPage';
import { AboutUsPage, ContactPage, DestinationDetailPage, ExploreGuestPage } from './pages/GuestPages';
import { ForgotPasswordPage, LoginPage, ProfilePage, RegisterPage } from './pages/AuthPages';
import { DiscoverPage } from './pages/DiscoverPage';
import { TripPlannerPage } from './pages/TripPlannerPage';
import { RecommendationsPage } from './pages/RecommendationsPage';
import { BudgetPage } from './pages/BudgetPage';
import { AssistantPage } from './pages/AssistantPage';
import { HotelsPage } from './pages/HotelsPage';
import { HiddenGemsPage } from './pages/HiddenGemsPage';
import { MarketplacePage } from './pages/MarketplacePage';
import { GroupsPage } from './pages/GroupsPage';
import {
  SafetyPage,
  SharedItineraryPage,
  SustainabilityPage,
  WeatherPage,
} from './pages/SafetyWeatherSustainabilityPages';
import { AdminDashboard, BusinessDashboard, TouristDashboard } from './pages/Dashboards';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 30_000,
    },
  },
});

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<PublicLayout />}>
              <Route path="/" element={<LandingPage />} />
              <Route path="/explore" element={<ExploreGuestPage />} />
              <Route path="/destinations/:id" element={<DestinationDetailPage />} />
              <Route path="/about" element={<AboutUsPage />} />
              <Route path="/contact" element={<ContactPage />} />

              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/discover" element={<DiscoverPage />} />
              <Route path="/planner" element={<TripPlannerPage />} />
              <Route path="/recommendations" element={<RecommendationsPage />} />
              <Route path="/budget" element={<BudgetPage />} />
              <Route path="/assistant" element={<AssistantPage />} />
              <Route path="/hotels" element={<HotelsPage />} />
              <Route path="/hidden-gems" element={<HiddenGemsPage />} />
              <Route path="/marketplace" element={<MarketplacePage />} />
              <Route path="/groups" element={<GroupsPage />} />
              <Route path="/safety" element={<SafetyPage />} />
              <Route path="/weather" element={<WeatherPage />} />
              <Route path="/sustainability" element={<SustainabilityPage />} />
              <Route path="/shared/:shareToken" element={<SharedItineraryPage />} />

              <Route element={<ProtectedRoute />}>
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/dashboard/tourist" element={<TouristDashboard />} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['BUSINESS_OWNER', 'ADMIN']} />}>
                <Route path="/dashboard/business" element={<BusinessDashboard />} />
              </Route>
              <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
                <Route path="/dashboard/admin" element={<AdminDashboard />} />
              </Route>
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  </QueryClientProvider>
);

export default App;
