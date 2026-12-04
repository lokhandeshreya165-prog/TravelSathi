import React from 'react';
import { Link } from 'react-router-dom';
import { Sparkles, X } from 'lucide-react';

export const Badge: React.FC<{
  children: React.ReactNode;
  variant?: 'coral' | 'orange' | 'sky' | 'lavender' | 'navy' | 'neutral' | 'danger' | 'emerald' | 'forest' | 'amber';
  className?: string;
}> = ({ children, variant = 'coral', className = '' }) => {
  const map: Record<string, string> = {
    coral: 'bg-coral-soft text-coral-dark border-coral/25',
    orange: 'bg-warmOrange-soft text-warmOrange-dark border-warmOrange/30',
    sky: 'bg-skyBlue-soft text-skyBlue-dark border-skyBlue/30',
    lavender: 'bg-lavender-soft text-lavender-dark border-lavender/35',
    navy: 'bg-navy text-white border-navy',
    neutral: 'bg-warmWhite text-navy border-stone-200',
    danger: 'bg-red-50 text-red-700 border-red-200',
    // Legacy aliases mapped to cheerful palette for zero green-heavy UI
    emerald: 'bg-skyBlue-soft text-skyBlue-dark border-skyBlue/30',
    forest: 'bg-coral text-white border-coral',
    amber: 'bg-warmOrange-soft text-warmOrange-dark border-warmOrange/30',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-3 py-0.5 text-xs font-semibold ${
        map[variant] || map.coral
      } ${className}`}
    >
      {children}
    </span>
  );
};

export const Card: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <div className={`rounded-3xl border border-stone-200/70 bg-white soft-card-shadow ${className}`}>
    {children}
  </div>
);

export const SkeletonCard: React.FC = () => (
  <div className="rounded-3xl border border-stone-200/70 bg-white p-4 animate-pulse space-y-3 soft-card-shadow">
    <div className="h-44 rounded-2xl bg-stone-200" />
    <div className="h-4 w-2/3 rounded bg-stone-200" />
    <div className="h-3 w-full rounded bg-stone-200" />
    <div className="h-3 w-1/2 rounded bg-stone-200" />
  </div>
);

export const EmptyState: React.FC<{
  icon?: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-coral/35 bg-coral-soft/40 px-6 py-12 text-center">
    {icon && <div className="mb-3 rounded-2xl bg-white p-3 text-coral shadow-sm">{icon}</div>}
    <h3 className="text-lg font-bold text-navy">{title}</h3>
    <p className="mt-1 max-w-md text-sm text-navy-muted">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorBanner: React.FC<{ message: string }> = ({ message }) => (
  <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
    {message}
  </div>
);

export const AuthGateModal: React.FC<{
  open: boolean;
  onClose: () => void;
  featureLabel?: string;
}> = ({ open, onClose, featureLabel }) => {
  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy/50 backdrop-blur-sm p-4"
      role="dialog"
      aria-modal="true"
    >
      <Card className="max-w-md w-full p-7 relative space-y-5">
        <button
          onClick={onClose}
          aria-label="Close modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-navy-muted hover:bg-stone-100"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-coral-soft text-coral">
          <Sparkles className="h-7 w-7" />
        </div>

        <div className="text-center space-y-2">
          <h3 className="font-display text-xl font-bold text-navy">
            Join TravelSathi and unlock your personalized travel experience!
          </h3>
          {featureLabel && (
            <p className="text-xs font-medium text-skyBlue-dark">
              Sign in to access: {featureLabel}
            </p>
          )}
          <p className="text-sm text-navy-muted">
            Save favourite places, customize & store AI itineraries, track personal expenses, and plan trips with friends.
          </p>
        </div>

        <div className="flex flex-col gap-2.5">
          <Link
            to="/login"
            onClick={onClose}
            className="w-full text-center rounded-2xl bg-coral py-2.5 text-sm font-bold text-white hover:bg-coral-dark transition-colors"
          >
            Sign In
          </Link>
          <Link
            to="/register"
            onClick={onClose}
            className="w-full text-center rounded-2xl bg-skyBlue py-2.5 text-sm font-bold text-white hover:bg-skyBlue-dark transition-colors"
          >
            Create Account
          </Link>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite py-2.5 text-sm font-semibold text-navy hover:bg-stone-100 transition-colors"
          >
            Continue Exploring
          </button>
        </div>
      </Card>
    </div>
  );
};
