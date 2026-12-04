import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Compass, Lock, Mail, User as UserIcon, Upload, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { api } from '../services/api';
import { Badge, Card } from '../components/ui/Common';

const INTEREST_CHOICES = [
  'Adventure',
  'Nature',
  'Beaches',
  'Historical places',
  'Food and culture',
  'Wildlife',
  'Photography',
  'Family activities',
];

const loginSchema = z.object({
  email: z.string().email('Enter a valid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

const registerSchema = z
  .object({
    full_name: z.string().min(2, 'Full name is required'),
    email: z.string().email('Enter a valid email address'),
    password: z.string().min(8, 'Password must be at least 8 characters'),
    confirm_password: z.string().min(8, 'Please confirm your password'),
    role: z.enum(['TOURIST', 'BUSINESS_OWNER']),
  })
  .refine((data) => data.password === data.confirm_password, {
    message: 'Passwords do not match',
    path: ['confirm_password'],
  });

export const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof loginSchema>>({ resolver: zodResolver(loginSchema) });

  const doLogin = async (email: string, password: string) => {
    setSubmitting(true);
    try {
      const me = await login(email, password);
      showToast(`Welcome back, ${me.full_name}!`, 'success');
      if (me.role === 'ADMIN') navigate('/dashboard/admin');
      else if (me.role === 'BUSINESS_OWNER') navigate('/dashboard/business');
      else navigate('/dashboard/tourist');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Login failed. Check your credentials.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    try {
      const res = await api.get('/auth/google/url');
      if (res.data.enabled && res.data.url) {
        window.location.href = res.data.url;
      } else {
        showToast(res.data.message || 'Google OAuth not configured in .env yet.', 'info');
      }
    } catch {
      showToast('Could not check Google OAuth configuration.', 'error');
    }
  };

  return (
    <div className="min-h-[82vh] bg-gradient-to-br from-skyBlue-soft via-warmWhite to-coral-soft flex items-center justify-center px-4 py-12">
      <div className="mx-auto max-w-4xl w-full grid grid-cols-1 md:grid-cols-2 rounded-3xl overflow-hidden bg-white shadow-2xl border border-stone-200/80">
        <div
          className="hidden md:flex flex-col justify-between p-8 text-white bg-cover bg-center relative"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1477587458883-47145ed94245?auto=format&fit=crop&w=1000&q=80')",
          }}
        >
          <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/50 to-coral/35" />
          <div className="relative z-10 flex items-center gap-2">
            <div className="h-9 w-9 rounded-xl bg-coral flex items-center justify-center">
              <Compass className="h-5 w-5 text-white" />
            </div>
            <span className="font-display text-xl font-bold">TravelSathi</span>
          </div>
          <div className="relative z-10 space-y-2">
            <Badge variant="orange">Smart Tourism Companion</Badge>
            <h2 className="font-display text-2xl font-bold text-white">
              Unlock Saved Trips, Group Plans & Personalized AI Guides
            </h2>
            <p className="text-xs text-stone-200 leading-relaxed">
              Just browsing? You can also explore destinations, hidden gems, and sample plans anytime on our Guest Dashboard.
            </p>
          </div>
        </div>

        <div className="p-7 sm:p-9 space-y-5">
          <div className="space-y-1">
            <h1 className="font-display text-2xl font-bold text-navy">Welcome Back</h1>
            <p className="text-sm text-navy-muted">Sign in to continue your travel planning.</p>
          </div>

          <form onSubmit={handleSubmit((vals) => doLogin(vals.email, vals.password))} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Email Address</label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-skyBlue" />
                <input
                  {...register('email')}
                  type="email"
                  placeholder="you@example.com"
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm focus:border-coral focus:outline-none"
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-coral-dark">{errors.email.message}</p>}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-navy-muted">Password</label>
                <Link to="/forgot-password" className="text-xs font-semibold text-skyBlue-dark hover:underline">
                  Forgot password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-coral" />
                <input
                  {...register('password')}
                  type="password"
                  placeholder="••••••••"
                  className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm focus:border-coral focus:outline-none"
                />
              </div>
              {errors.password && <p className="mt-1 text-xs text-coral-dark">{errors.password.message}</p>}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-2xl bg-coral py-2.5 text-sm font-bold text-white hover:bg-coral-dark disabled:opacity-60 transition-colors"
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleGoogleLogin}
            className="w-full rounded-2xl border border-stone-200 bg-white py-2 text-xs font-bold text-navy hover:bg-stone-50"
          >
            Continue with Google (when configured)
          </button>

          <div className="border-t border-stone-200 pt-4 space-y-2">
            <p className="text-[11px] font-bold text-navy-muted text-center">Quick Demo Accounts (Sample Data)</p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => doLogin('aarav.tourist@travelsathi.demo', 'DemoPass@123')}
                className="rounded-xl border border-skyBlue/30 bg-skyBlue-soft px-2 py-1.5 text-xs font-bold text-skyBlue-dark hover:bg-skyBlue hover:text-white transition-colors"
              >
                Demo Tourist
              </button>
              <button
                type="button"
                onClick={() => doLogin('meera.business@travelsathi.demo', 'DemoPass@123')}
                className="rounded-xl border border-warmOrange/30 bg-warmOrange-soft px-2 py-1.5 text-xs font-bold text-warmOrange-dark hover:bg-warmOrange hover:text-white transition-colors"
              >
                Demo Owner
              </button>
              <button
                type="button"
                onClick={() => doLogin('admin@travelsathi.demo', 'AdminPass@123')}
                className="rounded-xl border border-lavender/40 bg-lavender-soft px-2 py-1.5 text-xs font-bold text-lavender-dark hover:bg-lavender hover:text-white transition-colors"
              >
                Demo Admin
              </button>
            </div>
          </div>

          <p className="text-center text-xs text-navy-muted">
            New to TravelSathi?{' '}
            <Link to="/register" className="font-bold text-coral hover:underline">
              Create an account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export const RegisterPage: React.FC = () => {
  const { register: registerUser, refreshUser } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [selectedInterests, setSelectedInterests] = useState<string[]>(['Nature', 'Beaches', 'Food and culture']);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<z.infer<typeof registerSchema>>({
    resolver: zodResolver(registerSchema),
    defaultValues: { role: 'TOURIST' },
  });

  const toggleInterest = (item: string) => {
    setSelectedInterests((prev) =>
      prev.includes(item) ? prev.filter((x) => x !== item) : [...prev, item]
    );
  };

  const onSubmit = async (values: z.infer<typeof registerSchema>) => {
    setSubmitting(true);
    try {
      const res = await registerUser({
        full_name: values.full_name,
        email: values.email,
        password: values.password,
        role: values.role,
      });
      if (selectedInterests.length > 0) {
        await api.put('/users/me', { preferences: { interests: selectedInterests } }).catch(() => {});
        await refreshUser();
      }
      showToast('Account created! Welcome to TravelSathi.', 'success');
      if (res.user.role === 'BUSINESS_OWNER') navigate('/dashboard/business');
      else navigate('/dashboard/tourist');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Registration failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-[84vh] bg-gradient-to-br from-coral-soft via-warmWhite to-lavender-soft flex items-center justify-center px-4 py-12">
      <Card className="max-w-lg w-full p-7 sm:p-8 space-y-5">
        <div className="text-center space-y-1">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-2xl bg-coral text-white">
            <Sparkles className="h-5 w-5" />
          </div>
          <h1 className="font-display text-2xl font-bold text-navy">Create Your TravelSathi Account</h1>
          <p className="text-sm text-navy-muted">Personalize your trips, save favourites, or list local experiences.</p>
        </div>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-navy-muted mb-1">Full Name</label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-2.5 h-4 w-4 text-skyBlue" />
              <input
                {...register('full_name')}
                placeholder="Aarav Deshmukh"
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite pl-9 pr-3 py-2 text-sm focus:border-coral focus:outline-none"
              />
            </div>
            {errors.full_name && <p className="mt-1 text-xs text-coral-dark">{errors.full_name.message}</p>}
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-muted mb-1">Email Address</label>
            <input
              {...register('email')}
              type="email"
              placeholder="you@example.com"
              className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm focus:border-coral focus:outline-none"
            />
            {errors.email && <p className="mt-1 text-xs text-coral-dark">{errors.email.message}</p>}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Password</label>
              <input
                {...register('password')}
                type="password"
                placeholder="Minimum 8 characters"
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm focus:border-coral focus:outline-none"
              />
              {errors.password && <p className="mt-1 text-xs text-coral-dark">{errors.password.message}</p>}
            </div>

            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Confirm Password</label>
              <input
                {...register('confirm_password')}
                type="password"
                placeholder="Re-enter password"
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm focus:border-coral focus:outline-none"
              />
              {errors.confirm_password && (
                <p className="mt-1 text-xs text-coral-dark">{errors.confirm_password.message}</p>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-muted mb-1">Account Type</label>
            <select
              {...register('role')}
              className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm focus:border-coral focus:outline-none"
            >
              <option value="TOURIST">Tourist (Plan Trips, Groups, Discover)</option>
              <option value="BUSINESS_OWNER">Business Owner (List Stays & Local Experiences)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-navy-muted mb-2">Travel Interests</label>
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_CHOICES.map((item) => {
                const active = selectedInterests.includes(item);
                return (
                  <button
                    type="button"
                    key={item}
                    onClick={() => toggleInterest(item)}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border transition-colors ${
                      active
                        ? 'bg-skyBlue text-white border-skyBlue'
                        : 'bg-warmWhite text-navy border-stone-200 hover:bg-skyBlue-soft'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-coral py-2.5 text-sm font-bold text-white hover:bg-coral-dark disabled:opacity-60 transition-colors"
          >
            {submitting ? 'Creating account...' : 'Create Account'}
          </button>
        </form>

        <p className="text-center text-xs text-navy-muted">
          Already registered?{' '}
          <Link to="/login" className="font-bold text-skyBlue-dark hover:underline">
            Sign in
          </Link>
        </p>
      </Card>
    </div>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { showToast } = useToast();
  const [email, setEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [devTokenHint, setDevTokenHint] = useState<string | null>(null);

  const requestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/forgot-password', { email });
      showToast(res.data.message, 'info');
      if (res.data.dev_reset_token) {
        setDevTokenHint(res.data.dev_reset_token);
        setResetToken(res.data.dev_reset_token);
      }
    } catch {
      showToast('Failed to initiate password reset.', 'error');
    }
  };

  const confirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await api.post('/auth/reset-password', { token: resetToken, new_password: newPassword });
      showToast(res.data.message, 'success');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Password reset failed.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14 space-y-6">
      <Card className="p-7 space-y-4">
        <h1 className="font-display text-2xl font-bold text-navy">Password Recovery</h1>
        <form onSubmit={requestReset} className="space-y-3">
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Registered email address"
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-2xl bg-coral py-2 text-sm font-bold text-white">
            Request Reset Token
          </button>
        </form>
        {devTokenHint && (
          <div className="rounded-2xl bg-warmOrange-soft border border-warmOrange/30 p-3 text-xs text-navy">
            Development reset token generated automatically below.
          </div>
        )}
        <form onSubmit={confirmReset} className="space-y-3 pt-4 border-t border-stone-200">
          <input
            required
            value={resetToken}
            onChange={(e) => setResetToken(e.target.value)}
            placeholder="Reset token"
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
          />
          <input
            type="password"
            required
            minLength={8}
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            placeholder="New password (min 8 chars)"
            className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-2xl bg-skyBlue py-2 text-sm font-bold text-white">
            Reset Password
          </button>
        </form>
      </Card>
    </div>
  );
};

export const ProfilePage: React.FC = () => {
  const { user, refreshUser } = useAuth();
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [city, setCity] = useState(user?.profile?.city || '');
  const [phone, setPhone] = useState(user?.profile?.phone || '');
  const [bio, setBio] = useState(user?.profile?.bio || '');
  const [interestsText, setInterestsText] = useState((user?.preferences?.interests || []).join(', '));
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.put('/users/me', {
        full_name: fullName,
        profile: { city, phone, bio },
        preferences: {
          interests: interestsText
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean),
        },
      });
      await refreshUser();
      showToast('Profile and travel preferences saved.', 'success');
    } catch {
      showToast('Could not update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    try {
      await api.post('/users/me/avatar', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      await refreshUser();
      showToast('Profile photo updated!', 'success');
    } catch (err: any) {
      showToast(err?.response?.data?.detail || 'Upload failed.', 'error');
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-10 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-navy">Profile & Preferences</h1>
          <p className="text-sm text-navy-muted">{user?.email}</p>
        </div>
        <Badge variant="coral">{user?.role}</Badge>
      </div>

      <Card className="p-6 space-y-6">
        <div className="flex items-center gap-4">
          <div className="h-16 w-16 rounded-full bg-coral-soft flex items-center justify-center overflow-hidden border border-coral/30">
            {user?.profile?.avatar_url ? (
              <img
                src={`http://localhost:8000${user.profile.avatar_url}`}
                alt={user.full_name}
                className="h-full w-full object-cover"
              />
            ) : (
              <UserIcon className="h-7 w-7 text-coral" />
            )}
          </div>
          <label className="cursor-pointer inline-flex items-center gap-2 rounded-2xl border border-stone-200 bg-warmWhite px-4 py-2 text-xs font-bold text-navy hover:bg-skyBlue-soft">
            <Upload className="h-4 w-4 text-skyBlue" />
            Upload Photo
            <input type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={handleAvatarUpload} />
          </label>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Full Name</label>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Home City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Phone</label>
              <input
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-navy-muted mb-1">Travel Interests (comma-separated)</label>
              <input
                value={interestsText}
                onChange={(e) => setInterestsText(e.target.value)}
                className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-bold text-navy-muted mb-1">Bio</label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              className="w-full rounded-2xl border border-stone-200 bg-warmWhite px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="rounded-2xl bg-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-coral-dark"
          >
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </form>
      </Card>
    </div>
  );
};
