import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider } from '../context/ToastContext';
import { AuthProvider } from '../context/AuthContext';
import { LoginPage, RegisterPage } from '../pages/AuthPages';
import { LandingPage } from '../pages/LandingPage';
import { ExploreGuestPage } from '../pages/GuestPages';
import { RecommendationsPage } from '../pages/RecommendationsPage';
import { BudgetPage } from '../pages/BudgetPage';

vi.mock('../services/api', () => ({
  API_BASE_URL: 'http://localhost:8000/api/v1',
  api: {
    get: vi.fn().mockResolvedValue({ data: { items: [], samples: [] } }),
    post: vi.fn().mockResolvedValue({
      data: {
        model: 'Content-Based Filtering',
        recommendations: [
          {
            slug: 'lonavala',
            name: 'Lonavala',
            state: 'Maharashtra',
            category: 'Nature',
            match_score: 0.92,
            cosine_similarity: 0.78,
            distance_km: 65,
            estimated_cost_inr: 5200,
            sustainability_score: 82,
            best_seasons: ['Monsoon', 'Winter'],
            matched_interests: ['Nature', 'Adventure'],
            explanation: 'Matches Nature and Adventure near Pune',
          },
        ],
      },
    }),
  },
}));

function renderWithProviders(ui: React.ReactElement) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
}

describe('TravelSathi Frontend Tests', () => {
  it('renders redesigned LandingPage hero and search bar without requiring login', () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByText(/Your Next Adventure/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Plan My Trip/i })).toBeInTheDocument();
    expect(screen.getByText(/Popular Destinations/i)).toBeInTheDocument();
    expect(screen.getByText(/Why Choose TravelSathi\?/i)).toBeInTheDocument();
  });

  it('renders Guest Explore Dashboard and triggers AuthGateModal on restricted actions', async () => {
    renderWithProviders(<ExploreGuestPage />);
    expect(screen.getByText(/Explore India Before You Sign Up/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Track Expenses/i }));
    expect(
      await screen.findByText(/Join TravelSathi and unlock your personalized travel experience!/i)
    ).toBeInTheDocument();
  });

  it('validates LoginPage email and password inputs using Zod', async () => {
    renderWithProviders(<LoginPage />);
    const submitBtn = screen.getByRole('button', { name: /^Sign In$/i });
    fireEvent.click(submitBtn);
    expect(await screen.findByText(/Enter a valid email address/i)).toBeInTheDocument();
    expect(await screen.findByText(/Password must be at least 6 characters/i)).toBeInTheDocument();
  });

  it('validates RegisterPage fields including confirm password', async () => {
    renderWithProviders(<RegisterPage />);
    fireEvent.click(screen.getByRole('button', { name: /Create Account/i }));
    expect(await screen.findByText(/Full name is required/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Re-enter password/i)).toBeInTheDocument();
  });

  it('submits ML recommendation query and renders ranked explanation cards', async () => {
    renderWithProviders(<RecommendationsPage />);
    fireEvent.click(screen.getByRole('button', { name: /Find Best Destinations/i }));
    const matches = await screen.findAllByText(/Lonavala/i);
    expect(matches.length).toBeGreaterThan(0);
    expect(screen.getByText(/92% Fit/i)).toBeInTheDocument();
  });

  it('renders Smart Budget Estimator form and expense tracker heading', () => {
    renderWithProviders(<BudgetPage />);
    expect(screen.getByText(/Smart Budget Estimator/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Predict Estimated Cost/i })).toBeInTheDocument();
  });
});
