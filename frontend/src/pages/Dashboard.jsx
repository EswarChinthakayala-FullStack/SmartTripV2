import React, { useState, useEffect, useContext } from 'react';
import { Link } from 'react-router-dom';
import {
  Plus, MapPin, Calendar, Loader2, DollarSign,
  Shield, Cloud, ShoppingBag, ArrowRight, LayoutDashboard,
  Compass, Map, Sparkles, Bot, BarChart3
} from 'lucide-react';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { cn } from "@/lib/utils";

const quickActions = [
  { to: '/planner',   icon: Map,       label: 'Trip Planner', desc: 'Plan a new trip' },
  { to: '/assistant', icon: Bot,       label: 'AI Assistant', desc: 'Chat with AI' },
  { to: '/explore',   icon: Compass,   label: 'Explore',      desc: 'Discover places' },
  { to: '/weather',   icon: Cloud,     label: 'Weather',      desc: 'Check conditions' },
  { to: '/safety',    icon: Shield,    label: 'Safety',       desc: 'Emergency info' },
  { to: '/analytics', icon: BarChart3, label: 'Analytics',    desc: 'Spending trends' },
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'morning';
  if (h < 17) return 'afternoon';
  return 'evening';
}

/* ── Skeleton card ── */
const SkeletonCard = () => (
  <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden animate-pulse">
    <div className="h-44 bg-black/[0.04] dark:bg-white/[0.04]" />
    <div className="p-5 space-y-3">
      <div className="h-3 w-2/3 rounded-lg bg-black/[0.04] dark:bg-white/[0.04]" />
      <div className="h-3 w-1/2 rounded-lg bg-black/[0.04] dark:bg-white/[0.04]" />
      <div className="h-8 w-full rounded-xl bg-black/[0.04] dark:bg-white/[0.04] mt-4" />
    </div>
  </div>
);

/* ── Trip card ── */
const TripCard = ({ trip }) => {
  const [imageUrl, setImageUrl] = useState('');
  const [imgLoading, setImgLoading] = useState(true);

  useEffect(() => {
    // If trip has stored cover_image JSON, parse it
    if (trip.cover_image) {
      try {
          const images = JSON.parse(trip.cover_image);
          if (Array.isArray(images) && images.length > 0) {
            const first = images[0];
            setImageUrl(typeof first === 'object' && first !== null ? (first.url || first.thumb_url) : first);
            setImgLoading(false);
            return;
          }
      } catch (e) {
        console.error("Error parsing cover_image:", e);
      }
    }

    const fetchImg = async () => {
      const timer = setTimeout(() => setImgLoading(false), 5000);
      try {
        const cleanDest = trip.destination.split(',')[0].trim();
        const { data } = await api.get(`/ai/city-image/${encodeURIComponent(cleanDest)}`);
        const firstImg = data?.images?.[0]?.url || 
          `https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=800&auto=format&fit=crop&sig=${cleanDest.length}`;
        setImageUrl(firstImg);
      } catch {
        setImageUrl('https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=800&auto=format&fit=crop');
      } finally {
        clearTimeout(timer);
        setImgLoading(false);
      }
    };
    fetchImg();
  }, [trip.destination, trip.cover_image]);

  const tripActions = [
    { to: `/assistant/${trip.trip_id}`, icon: Bot,         label: 'AI Chat' },
    { to: `/bookings/${trip.trip_id}`,  icon: ShoppingBag, label: 'Bookings' },
    { to: `/weather/${trip.trip_id}`,   icon: Cloud,       label: 'Weather' },
    { to: `/expenses/${trip.trip_id}`,  icon: DollarSign,  label: 'Expenses' },
  ];

  return (
    <div className="group rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden hover:border-[#d97757]/25 hover:shadow-[0_4px_24px_rgba(217,119,87,0.09)] dark:hover:shadow-[0_4px_24px_rgba(217,119,87,0.07)] transition-all duration-300">

      {/* Image */}
      <div className="h-44 relative bg-black/[0.04] dark:bg-white/[0.04] overflow-hidden">
        {imgLoading ? (
          <div className="absolute inset-0 flex items-center justify-center">
            <Loader2 className="w-5 h-5 text-[#7c7269] dark:text-[#8a8278] animate-spin" />
          </div>
        ) : (
          <img
            src={imageUrl}
            alt={trip.destination}
            onError={(e) => {
              e.target.onerror = null;
              e.target.src = "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?q=80&w=800&auto=format&fit=crop";
            }}
            className="object-cover w-full h-full opacity-90 group-hover:opacity-100 group-hover:scale-[1.03] transition-all duration-500"
          />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />

        {/* Status pill */}
        <div className="absolute top-3 right-3">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/20 text-emerald-400 border border-emerald-500/25 backdrop-blur-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Active
          </span>
        </div>

        {/* Destination label */}
        <div className="absolute bottom-3 left-4 right-4">
          <h3 className="text-[15px] font-semibold text-white drop-shadow-md truncate">
            {trip.destination}
          </h3>
        </div>
      </div>

      {/* Body */}
      <div className="p-4 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex flex-col">
            <span className="text-[10px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-wider mb-0.5">Actual Spent</span>
            <span className="text-[16px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
              ₹{parseFloat(trip.actual_spent || 0).toLocaleString()}
            </span>
          </div>
          <div className="flex flex-col items-end">
            <span className="text-[10px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-wider mb-0.5">Total Trip Cost</span>
            <span className="text-[16px] font-bold text-[#d97757]">
              ₹{parseFloat(trip.actual_cost || 0).toLocaleString()}
            </span>
          </div>
        </div>

        {/* Progress bar */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-medium text-[#7c7269] dark:text-[#8a8278]">Itinerary Progress</span>
            <span className="font-bold text-[#1a1816] dark:text-[#f0ede6]">{ Math.round((trip.actual_spent / trip.actual_cost) * 100) || 0}%</span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-black/[0.04] dark:bg-white/[0.04] overflow-hidden border border-black/[0.05] dark:border-white/[0.05]">
            <div 
              className="h-full bg-emerald-500 rounded-full transition-all duration-700 ease-out"
              style={{ width: `${ Math.round((trip.actual_spent / trip.actual_cost) * 100) || 0}%` }}
            />
          </div>
        </div>




        {/* Quick action icons */}
        <div className="grid grid-cols-4 gap-1 pt-2 border-t border-black/[0.05] dark:border-white/[0.05]">
          {tripActions.map((item, idx) => (
            <Link
              key={idx}
              to={item.to}                                
              title={item.label}
              className="group/btn flex flex-col items-center gap-1 py-2 rounded-lg text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.05] dark:hover:bg-white/[0.05] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150"
            >
              <item.icon className="w-3.5 h-3.5 transition-all duration-200 group-hover/btn:scale-110 group-hover/btn:-translate-y-0.5" />
              <span className="text-[9px] font-medium">{item.label}</span>
            </Link>
          ))}
        </div>
      </div>

      {/* Footer CTA */}
      <div className="px-4 pb-4">
        <Link
          to={`/itinerary/${trip.trip_id}`}
          className="group/cta flex items-center justify-between w-full px-3.5 py-2.5 rounded-xl text-[12px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:bg-[#d97757] hover:text-white hover:border-[#d97757] transition-all duration-200"
        >
          View itinerary
          <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover/cta:translate-x-0.5" />
        </Link>
      </div>
    </div>
  );
};

/* ── Empty state ── */
const EmptyState = () => (
  <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl border border-dashed border-black/[0.09] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18]">
    <div className="w-14 h-14 rounded-2xl bg-[#d97757]/10 flex items-center justify-center mb-5">
      <MapPin className="w-6 h-6 text-[#d97757]" />
    </div>
    <h3 className="text-[15px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1.5">
      No trips yet
    </h3>
    <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] max-w-xs leading-relaxed mb-6">
      Start planning your first trip and let AI handle the details — flights, hotels, itinerary and more.
    </p>
    <Link
      to="/planner"
      className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px transition-all duration-150"
    >
      <Sparkles className="w-4 h-4" />
      Plan my first trip
    </Link>
  </div>
);

/* ══════════════════════════════════════════
   DASHBOARD
══════════════════════════════════════════ */
const Dashboard = () => {
  const { user } = useContext(AuthContext);
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTrips = async () => {
      try {
       // --- MOCK LOGIC FOR FRONTEND DEV ---
        // Provide dummy data for previewing the inner page design
        // const dummyTrips = [
        //   {
        //     trip_id: '1',
        //     destination: 'Tokyo, Japan',
        //     start_date: new Date().toISOString(),
        //     budget: 150000,
        //   },
        //   {
        //     trip_id: '2',
        //     destination: 'Paris, France',
        //     start_date: new Date(Date.now() + 86400000 * 30).toISOString(),
        //     budget: 250000,
        //   }
        // ];
        // setTrips(dummyTrips);

        
        // --- ACTUAL BACKEND LOGIC ---
        const { data } = await api.get('/trip/user/all');
        setTrips(data.trips);
        
      } catch (error) {
        console.error('Error fetching trips:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchTrips();
  }, []);

  const firstName = user?.name?.split(' ')[0] || 'Traveler';

  return (
    <div className="space-y-10 pb-20 animate-in fade-in slide-in-from-bottom-2 duration-500">

      {/* ── Welcome header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="space-y-1">
          <p className="text-[12px] font-medium text-[#7c7269] dark:text-[#8a8278]">
            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Good {getGreeting()}, {firstName} 👋
          </h1>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">
            {trips.length > 0
              ? `You have ${trips.length} trip${trips.length > 1 ? 's' : ''} planned.`
              : 'Ready to plan your next adventure?'}
          </p>
        </div>

        <Link
          to="/planner"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0 transition-all duration-150 self-start sm:self-auto whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          New trip
        </Link>
      </div>

      {/* ── Quick actions ── */}
      <div className="space-y-3">
        <h2 className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
          Quick access
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
          {quickActions.map((action) => (
            <Link
              key={action.to}
              to={action.to}
              className="group flex flex-col gap-2.5 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] hover:border-[#d97757]/25 hover:shadow-[0_2px_16px_rgba(217,119,87,0.08)] transition-all duration-200"
            >
              <div className="w-8 h-8 rounded-xl bg-[#d97757]/10 dark:bg-[#d97757]/15 flex items-center justify-center group-hover:scale-110 transition-transform duration-200">
                <action.icon className="w-4 h-4 text-[#d97757]" />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-snug">
                  {action.label}
                </p>
                <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">{action.desc}</p>
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* ── Trips grid ── */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest flex items-center gap-2">
            <LayoutDashboard className="w-3.5 h-3.5" />
            Your trips
          </h2>
          {trips.length > 0 && (
            <span className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] px-2.5 py-0.5 rounded-full border border-black/[0.07] dark:border-white/[0.06]">
              {trips.length} total
            </span>
          )}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map(i => <SkeletonCard key={i} />)}
          </div>
        ) : trips.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {trips.map(trip => (
              <TripCard key={trip.trip_id} trip={trip} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Dashboard;