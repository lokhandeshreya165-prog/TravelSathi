import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Compass,
  Menu,
  X,
  Sparkles,
  LogOut,
  User,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';

const publicNavLinks = [
  { to: '/', label: 'Home' },
  { to: '/explore', label: 'Explore' },
  { to: '/discover', label: 'Destinations' },
  { to: '/hidden-gems', label: 'Hidden Gems' },
  { to: '/hotels', label: 'Hotels' },
  { to: '/marketplace', label: 'Local Experiences' },
  { to: '/about', label: 'About Us' },
  { to: '/contact', label: 'Contact' },
];

export const Navbar: React.FC = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const dashboardPath =
    user?.role === 'ADMIN'
      ? '/dashboard/admin'
      : user?.role === 'BUSINESS_OWNER'
      ? '/dashboard/business'
      : '/dashboard/tourist';

  const handleLogout = async () => {
    await logout();
    navigate('/');
    setOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-warmWhite/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2.5 group">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-coral text-white shadow-sm group-hover:bg-coral-dark transition-colors">
            <Compass className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-bold tracking-tight text-navy">
            Travel<span className="text-coral">Sathi</span>
          </span>
        </Link>

        <nav className="hidden xl:flex items-center gap-1">
          {publicNavLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                `rounded-xl px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-coral text-white shadow-sm'
                    : 'text-navy hover:bg-coral-soft/60 hover:text-coral-dark'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden xl:flex items-center gap-2.5">
          {user ? (
            <>
              <Link
                to="/planner"
                className="inline-flex items-center gap-1.5 rounded-xl bg-warmOrange px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-warmOrange-dark transition-colors"
              >
                <Sparkles className="h-3.5 w-3.5" /> AI Planner
              </Link>
              <Link
                to={dashboardPath}
                className="inline-flex items-center gap-1.5 rounded-xl bg-skyBlue-soft px-3 py-2 text-xs font-bold text-skyBlue-dark hover:bg-skyBlue/20 transition-colors"
              >
                <LayoutDashboard className="h-4 w-4" /> Dashboard
              </Link>
              <Link
                to="/profile"
                className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-navy hover:border-coral/40"
              >
                <User className="h-4 w-4 text-coral" />
                <span className="max-w-[96px] truncate">{user.full_name.split(' ')[0]}</span>
              </Link>
              <button
                onClick={handleLogout}
                title="Logout"
                className="rounded-xl p-2 text-navy-muted hover:bg-coral-soft hover:text-coral-dark"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </>
          ) : (
            <>
              <Link
                to="/login"
                className="rounded-xl px-4 py-2 text-sm font-semibold text-navy hover:bg-skyBlue-soft hover:text-skyBlue-dark transition-colors"
              >
                Login
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 rounded-xl bg-coral px-4 py-2 text-sm font-bold text-white shadow-sm hover:bg-coral-dark transition-colors"
              >
                <Sparkles className="h-4 w-4" />
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          onClick={() => setOpen((v) => !v)}
          className="xl:hidden rounded-xl border border-stone-200 bg-white p-2 text-navy"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open && (
        <div className="xl:hidden border-t border-stone-200 bg-white px-4 py-4 space-y-3">
          <div className="grid grid-cols-2 gap-2">
            {publicNavLinks.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setOpen(false)}
                className={({ isActive }) =>
                  `rounded-xl px-3 py-2 text-sm font-medium ${
                    isActive ? 'bg-coral text-white' : 'bg-warmWhite text-navy'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <NavLink
              to="/planner"
              onClick={() => setOpen(false)}
              className="rounded-xl bg-warmOrange-soft px-3 py-2 text-sm font-semibold text-warmOrange-dark"
            >
              AI Trip Planner
            </NavLink>
            <NavLink
              to="/safety"
              onClick={() => setOpen(false)}
              className="rounded-xl bg-coral-soft px-3 py-2 text-sm font-semibold text-coral-dark"
            >
              Safety SOS
            </NavLink>
          </div>
          <div className="pt-3 border-t border-stone-200 flex items-center justify-between gap-2">
            {user ? (
              <>
                <Link
                  to={dashboardPath}
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center rounded-xl bg-skyBlue py-2 text-sm font-bold text-white"
                >
                  Dashboard
                </Link>
                <button
                  onClick={handleLogout}
                  className="rounded-xl border border-stone-200 px-4 py-2 text-sm font-semibold text-coral-dark"
                >
                  Logout
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/login"
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center rounded-xl border border-stone-200 py-2 text-sm font-semibold text-navy"
                >
                  Login
                </Link>
                <Link
                  to="/register"
                  onClick={() => setOpen(false)}
                  className="flex-1 text-center rounded-xl bg-coral py-2 text-sm font-bold text-white"
                >
                  Sign Up
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};
