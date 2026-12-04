import React from 'react';
import { Link } from 'react-router-dom';
import { Compass, Heart, ShieldCheck } from 'lucide-react';

export const Footer: React.FC = () => (
  <footer className="border-t border-stone-200 bg-navy text-stone-200 mt-16">
    <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-coral text-white">
              <Compass className="h-5 w-5" />
            </div>
            <span className="font-display text-xl font-bold text-white">
              Travel<span className="text-warmOrange">Sathi</span>
            </span>
          </div>
          <p className="text-sm text-stone-300 leading-relaxed">
            Your cheerful, intelligent AI travel companion for discovering destinations, hidden gems,
            local experiences, and realistic day-by-day itineraries.
          </p>
          <div className="flex items-center gap-1.5 text-xs text-warmOrange">
            <Heart className="h-4 w-4 fill-warmOrange" />
            <span>Crafted for Joyful & Responsible Exploration</span>
          </div>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3">Smart Planning</h4>
          <ul className="space-y-2 text-sm text-stone-300">
            <li><Link to="/planner" className="hover:text-warmOrange">AI Trip Planner</Link></li>
            <li><Link to="/recommendations" className="hover:text-warmOrange">ML Destination Finder</Link></li>
            <li><Link to="/budget" className="hover:text-warmOrange">Smart Budget Estimator</Link></li>
            <li><Link to="/groups" className="hover:text-warmOrange">Group Trip Planner</Link></li>
            <li><Link to="/assistant" className="hover:text-warmOrange">AI Travel Assistant</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3">Explore Ecosystem</h4>
          <ul className="space-y-2 text-sm text-stone-300">
            <li><Link to="/explore" className="hover:text-skyBlue">Guest Explore Dashboard</Link></li>
            <li><Link to="/discover" className="hover:text-skyBlue">Destinations</Link></li>
            <li><Link to="/hidden-gems" className="hover:text-skyBlue">Hidden Gems</Link></li>
            <li><Link to="/hotels" className="hover:text-skyBlue">Hotels & Homestays</Link></li>
            <li><Link to="/marketplace" className="hover:text-skyBlue">Local Experiences</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-bold text-white mb-3">Company & Safety</h4>
          <ul className="space-y-2 text-sm text-stone-300">
            <li><Link to="/about" className="hover:text-coral">About Us</Link></li>
            <li><Link to="/contact" className="hover:text-coral">Contact</Link></li>
            <li><Link to="/safety" className="hover:text-coral">Travel Safety & SOS</Link></li>
            <li><Link to="/weather" className="hover:text-coral">Weather Advisor</Link></li>
            <li><Link to="/sustainability" className="hover:text-coral">Eco Travel Hub</Link></li>
          </ul>
          <div className="mt-4 flex items-start gap-2 rounded-2xl bg-navy-light p-3 text-xs text-stone-300">
            <ShieldCheck className="h-4 w-4 shrink-0 text-skyBlue mt-0.5" />
            <span>Sample listings & estimated costs are clearly labelled for transparent trip planning.</span>
          </div>
        </div>
      </div>

      <div className="mt-10 border-t border-navy-light pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-stone-400">
        <p>© {new Date().getFullYear()} TravelSathi Smart Tourism Ecosystem.</p>
        <p>React • FastAPI • PostgreSQL/PostGIS • Scikit-Learn • Gemini AI</p>
      </div>
    </div>
  </footer>
);
