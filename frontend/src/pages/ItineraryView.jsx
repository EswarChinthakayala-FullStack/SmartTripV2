import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import {
  MapPin, Clock, DollarSign, Bot,
  Calendar, Sparkles, Plane, Hotel,
  Bus, Train, Navigation, ShoppingBag,
  ShieldAlert, Trash2, X, ExternalLink, Plus,
  ChevronRight, Droplets, Wind, Thermometer, Info,
  Timer, Tag, Sunrise, Sunset, Activity, Cloud, Waves, Users,
  Check, Loader2,
  CheckCircle,
  CheckCircle2,Star,User
} from 'lucide-react';
import api from '../api';
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Map, MapMarker, MarkerContent, MarkerPopup, MapControls } from "@/components/ui/map";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import ReactMarkdown from 'react-markdown';
import PlaceDetailsView from '../components/PlaceDetailsView';
import Logo from '../components/Logo';

// ─── Design tokens ────────────────────────────────────────────────────────────
const C = {
  bg:       '#fffdf5',
  card:     'bg-white dark:bg-[#1c1b18]',
  border:   'border-black/[0.07] dark:border-white/[0.06]',
  divider:  'border-black/[0.05] dark:border-white/[0.04]',
  muted:    'bg-[#faf8f0] dark:bg-[#141312]',
  accent:   '#d97757',
  textPri:  'text-[#1a1816] dark:text-[#f0ede6]',
  textMut:  'text-[#7c7269] dark:text-[#8a8278]',
};

const inputCls = cn(
  'w-full h-10 px-3.5 rounded-lg text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/50 dark:placeholder:text-[#8a8278]/50',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
  'transition-all duration-150'
);

const labelCls = 'block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6] mb-1.5';

// ─── Typing Text ──────────────────────────────────────────────────────────────
const TypingText = ({ text }) => {
  const [displayed, setDisplayed] = useState('');
  useEffect(() => {
    if (!text) return;
    let i = 0;
    const iv = setInterval(() => { setDisplayed(text.slice(0, i)); i++; if (i > text.length) clearInterval(iv); }, 10);
    return () => clearInterval(iv);
  }, [text]);
  return <p className="whitespace-pre-wrap">{displayed}</p>;
};

// ─── Review Modal ─────────────────────────────────────────────────────────────
// ─── Review Modal ─────────────────────────────────────────────────────────────
const ReviewModal = ({ isOpen, onClose, tripId, onSuccess }) => {
  const [rating,  setRating]  = useState(5);
  const [hover,   setHover]   = useState(null);
  const [text,    setText]    = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setLoading(true);
    try {
      await api.post('/review', { trip_id: tripId, satisfaction_rate: rating, review_text: text });
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const ratingLabels = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Great', 5: 'Excellent' };
  const activeRating = hover ?? rating;

  if (!isOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-5 animate-in fade-in duration-200"
      style={{ background: 'rgba(26,24,22,0.72)', backdropFilter: 'blur(16px) saturate(1.3)' }}
      onClick={onClose}
    >
      <div
        className={cn(
          'w-full max-w-md rounded-2xl border overflow-hidden',
          'bg-white dark:bg-[#1c1b18]',
          'border-black/[0.07] dark:border-white/[0.06]',
          'shadow-[0_20px_60px_rgba(0,0,0,0.15)]',
          'animate-in zoom-in-95 slide-in-from-bottom-3 duration-200'
        )}
        onClick={e => e.stopPropagation()}
      >
        {/* Orange top accent */}
        <div className="h-px w-full bg-gradient-to-r from-transparent via-[#d97757] to-transparent" />

        {/* Header */}
        <div className="px-6 pt-6 pb-5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4 text-[#d97757]" />
            </div>
            <div>
              <h2 className="text-[16px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-tight">
                How was your plan?
              </h2>
              <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] mt-0.5">
                Your feedback trains our AI for better trips.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className={cn(
              'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
              'bg-[#faf8f0] dark:bg-[#141312]',
              'border border-black/[0.07] dark:border-white/[0.06]',
              'text-[#7c7269] hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
              'transition-all duration-150'
            )}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 space-y-5">

          {/* Star rating */}
          <div className="space-y-2.5">
            <label className="block text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
              Rating
            </label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map(star => (
                <button
                  key={star}
                  onClick={() => setRating(star)}
                  onMouseEnter={() => setHover(star)}
                  onMouseLeave={() => setHover(null)}
                  className="transition-transform active:scale-90 hover:scale-110 duration-150"
                >
                  <Star className={cn(
                    'w-7 h-7 transition-colors duration-100',
                    star <= activeRating
                      ? 'fill-[#d97757] text-[#d97757]'
                      : 'fill-black/[0.06] dark:fill-white/[0.07] text-transparent'
                  )} />
                </button>
              ))}
              <span className="ml-1 text-[13px] font-semibold text-[#d97757]">
                {ratingLabels[activeRating]}
              </span>
            </div>
          </div>

          {/* Text area */}
          <div className="space-y-1.5">
            <label className="block text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
              Your thoughts <span className="normal-case tracking-normal opacity-60">(optional)</span>
            </label>
            <textarea
              value={text}
              onChange={e => setText(e.target.value)}
              placeholder="What did you like or what could be better…"
              rows={4}
              className={cn(
                'w-full px-3.5 py-3 rounded-xl text-[13px] resize-none leading-relaxed',
                'bg-[#faf8f0] dark:bg-[#141312]',
                'border border-black/[0.09] dark:border-white/[0.08]',
                'text-[#1a1816] dark:text-[#f0ede6]',
                'placeholder:text-[#7c7269]/50 dark:placeholder:text-[#8a8278]/50',
                'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
                'transition-all duration-150'
              )}
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 pt-1 flex gap-2.5">
          <button
            onClick={onClose}
            className={cn(
              'flex-1 h-10 rounded-xl text-[13px] font-medium transition-all duration-150',
              'bg-[#faf8f0] dark:bg-[#141312]',
              'border border-black/[0.07] dark:border-white/[0.06]',
              'text-[#7c7269] dark:text-[#8a8278]',
              'hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
            )}
          >
            Skip
          </button>
          <button
            onClick={handleSubmit}
            disabled={loading}
            className={cn(
              'flex-1 h-10 rounded-xl text-[13px] font-semibold',
              'text-white bg-[#d97757]',
              'shadow-[0_2px_12px_rgba(217,119,87,0.28)]',
              'hover:shadow-[0_4px_20px_rgba(217,119,87,0.38)] hover:-translate-y-px active:translate-y-0',
              'disabled:opacity-50 disabled:pointer-events-none',
              'transition-all duration-150',
              'flex items-center justify-center gap-2'
            )}
          >
            {loading
              ? <><Loader2 className="w-4 h-4 animate-spin" />Submitting…</>
              : <><Check className="w-3.5 h-3.5" />Submit review</>
            }
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
// ─── Type icons ───────────────────────────────────────────────────────────────
const typeIcon = { flight: Plane, hotel: Hotel, bus: Bus, train: Train, local_transport: Navigation };

// ─── Section header ───────────────────────────────────────────────────────────
const SectionHeader = ({ icon: Icon, label, action }) => (
  <div className={cn('px-5 py-3 border-b flex items-center justify-between bg-black/[0.01] dark:bg-white/[0.01]', C.divider)}>
    <div className="flex items-center gap-2.5">
      <div className="w-6 h-6 rounded-md bg-[#d97757]/10 flex items-center justify-center">
        <Icon className="w-3 h-3 text-[#d97757]" />
      </div>
      <span className={cn('text-[10px] font-bold uppercase tracking-[0.1em]', C.textMut)}>{label}</span>
    </div>
    {action}
  </div>
);

// ─── Activity row ─────────────────────────────────────────────────────────────
const ActivityRow = ({ activity, dayNum, aIdx, onToggle, onRemove, onNoteBlur, onImageClick, onMapClick = () => {} }) => (
  <div className={cn(
    'group flex gap-4 py-4 border-b last:border-0 transition-all',
    C.divider,
    activity.completed && 'opacity-40'
  )}>
    {/* Time & Segment */}
    <div className="flex flex-col items-center gap-1.5 shrink-0 w-14">
      <p className={cn('text-[12px] font-bold tracking-tight', C.textPri)}>
        {activity.time?.substring(0, 5)}
      </p>
      <div className={cn(
        'w-px h-8', 
        activity.completed ? 'bg-[#d97757]/30' : 'bg-black/[0.08] dark:bg-white/[0.08]'
      )} />
      <div className={cn(
        'text-[14px] flex items-center justify-center p-1.5 rounded-lg border',
        'bg-white dark:bg-[#1c1b18]', C.border,
        !activity.completed && 'shadow-sm'
      )}>
        {activity.label?.split(' ')[0] || '📍'}
      </div>
    </div>

    {/* Content */}
    <div className="flex-1 min-w-0 space-y-2">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-1">
            {activity.category && (
              <span className="text-[9px] font-bold uppercase tracking-wider text-[#d97757] bg-[#d97757]/10 px-1.5 py-0.5 rounded">
                {activity.category}
              </span>
            )}
            {activity.kind && (
              <span className={cn('text-[10px] flex items-center gap-1 opacity-70', C.textMut)}>
                {activity.kind}
              </span>
            )}
          </div>
          <p className={cn(
            'font-bold text-[15px] leading-tight tracking-tight mt-0.5',
            C.textPri,
            activity.completed && 'line-through opacity-40'
          )}>
            {activity.name}
          </p>
          
          <div className="flex items-center gap-3.5 mt-2 flex-wrap">
            {activity.duration && (
              <span className={cn('text-[11px] flex items-center gap-1', C.textMut)}>
                <Timer className="w-3 h-3" />{activity.duration}
              </span>
            )}
            {activity.location && (
              <span className={cn('text-[11px] flex items-center gap-1 truncate max-w-[150px]', C.textMut)}>
                <MapPin className="w-3 h-3 shrink-0" />{activity.location}
              </span>
            )}
            {activity.dist_km > 0 && (
              <span className={cn('text-[11px] flex items-center gap-1', C.textMut)}>
                <Navigation className="w-3 h-3" />{activity.dist_km.toFixed(1)}km away
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 w-full sm:w-auto mt-2 sm:mt-0">
           {activity.cost > 0 && (
            <span className={cn(
              'text-[12px] font-bold px-2 py-0.5 rounded-lg',
              'bg-[#d97757]/10 text-[#d97757]'
            )}>
              ₹{activity.cost}
            </span>
          )}
          <div className="flex gap-1 shadow-sm rounded-lg bg-black/[0.02] dark:bg-white/[0.02] p-0.5">
            {activity.name && (
              <button 
                onClick={() => onMapClick(activity)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-[#d97757] hover:bg-[#d97757]/10 transition-all"
                title="Explore Place Details"
              >
                <MapPin className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              onClick={() => onRemove(dayNum, aIdx)}
              className="w-7 h-7 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-red-500/10 hover:text-red-500 transition-all"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Image & Notes */}
      <div className="flex gap-3">
        {activity.image && (
          <div 
            onClick={() => onImageClick(activity.image)}
            className={cn('w-12 h-12 rounded-lg overflow-hidden shrink-0 border cursor-zoom-in hover:scale-105 active:scale-95 transition-all shadow-sm', C.border)}
          >
            <img src={activity.image} alt={activity.name}
              className="w-full h-full object-cover grayscale opacity-80 hover:grayscale-0 hover:opacity-100 transition-all shadow-inner" />
          </div>
        )}
        <div className="flex-1 min-w-0">
          <textarea
            defaultValue={activity.notes || ''}
            onBlur={(e) => onNoteBlur(dayNum, aIdx, e.target.value)}
            placeholder="No notes yet..."
            rows={1}
            className={cn(
              'w-full text-[11px] bg-transparent border-none outline-none resize-none pt-0.5',
              'placeholder:text-[#7c7269]/40 dark:placeholder:text-[#8a8278]/40 italic',
              C.textMut,
              'focus:text-[#1a1816] dark:focus:text-[#f0ede6] transition-colors h-auto'
            )}
          />
          {activity.tags && activity.tags.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-1.5 opacity-60">
              {activity.tags.slice(0, 3).map((t, idx) => (
                <span key={idx} className="text-[9px] bg-black/[0.04] dark:bg-white/[0.04] px-1.5 py-0.5 rounded">
                  #{t}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>

    {/* Completion button */}
    <button
      onClick={() => onToggle(dayNum, aIdx)}
      className={cn(
        'mt-1 w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-all duration-300',
        activity.completed
          ? 'bg-orange-500 border-orange-500 scale-100 shadow-sm'
          : 'border-black/10 dark:border-white/10 hover:border-orange-500/50 hover:bg-orange-500/5'
      )}
    >
      {activity.completed && <CheckCircle2 className="w-3.5 h-3.5 text-white animate-in zoom-in duration-500 stroke-[3px]" />}
    </button>
  </div>
);

// ─── Weather stat chip ────────────────────────────────────────────────────────
const WeatherStat = ({ icon: Icon, label, value }) => (
  <div className={cn(
    'flex items-center gap-4 px-5 py-4 rounded-[20px] border transition-all duration-300',
    'bg-white dark:bg-[#1c1b18] hover:shadow-sm active:scale-[0.98]', C.border
  )}>
    <div className="w-11 h-11 rounded-2xl bg-[#d97757]/[0.06] flex items-center justify-center shrink-0">
      <Icon className="w-5 h-5 text-[#d97757]" />
    </div>
    <div className="min-w-0">
      <p className={cn('text-[10px] font-bold uppercase tracking-[0.1em] opacity-50 mb-0.5', C.textMut)}>{label}</p>
      <p className={cn('text-[17px] font-bold tracking-tight leading-tight', C.textPri)}>{value}</p>
    </div>
  </div>
);

// ═════════════════════════════════════════════════════════════════════════════
//  MAIN COMPONENT
// ═════════════════════════════════════════════════════════════════════════════
const ItineraryView = () => {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [showReview, setShowReview] = useState(false);
  const [reviewedAcrossSession, setReviewedAcrossSession] = useState(false);

  const [trip, setTrip] = useState(null);
  const [itinerary, setItinerary] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [expenses, setExpenses] = useState([]);
  const [weather, setWeather] = useState(null);
  const [budgetSuggestion, setBudgetSuggestion] = useState(null);
  const [selectedPlaces, setSelectedPlaces] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hotels, setHotels] = useState([]);
  const [suggestions, setSuggestions] = useState([]);
  const [discoveredSights, setDiscoveredSights] = useState([]);
  const [discoveringSights, setDiscoveringSights] = useState(false);
  const [customActivity, setCustomActivity] = useState({ day: 1, name: '', location: '', time: '12:00', cost: 0 });
  const [addingActivity, setAddingActivity] = useState(false);
  const [proPlan, setProPlan] = useState(null);
  const [proPlanLoading, setProPlanLoading] = useState(false);
  const [proPlanDay, setProPlanDay] = useState(null);
  const [proPlanLogs, setProPlanLogs] = useState([]);
  const [currentLogIndex, setCurrentLogIndex] = useState(0);
  const [savedProPlans, setSavedProPlans] = useState({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [expandedImage, setExpandedImage] = useState(null);
  const [reorganizingDay, setReorganizingDay] = useState(null);
  const [selectedGalleryImage, setSelectedGalleryImage] = useState(null);
  const [isEditingBudget, setIsEditingBudget] = useState(false);
  const [tempBudget, setTempBudget] = useState('');
  const [showNarratives, setShowNarratives] = useState({});
  const [placeForDetails, setPlaceForDetails] = useState(null);

  const [galleryImages, setGalleryImages] = useState([]);
  
  useEffect(() => {
    // Initial load from trip data
    if (trip?.cover_image) {
      try {
        const parsed = JSON.parse(trip.cover_image);
        setGalleryImages((Array.isArray(parsed) ? parsed : []).map(img => 
          typeof img === 'string' ? { url: img, thumb_url: img, title: trip.destination, source: 'travel' } : img
        ));
      } catch (e) { console.error("Gallery parse error:", e); }
    }

    // technique used in ChatAssistant: Fetch fresh real images if gallery is thin
    const fetchMore = async () => {
      try {
        const clean = trip.destination.split(',')[0].trim();
        const { data } = await api.get(`/ai/city-image/${encodeURIComponent(clean)}`);
        if (data?.images?.length > 0) {
           setGalleryImages(prev => {
             const existingUrls = new Set(prev.map(img => img.url));
             const newOnes = data.images.filter(img => !existingUrls.has(img.url));
             return [...prev, ...newOnes].slice(0, 10);
           });
        }
      } catch (e) { console.warn("Failed to fetch fresh gallery images:", e); }
    };
    
    if (trip?.destination) fetchMore();
  }, [trip?.trip_id, trip?.destination, trip?.cover_image]);

  const gallImages = galleryImages;


  const synthesisLogs = [
    "Connecting to destination data sources…",
    "Checking weather and environmental conditions…",
    "Calculating travel logistics and timing…",
    "Gathering points of interest and local tips…",
    "Optimising your route for the day…",
    "Pulling together local recommendations…",
    "Finalising your professional day plan…",
  ];

  useEffect(() => {
    let interval;
    if (proPlanLoading) {
      setCurrentLogIndex(0);
      setProPlanLogs([synthesisLogs[0]]);
      interval = setInterval(() => {
        setCurrentLogIndex(prev => {
          const next = prev + 1;
          if (next < synthesisLogs.length) {
            setProPlanLogs(logs => [...logs, synthesisLogs[next]]);
            return next;
          }
          return prev;
        });
      }, 3500);
    } else {
      setProPlanLogs([]);
    }
    return () => clearInterval(interval);
  }, [proPlanLoading]);

  useEffect(() => {
    const fetchAll = async () => {
      try {
        const [tripRes, bookingRes] = await Promise.all([
          api.get(`/trip/${id}`),
          api.get(`/booking/${id}`)
        ]);
        const tripData = tripRes.data.trip;
        setTrip(tripData);
        setBookings(bookingRes.data.bookings || []);
        if (tripRes.data.expenses) setExpenses(tripRes.data.expenses);
        if (tripRes.data.selected_places) setSelectedPlaces(tripRes.data.selected_places);
        if (tripRes.data.professional_plans) {
          const planMap = {};
          tripRes.data.professional_plans.forEach(p => planMap[p.day_number] = p.professional_text);
          setSavedProPlans(planMap);
        }
        const fullData = tripRes.data.itinerary_full;
        if (fullData) {
          if (fullData.itinerary)        setItinerary(fullData.itinerary);
          if (fullData.budget_suggestion) setBudgetSuggestion(fullData.budget_suggestion);
          if (fullData.current_weather)  setWeather(fullData.current_weather);
          if (fullData.hotels)           setHotels(fullData.hotels);
          if (fullData.suggestions)      setSuggestions(fullData.suggestions);
        } else if (tripRes.data.itinerary) {
          const grouped = tripRes.data.itinerary.reduce((acc, curr) => {
            if (!acc[curr.day_number]) acc[curr.day_number] = [];
            acc[curr.day_number].push(curr);
            return acc;
          }, {});
          setItinerary(
            Object.keys(grouped).map(k => ({ day: parseInt(k), activities: grouped[k] })).sort((a, b) => a.day - b.day)
          );
        }
      } catch (err) {
        console.error('Fetch error:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [id]);

  useEffect(() => {
    // Clear the 'new' flag if it exists, as we now use a disclaimer instead of an automatic popup
    if (searchParams.get('new') === 'true') {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('new');
      setSearchParams(newParams, { replace: true });
    }
  }, [searchParams]);

  const saveItinerary = async (newItinerary, newSuggestions = suggestions, forceBudget = null) => {
    try {
      // Recalculate each day's cost and the total itinerary cost
      const newTotal = (newItinerary || []).reduce((sum, day) => {
        const dayCost = (day.activities || []).reduce((ds, act) => {
          // Handles strings with commas or symbols
          const cleanVal = String(act.cost || '0').replace(/[^0-9.-]/g, '');
          return ds + (parseFloat(cleanVal) || 0);
        }, 0);
        day.day_cost = dayCost; // Immediate UI sync
        
        // Dynamic status note
        if (dayCost > 5000) day.budget_note = "High spending day";
        else if (dayCost > 0) day.budget_note = "Within budget";
        else day.budget_note = null;

        return sum + dayCost;
      }, 0);

      // Final budget to save: either the forced one, or the one from trip state if it was already set, or the calculated total
      const budgetToSave = forceBudget !== null ? forceBudget : (trip.budget > 0 ? trip.budget : newTotal);

      const response = await api.put(`/trip/${id}/update-itinerary`, {
        itinerary_json: { 
          itinerary: newItinerary, 
          budget_suggestion: { 
            ...budgetSuggestion, 
            total: budgetToSave, 
            per_day: budgetToSave / (newItinerary.length || 1),
            itinerary_cost: newTotal 
          }, 
          current_weather: weather, 
          hotels, 
          suggestions: newSuggestions 
        },
        budget: budgetToSave
      });
      
      if (newItinerary) setItinerary(newItinerary);
      if (newSuggestions) setSuggestions(newSuggestions);
      if (response.data.trip) setTrip(response.data.trip);

    } catch (err) { console.error('Save error:', err); }
  };

  const handleUpdateBudget = () => {
    const val = parseFloat(tempBudget);
    if (!isNaN(val)) {
      saveItinerary(itinerary, suggestions, val);
    }
    setIsEditingBudget(false);
  };

  const toggleActivityCompletion = (dayNum, aIdx) => {
    const updated = itinerary.map(d =>
      d.day === dayNum ? { ...d, activities: d.activities.map((a, i) => i === aIdx ? { ...a, completed: !a.completed } : a) } : d
    );
    saveItinerary(updated);
  };

  const updateActivityNotes = (dayNum, aIdx, notes) => {
    const updated = itinerary.map(d =>
      d.day === dayNum ? { ...d, activities: d.activities.map((a, i) => i === aIdx ? { ...a, notes } : a) } : d
    );
    saveItinerary(updated);
  };

  const handleRemoveActivity = (dayNum, aIdx) => {
    const updated = itinerary.map(d =>
      d.day === dayNum ? { ...d, activities: d.activities.filter((_, i) => i !== aIdx) } : d
    );
    saveItinerary(updated);
  };

  const handleRemoveDay = (dayNum) => {
    const reindexed = itinerary.filter(d => d.day !== dayNum).map((d, i) => ({ ...d, day: i + 1 }));
    saveItinerary(reindexed);
  };

  const handleAddActivity = async (e) => {
    e.preventDefault();
    setAddingActivity(true);
    try {
      let image = '';
      try {
        const details = await api.post('/trip/place-details', { place_name: customActivity.name });
        image = details.data?.image_url || '';
      } catch (e) { console.warn("Image fetch failed for custom activity"); }

      const newAct = {
        name: customActivity.name, location: customActivity.location,
        time: customActivity.time, cost: customActivity.cost || 0,
        label: customActivity.time < '12:00' ? '🌅 Morning' : customActivity.time < '17:00' ? '🌇 Afternoon' : '🌆 Evening',
        completed: false, notes: '', image
      };
      const updated = itinerary.map(d => {
        if (d.day !== customActivity.day) return d;
        const acts = [...d.activities, newAct].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
        return { ...d, activities: acts };
      });
      await saveItinerary(updated);
      setCustomActivity({ day: 1, name: '', location: '', time: '12:00', cost: 0 });
      setShowAddForm(false);
    } catch (err) { console.error('Add activity error:', err); }
    finally { setAddingActivity(false); }
  };

  const handlePinSuggestion = async (place, targetDay = 1) => {
    let img = place.image || place.image_url;
    if (!img) {
      try {
        const details = await api.post('/trip/place-details', { place_name: place.name || place.place_name });
        img = details.data?.image_url;
      } catch (e) { }
    }

    const newPlace = { 
      name: place.name || place.place_name, 
      category: place.category || 'Sight', 
      lat: place.lat, 
      lon: place.lon, 
      image: img 
    };

    const updated = itinerary.map(d => {
      if (d.day !== targetDay) return d;
      const acts = [...(d.activities || []), {
        name: newPlace.name, location: newPlace.category, time: '14:30', cost: 150,
        label: '🌇 Afternoon', lat: newPlace.lat, lon: newPlace.lon, image: newPlace.image, completed: false, notes: '',
      }].sort((a, b) => (a.time || '').localeCompare(b.time || ''));
      return { ...d, activities: acts };
    });
    saveItinerary(updated, suggestions.filter(s => (s.name || s.place_name) !== (place.name || place.place_name)));
  };

  const handleReorganizeDay = async (dayNum) => {
    setReorganizingDay(dayNum);
    try {
      const dayData = itinerary.find(d => d.day === dayNum);
      if (!dayData || !dayData.activities.length) return;

      const res = await api.post('/trip/reorganize', {
        destination: trip.destination,
        places: dayData.activities,
        days: 1,
        budget: trip.budget
      });

      if (res.data?.itinerary && res.data.itinerary[0]) {
        const newDayData = res.data.itinerary[0];
        const updatedItinerary = itinerary.map(d => 
          d.day === dayNum ? { ...d, ...newDayData, day: dayNum } : d
        );
        
        // If the backend sent back fresh suggestions or budget, update state
        if (res.data.budget_suggestion) setBudgetSuggestion(res.data.budget_suggestion);
        
        // Pass the new data to saveItinerary
        await saveItinerary(updatedItinerary, res.data.suggestions || suggestions);

        // EXTRA: Clear and refresh the Professional Day Plan (the long AI plan) for this day
        // since the activities have changed, the old plan is invalid.
        setSavedProPlans(prev => {
          const next = { ...prev };
          delete next[dayNum];
          return next;
        });
        
        // Proactively trigger the professional plan generation for this day
        // This satisfies the "update ai plan" requirement
        handleProPlan({ ...newDayData, day: dayNum }, true);
      }
    } catch (err) {
      console.error('Reorganize error:', err);
    } finally {
      setReorganizingDay(null);
    }
  };

  const handleRemovePick = async (placeName) => {
    try {
      await api.delete(`/trip/${id}/selected-place/${placeName}`);
      setSelectedPlaces(prev => prev.filter(p => p.place_name !== placeName));
      // Re-fetch trip to get updated budget from trigger
      const tripRes = await api.get(`/trip/${id}`);
      setTrip(tripRes.data.trip);
    } catch (err) { console.error(err); }
  };

  const handleDiscoverSights = async () => {
    setDiscoveringSights(true);
    try {
      const res = await api.post('/trip/explore-places', { location: trip.destination });
      if (res.data?.places) setDiscoveredSights(res.data.places);
    } catch (err) { console.error(err); }
    finally { setDiscoveringSights(false); }
  };

  const handleAddToPicks = async (place) => {
    try {
      // Pass a default cost (150) so it reflects in the budget calculation
      await api.post('/trip/selected-place', { 
        trip_id: id, 
        place_name: place.name, 
        category: place.category, 
        lat: place.lat, 
        lon: place.lon,
        cost: 150 
      });
      setSelectedPlaces(prev => [...prev, { ...place, place_name: place.name, cost: 150 }]);
      setDiscoveredSights(prev => prev.filter(p => p.name !== place.name));
      
      // Re-fetch trip to get updated budget from trigger
      const tripRes = await api.get(`/trip/${id}`);
      setTrip(tripRes.data.trip);
    } catch (err) { console.error(err); }
  };

  const handleProPlan = async (dayGroup, force = false) => {
    setProPlanDay(dayGroup.day);
    setProPlan(null);
    if (savedProPlans[dayGroup.day] && !force) {
      setProPlanLoading(true);
      setTimeout(() => { setProPlan(savedProPlans[dayGroup.day]); setProPlanLoading(false); }, 1500);
      return;
    }
    setProPlanLoading(true);
    try {
      const res = await api.post('/ai/professional-day-plan', { destination: trip.destination, day_data: dayGroup, vibe: trip.theme || 'general', trip_id: id });
      const planTxt = res.data?.professional_plan || 'Unable to generate plan right now.';
      setProPlan(planTxt);
      setSavedProPlans(prev => ({ ...prev, [dayGroup.day]: planTxt }));
    } catch (err) {
      setProPlan('Unable to generate professional plan right now. Please try again.');
    } finally { setProPlanLoading(false); }
  };

  // ── Loading ───────────────────────────────────────────────────────────────
  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-5">
      <div className="relative w-10 h-10">
        <div className="absolute inset-0 border-2 border-[#d97757]/20 rounded-full" />
        <div className="absolute inset-0 border-t-2 border-[#d97757] rounded-full animate-spin" />
      </div>
      <div className="text-center space-y-1">
        <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">Loading itinerary…</p>
        <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">Fetching your trip details</p>
      </div>
    </div>
  );

  if (!trip) return (
    <div className="text-center py-20">
      <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Trip not found.</p>
    </div>
  );

  const temp  = weather?.temp ?? weather?.temperature ?? weather?.temp_hi ?? null;
  const itineraryTotal = (itinerary || []).reduce((sum, d) => {
    const daySum = (d.activities || []).reduce((ds, act) => ds + (parseFloat(act.cost) || 0), 0);
    return sum + (daySum || parseFloat(d.day_cost) || 0);
  }, 0);
  
  const bookingTotal = (bookings || []).reduce((sum, b) => sum + (parseFloat(b.price) || 0), 0);
  const expenseTotal = (expenses || []).reduce((sum, e) => sum + (parseFloat(e.amount) || 0), 0);
  const picksTotal   = (selectedPlaces || []).reduce((sum, p) => sum + (parseFloat(p.cost) || 0), 0);
  
  // BUDGET logic
  const budgetTotal = parseFloat(trip.actual_cost || 0) || itineraryTotal;
  const displayTotal = budgetTotal;
  const realizedTotal = parseFloat(trip.actual_spent || 0);
  const daily = (itinerary.length > 0 ? budgetTotal / itinerary.length : 0);







  // ── REAL-TIME BUDGET BREAKDOWN ──
  const realtimeBreakdown = (itinerary || []).reduce((acc, day) => {
    (day.activities || []).forEach(act => {
      const c = (act.category || 'Activities').toLowerCase();
      const val = parseFloat(String(act.cost || '0').replace(/[^0-9.-]/g, '')) || 0;
      if (c.includes('eat') || c.includes('meal') || c.includes('food') || c.includes('restaurant')) acc.food += val;
      else if (c.includes('transport') || c.includes('bus') || c.includes('taxi') || c.includes('train') || c.includes('flight')) acc.transport += val;
      else acc.activities += val;
    });
    return acc;
  }, { food: 0, activities: 0, transport: bookingTotal, emergency: 0 });

  // Add recorded Expenses to breakdown
  (expenses || []).forEach(e => {
    const c = (e.category || '').toLowerCase();
    const val = parseFloat(e.amount) || 0;
    if (c === 'food') realtimeBreakdown.food += val;
    else if (c === 'travel' || c === 'hotel') realtimeBreakdown.transport += val;
    else if (c === 'activity') realtimeBreakdown.activities += val;
    else realtimeBreakdown.activities += val;
  });

  // Add 10% emergency buffer based on total
  realtimeBreakdown.emergency = displayTotal * 0.10;
  const breakdownTotal = Object.values(realtimeBreakdown).reduce((a, b) => a + b, 0);

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="max-w-5xl mx-auto px-4 py-8 space-y-8 animate-in fade-in duration-500 pb-20">

      {/* ── HEADER ────────────────────────────────────────────────────────── */}
      <div className="space-y-4">
        {/* Breadcrumb */}
        <div className={cn('flex items-center gap-1.5 text-[12px]', C.textMut)}>
          <Link to="/" className="hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-colors">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <span className={cn('font-medium', C.textPri)}>{trip.destination}</span>
        </div>

        <div className="pb-5 border-b border-black/[0.06] dark:border-white/[0.05]">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
                  <MapPin className="w-4 h-4 text-[#d97757]" />
                </div>
                <h1 className={cn('text-2xl font-bold tracking-tight', C.textPri)}>{trip.destination}</h1>
              </div>
              <div className={cn('flex flex-wrap items-center gap-4 text-[13px] ml-11', C.textMut)}>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5" />
                  {new Date(trip.start_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                  {' — '}
                  {new Date(trip.end_date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {itinerary.length} day{itinerary.length !== 1 ? 's' : ''}
                </span>
              </div>
            </div>

            {/* Quick nav */}
            <div className="flex items-center gap-2 shrink-0">
              <Link to={`/bookings/${id}`}
                className={cn(
                  'flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[12px] font-medium transition-all',
                  'border border-black/[0.09] dark:border-white/[0.08]',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
                  'hover:border-black/[0.15] dark:hover:border-white/[0.12]'
                )}>
                <ShoppingBag className="w-3.5 h-3.5" /> Bookings
              </Link>
              <Link to={`/expenses/${id}`}
                className={cn(
                  'flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[12px] font-medium transition-all',
                  'border border-black/[0.09] dark:border-white/[0.08]',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
                  'hover:border-black/[0.15] dark:hover:border-white/[0.12]'
                )}>
                <DollarSign className="w-3.5 h-3.5" /> Expenses
              </Link>
              <Link to={`/group/${id}`}
                className={cn(
                  'flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[12px] font-medium transition-all',
                  'border border-black/[0.09] dark:border-white/[0.08]',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
                  'hover:border-black/[0.15] dark:hover:border-white/[0.12]'
                )}>
                <Users className="w-3.5 h-3.5" /> Group
              </Link>
              <Link to={`/assistant/${id}`} state={{ location: trip.destination }}
                className="flex items-center gap-1.5 h-9 px-3.5 rounded-lg text-[12px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0 transition-all duration-150">
                <Bot className="w-3.5 h-3.5" /> AI Agent
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* ── SUMMARY STRIP ─────────────────────────────────────────────────── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {/* Budget hero card */}
        <div className={cn(
          'col-span-2 sm:col-span-1 rounded-[24px] p-6 space-y-1 shadow-xl transition-all relative group',
          'bg-[#faf8f0] dark:bg-[#f0ede6]',
          'border border-black/5'
        )}>
          <div className="flex flex-col gap-4">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-black/40 mb-1">Total Spent</p>
              <p className="text-[28px] font-black text-black leading-none">₹{parseFloat(trip.actual_spent || 0).toLocaleString()}</p>
            </div>
            
            <div className="pt-3 border-t border-black/5">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#d97757]">Total Trip Cost</span>
                <span className="text-[11px] font-black text-black">₹{parseFloat(trip.actual_cost || 0).toLocaleString()}</span>
              </div>
              <div className="h-1.5 w-full rounded-full bg-black/5 overflow-hidden">
                <div 
                  className="h-full bg-[#d97757] rounded-full transition-all duration-1000"
                  style={{ width: `${Math.min(100, (trip.actual_spent / (trip.actual_cost || 1)) * 100)}%` }}
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <span className="text-[11px] font-black text-[#d97757]">₹{daily.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
              <span className="text-[10px] font-bold text-black/30 uppercase tracking-tighter">Daily Avg Spent</span>
            </div>
          </div>
        </div>





        {weather && (
          <>
            <WeatherStat icon={Thermometer} label="Temperature" value={`${temp !== null && temp !== undefined ? temp.toFixed(1) : '--' }°C`} />
            <WeatherStat icon={Droplets}   label="Humidity"    value={`${weather.humidity ?? weather.relative_humidity ?? weather.hum ?? '--'}%`} />
            <WeatherStat icon={Wind}       label="Wind Speed"  value={`${weather.wind ?? weather.wind_speed ?? weather.windspeed ?? weather.ws ?? '--'} km/h`} />
          </>
        )}
      </div>

      {/* ── MAP ───────────────────────────────────────────────────────────── */}
      <div className={cn('rounded-3xl overflow-hidden border h-[400px] relative group', C.border, 'bg-[#faf8f0] dark:bg-[#141312]')}>
        <Map 
          center={
            selectedPlaces.length > 0 
              ? [parseFloat(selectedPlaces[0].lon) || 0, parseFloat(selectedPlaces[0].lat) || 0]
              : itinerary[0]?.activities[0]?.lon 
                ? [parseFloat(itinerary[0].activities[0].lon), parseFloat(itinerary[0].activities[0].lat)]
                : [0, 0]
          } 
          zoom={12}
        >
          <MapControls showLocate showZoom showFullscreen position="bottom-right" className="mb-8 mr-4" />
          
          {/* All activities from itinerary */}
          {itinerary.flatMap(day => (day.activities || []).filter(a => !isNaN(parseFloat(a.lat)) && !isNaN(parseFloat(a.lon))).map((act, i) => (
            <MapMarker key={`act-${day.day}-${i}`} longitude={parseFloat(act.lon)} latitude={parseFloat(act.lat)}>
              <MarkerContent>
                <div className="flex flex-col items-center gap-1 group/marker">
                  <div className="w-8 h-8 rounded-full bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816] border-2 border-white dark:border-[#1c1b18] shadow-lg flex items-center justify-center text-[10px] font-black group-hover/marker:scale-110 group-hover/marker:bg-[#d97757] transition-all">
                    {day.day}
                  </div>
                </div>
              </MarkerContent>
              <MarkerPopup>
                <div className={cn(
                  'px-3 py-2 rounded-xl text-[12px] font-bold shadow-2xl border min-w-[120px]',
                  'bg-white dark:bg-[#1c1b18]', C.border, C.textPri
                )}>
                  <p className="text-[#d97757] text-[10px] font-black uppercase tracking-widest mb-0.5">Day {day.day}</p>
                  {act.name}
                  {act.time && <p className="text-[10px] opacity-60 mt-1 font-medium">{act.time}</p>}
                </div>
              </MarkerPopup>
            </MapMarker>
          )))}

          {/* Selected places (picks) */}
          {selectedPlaces.filter(p => !isNaN(parseFloat(p.lon)) && !isNaN(parseFloat(p.lat))).map((place, idx) => (
            <MapMarker key={`pick-${idx}`} longitude={parseFloat(place.lon)} latitude={parseFloat(place.lat)}>
              <MarkerContent>
                <div className="w-7 h-7 rounded-full bg-[#d97757] text-white border-2 border-white dark:border-[#1c1b18] shadow-lg flex items-center justify-center hover:scale-110 active:scale-95 transition-all">
                  <Star className="w-3.5 h-3.5 fill-current" />
                </div>
              </MarkerContent>
              <MarkerPopup>
                <div className={cn(
                  'px-3 py-2 rounded-xl text-[12px] font-bold shadow-2xl border min-w-[120px]',
                  'bg-white dark:bg-[#1c1b18]', C.border, C.textPri
                )}>
                  <p className="text-amber-500 text-[10px] font-black uppercase tracking-widest mb-0.5">Pick</p>
                  {place.place_name || place.name}
                </div>
              </MarkerPopup>
            </MapMarker>
          ))}
        </Map>
        
        {/* Floating legend */}
        <div className="absolute top-4 left-4 z-20 flex flex-col gap-2 p-2 rounded-2xl bg-white/40 dark:bg-black/40 backdrop-blur-xl border border-white/20">
          <div className="flex items-center gap-2 px-2 py-1">
            <div className="w-3 h-3 rounded-full bg-[#1a1816] dark:bg-[#f0ede6] border border-white/20" />
            <span className="text-[10px] font-black uppercase tracking-tighter text-[#1a1816] dark:text-[#f0ede6]">Itinerary</span>
          </div>
          <div className="flex items-center gap-2 px-2 py-1">
            <div className="w-3 h-3 rounded-full bg-[#d97757] border border-white/20" />
            <span className="text-[10px] font-black uppercase tracking-tighter text-[#1a1816] dark:text-[#f0ede6]">Picks</span>
          </div>
        </div>
      </div>

      {/* ── MAIN 2-COL GRID ───────────────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_296px] gap-6 items-start">

        {/* ── LEFT: Itinerary days ── */}
        <div className="space-y-4">

          {/* Section heading */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Navigation className="w-3.5 h-3.5 text-[#d97757]" />
              <h2 className={cn('text-[11px] font-semibold uppercase tracking-widest', C.textMut)}>Itinerary</h2>
            </div>
            <button
              onClick={() => setShowAddForm(v => !v)}
              className={cn(
                'flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-medium transition-all',
                'border border-dashed border-black/[0.07] dark:border-white/[0.06]',
                C.textMut,
                'hover:border-[#d97757]/30 hover:text-[#d97757]'
              )}
            >
              <Plus className="w-3.5 h-3.5" /> Add activity
            </button>
          </div>

          {/* Quick Add Form */}
          {showAddForm && (
            <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18] animate-in slide-in-from-top-2')}>
              <SectionHeader icon={Plus} label="New activity" />
              <div className="p-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-1">
                    <label className={labelCls}>Day</label>
                    <input type="number" min="1" max={itinerary.length || 1} required
                      value={customActivity.day}
                      onChange={e => setCustomActivity({ ...customActivity, day: parseInt(e.target.value) })}
                      className={inputCls} />
                  </div>
                  <div className="sm:col-span-2">
                    <label className={labelCls}>Time</label>
                    <input type="time" required value={customActivity.time}
                      onChange={e => setCustomActivity({ ...customActivity, time: e.target.value })}
                      className={inputCls} />
                  </div>
                </div>
                <div>
                  <label className={labelCls}>Activity name</label>
                  <input type="text" placeholder="e.g. Marina Beach" required value={customActivity.name}
                    onChange={e => setCustomActivity({ ...customActivity, name: e.target.value })}
                    className={inputCls} />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className={labelCls}>Cost (₹)</label>
                    <input type="number" min="0" placeholder="0" value={customActivity.cost}
                      onChange={e => setCustomActivity({ ...customActivity, cost: parseInt(e.target.value) || 0 })}
                      className={inputCls} />
                  </div>
                  <div>
                    <label className={labelCls}>Area / district</label>
                    <input type="text" placeholder="e.g. South Chennai" value={customActivity.location}
                      onChange={e => setCustomActivity({ ...customActivity, location: e.target.value })}
                      className={inputCls} />
                  </div>
                </div>
                <div className={cn('flex gap-2 pt-3 border-t', C.divider)}>
                  <button
                    onClick={handleAddActivity}
                    disabled={addingActivity}
                    className="h-9 px-4 rounded-lg text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none transition-all duration-150"
                  >
                    {addingActivity ? 'Adding…' : 'Add activity'}
                  </button>
                  <button
                    onClick={() => setShowAddForm(false)}
                    className={cn('h-9 px-3 rounded-lg text-[13px] font-medium transition-colors', C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]')}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Day cards */}
          {itinerary.map((dayGroup) => (
            <div key={dayGroup.day} className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>

              {/* Day header */}
              <div className={cn('flex flex-col lg:flex-row lg:items-center justify-between px-5 py-4 border-b gap-4', C.divider, 'bg-[#faf8f0]/60 dark:bg-[#141312]/60')}>
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-[#d97757]/10 flex items-center justify-center shrink-0">
                    <span className="text-[13px] font-bold text-[#d97757]">{dayGroup.day}</span>
                  </div>
                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className={cn('text-[13px] font-bold', C.textPri)}>
                        Day {dayGroup.day}
                        {dayGroup.date && <span className={cn('font-normal ml-2 text-[12px]', C.textMut)}>{dayGroup.date}</span>}
                      </p>
                      {dayGroup.zone && (
                        <span className="text-[10px] bg-black/[0.04] dark:bg-white/[0.04] px-1.5 py-0.5 rounded-full font-medium flex items-center gap-1 opacity-70">
                          <MapPin className="w-2.5 h-2.5" />{dayGroup.zone}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 flex-wrap">
                      {(dayGroup.description || dayGroup.temp_hi) && (
                        <p className={cn('text-[11px] flex items-center gap-1', C.textMut)}>
                          {dayGroup.icon || '⛅'} {dayGroup.description}
                          {dayGroup.temp_hi ? ` · ${dayGroup.temp_hi}°/${dayGroup.temp_lo}°C` : ''}
                        </p>
                      )}
                      {dayGroup.uv_index && (
                        <span className={cn('text-[11px] flex items-center gap-1', dayGroup.uv_index > 8 ? 'text-orange-500' : C.textMut)}>
                          UV {dayGroup.uv_index}
                        </span>
                      )}
                      {(dayGroup.sunrise || dayGroup.sunset) && (
                        <div className="flex items-center gap-2 opacity-60">
                          {dayGroup.sunrise && <span className="text-[10px] flex items-center gap-1"><Sunrise className="w-2.5 h-2.5" />{dayGroup.sunrise?.split('T')[1] || dayGroup.sunrise}</span>}
                          {dayGroup.sunset && <span className="text-[10px] flex items-center gap-1"><Sunset className="w-2.5 h-2.5" />{dayGroup.sunset?.split('T')[1] || dayGroup.sunset}</span>}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 flex-wrap justify-between lg:justify-end border-t lg:border-t-0 pt-3 lg:pt-0">
                  {/* Quick add dropdown */}
                  {(selectedPlaces.length > 0 || discoveredSights.length > 0) && (
                    <Select onValueChange={(val) => {
                      const place = selectedPlaces.find(p => (p.place_name || p.name) === val) || discoveredSights.find(p => p.name === val);
                      if (place) handlePinSuggestion(place, dayGroup.day);
                    }}>
                      <SelectTrigger className={cn(
                        'h-8 text-[11px] font-medium px-3 rounded-lg max-w-[120px] sm:max-w-[140px] cursor-pointer',
                        'bg-[#faf8f0] dark:bg-[#141312]',
                        'border border-black/[0.09] dark:border-white/[0.08]',
                        C.textMut, 'focus:ring-0 outline-none'
                      )}>
                        <SelectValue placeholder="+ Add" />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedPlaces.filter(sp => !dayGroup.activities?.some(a => a.name === (sp.place_name || sp.name))).map((p, i) => (
                          <SelectItem key={i} value={p.place_name || p.name}>{p.place_name || p.name}</SelectItem>
                        ))}
                        {discoveredSights.slice(0, 12).filter(ds => !dayGroup.activities?.some(a => a.name === ds.name)).map((p, i) => (
                          <SelectItem key={'d' + i} value={p.name}>{p.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  )}

                  {/* AI Insight Narrative Toggle */}
                  {dayGroup.narrative && (
                    <button
                      onClick={() => setShowNarratives(prev => ({ ...prev, [dayGroup.day]: !prev[dayGroup.day] }))}
                      className={cn(
                        'flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-[10px] sm:text-[11px] font-bold transition-all duration-200',
                        showNarratives[dayGroup.day] 
                          ? 'bg-[#1a1816] text-white shadow-sm' 
                          : 'bg-black/[0.04] dark:bg-white/[0.04] text-[#1a1816] dark:text-[#f0ede6] border border-black/[0.05] dark:border-white/[0.05] hover:bg-black/[0.08] dark:hover:bg-white/[0.08]'
                      )}
                      title="AI Day Story"
                    >
                      <Sparkles className={cn('w-3 h-3 sm:w-3.5 sm:h-3.5', showNarratives[dayGroup.day] ? 'fill-current text-orange-300' : 'text-[#d97757]')} />
                      <span className="hidden sm:inline">{showNarratives[dayGroup.day] ? 'Hide Insight' : 'Why this plan?'}</span>
                      <span className="sm:hidden">Insight</span>
                    </button>
                  )}

                  {/* Pro plan */}
                  <button
                    onClick={() => handleProPlan(dayGroup)}
                    disabled={proPlanLoading && proPlanDay === dayGroup.day}
                    title="Generate Narrative Plan"
                    className={cn(
                      'flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-all',
                      'bg-[#d97757]/10 text-[#d97757] border border-[#d97757]/20',
                      'hover:bg-[#d97757]/15 hover:border-[#d97757]/30',
                      'disabled:opacity-50 disabled:pointer-events-none'
                    )}
                  >
                    <Sparkles className={cn('w-3 h-3 sm:w-3.5 sm:h-3.5', proPlanLoading && proPlanDay === dayGroup.day && 'animate-spin')} />
                    AI Plan
                  </button>

                  {/* Reorganize */}
                  <button
                    onClick={() => handleReorganizeDay(dayGroup.day)}
                    disabled={reorganizingDay === dayGroup.day}
                    title="Reorganize & Optimize Route"
                    className={cn(
                      'flex items-center gap-1.5 h-8 px-2.5 sm:px-3 rounded-lg text-[10px] sm:text-[11px] font-semibold transition-all',
                      reorganizingDay === dayGroup.day
                        ? 'bg-blue-500/10 text-blue-600 border border-blue-500/20'
                        : 'bg-black/[0.03] dark:bg-white/[0.03] text-[#1a1816] dark:text-[#f0ede6] border border-black/[0.05] dark:border-white/[0.05] hover:bg-black/[0.06] dark:hover:bg-white/[0.06]'
                    )}
                  >
                    {reorganizingDay === dayGroup.day ? (
                      <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
                    ) : (
                      <Navigation className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                    )}
                    Clean
                  </button>

                  {/* Day cost & Remove */}
                  <div className="flex items-center gap-3 ml-auto lg:ml-0">
                    {dayGroup.day_cost > 0 && (
                      <div className="text-right">
                        <p className={cn('text-[12px] font-bold', C.textPri)}>₹{dayGroup.day_cost.toLocaleString()}</p>
                        {dayGroup.budget_note && (
                          <p className="text-[9px] font-medium text-orange-500">{dayGroup.budget_note}</p>
                        )}
                      </div>
                    )}

                    <button
                      onClick={() => handleRemoveDay(dayGroup.day)}
                      className="w-7 h-7 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-red-500/10 hover:text-red-500 transition-all opacity-40 hover:opacity-100"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* AI Narrative Insight Area */}
              {showNarratives[dayGroup.day] && dayGroup.narrative && (
                <div className="mx-5 mt-4 p-6 rounded-[24px] bg-[#faf8f0] dark:bg-white/[0.02] border border-black/[0.05] dark:border-white/[0.05] animate-in slide-in-from-top-3 duration-500 relative overflow-hidden">
                  <div className="flex gap-5 relative z-10">
                    <div className="w-10 h-10 rounded-xl bg-white dark:bg-[#1c1b18] flex items-center justify-center shrink-0 shadow-sm border border-black/[0.05] dark:border-white/[0.05]">
                      <Bot className="w-5 h-5 text-[#d97757]" />
                    </div>
                    <div className="flex-1">
                      <p className={cn('text-[14px] font-bold mb-1.5 tracking-tight', C.textPri)}>AI Insight</p>
                      <div className="markdown-content italic opacity-80">
                        <ReactMarkdown>
                          {dayGroup.narrative}
                        </ReactMarkdown>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Day advice */}
              {dayGroup.advice && (
                <div className="mx-5 mt-4 p-3.5 rounded-xl bg-[#d97757]/[0.05] border border-[#d97757]/15">
                  <div className="flex gap-2.5">
                    <Info className="w-3.5 h-3.5 text-[#d97757] shrink-0 mt-0.5" />
                    <p className={cn('text-[12px] leading-relaxed', C.textMut)}>{dayGroup.advice}</p>
                  </div>
                </div>
              )}

              {/* Activities */}
              <div className="px-5 pb-3 pt-1">
                {(dayGroup.activities || []).length === 0 ? (
                  <p className={cn('py-6 text-center text-[12px]', C.textMut)}>No activities yet — add one above.</p>
                ) : (
                  (dayGroup.activities || []).map((activity, aIdx) => (
                    <ActivityRow 
                      key={`${activity.name}-${aIdx}`} 
                      activity={activity} 
                      dayNum={dayGroup.day} 
                      aIdx={aIdx}
                      onToggle={toggleActivityCompletion} 
                      onRemove={handleRemoveActivity} 
                      onNoteBlur={updateActivityNotes}
                      onImageClick={setExpandedImage}
                      onMapClick={setPlaceForDetails}
                    />
                  ))
                )}
              </div>

              {/* Suggestion chips */}
              {suggestions.filter(s => !dayGroup.activities?.some(a => a.name === (s.name || s.place_name))).length > 0 && (
                <div className={cn('mx-5 mb-4 pt-3 border-t', C.divider)}>
                  <p className={cn('text-[10px] font-semibold uppercase tracking-widest mb-2', C.textMut)}>Suggestions</p>
                  <div className="flex flex-wrap gap-1.5">
                    {suggestions
                      .filter(s => !dayGroup.activities?.some(a => a.name === (s.name || s.place_name)))
                      .slice(((dayGroup.day - 1) * 3) % Math.max(suggestions.length, 1), (((dayGroup.day - 1) * 3) + 3) % Math.max(suggestions.length, 1))
                      .map((s, idx) => (
                        <button key={idx} onClick={() => handlePinSuggestion(s, dayGroup.day)}
                          className={cn(
                            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium transition-all',
                            'border border-dashed border-black/[0.07] dark:border-white/[0.06]',
                            C.textMut, 'hover:border-[#d97757]/30 hover:text-[#d97757]'
                          )}>
                          <Plus className="w-3 h-3" />{s.name}
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>

        {/* ── RIGHT: Sidebar ── */}
        <div className="space-y-4">

          {/* Budget card */}
          <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>
            <SectionHeader icon={DollarSign} label="Budget" />
            <div className="p-5 space-y-5">
              <div>
                <p className={cn('text-[26px] font-bold leading-none', C.textPri)}>₹{displayTotal.toLocaleString()}</p>
                <div className="flex items-center gap-2 mt-1.5">
                  <span className={cn('text-[12px] font-bold', C.textPri)}>₹{daily.toLocaleString(undefined, { maximumFractionDigits: 0 })}</span>
                  <span className={cn('text-[10px] font-medium uppercase tracking-wider opacity-60', C.textMut)}>Planned per day</span>
                </div>
              </div>
              <div className={cn('pt-4 border-t space-y-3.5', C.divider)}>
                {[
                  { label: 'Food',       value: realtimeBreakdown.food,       pct: (realtimeBreakdown.food / breakdownTotal) * 100 || 0 },
                  { label: 'Activities', value: realtimeBreakdown.activities, pct: (realtimeBreakdown.activities / breakdownTotal) * 100 || 0 },
                  { label: 'Transport',  value: realtimeBreakdown.transport,  pct: (realtimeBreakdown.transport / breakdownTotal) * 100 || 0 },
             
                ].map((item) => (
                  <div key={item.label} className="space-y-1.5">
                    <div className="flex justify-between text-[12px]">
                      <span className={C.textMut}>{item.label}</span>
                      <span className={cn('font-semibold', C.textPri)}>₹{Math.round(item.value).toLocaleString()}</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[#faf8f0] dark:bg-[#141312] overflow-hidden">
                      <div 
                        className="h-full rounded-full bg-[#d97757] transition-all duration-500" 
                        style={{ width: `${Math.max(4, item.pct)}%` }} 
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* City Gallery */}
          {gallImages.length > 0 && (
            <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>
              <SectionHeader 
                icon={Sparkles} 
                label="City Gallery" 
                action={<span className="text-[10px] font-medium text-[#7c7269]">{gallImages.length} Photos</span>}
              />
              <div className="p-4 grid grid-cols-2 gap-2">
                {gallImages.map((img, i) => (
                  <button 
                    key={i}
                    onClick={() => setSelectedGalleryImage(img)}
                    className="relative aspect-square rounded-xl overflow-hidden group border border-black/10 dark:border-white/10"
                  >
                    <img 
                      src={img.url} 
                      alt={img.title} 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
                      <Plus className="w-5 h-5 text-white opacity-0 group-hover:opacity-100 transition-all scale-75 group-hover:scale-100" />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Bookings */}
          {bookings.length > 0 && (
            <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>
              <SectionHeader icon={Plane} label="Bookings"
                action={
                  <Link to={`/bookings/${id}`} className="text-[11px] font-semibold text-[#d97757] hover:opacity-75 transition-opacity">
                    View all
                  </Link>
                }
              />
              <div className={cn('divide-y', C.divider)}>
                {bookings.slice(0, 4).map((b, i) => {
                  const Icon = typeIcon[b.type] || Plane;
                  return (
                    <div key={i} className="group flex items-center gap-3 px-5 py-3 hover:bg-[#faf8f0] dark:hover:bg-[#141312]/60 transition-colors">
                      <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#d97757]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn('text-[12px] font-semibold truncate', C.textPri)}>{b.provider}</p>
                        <p className={cn('text-[11px] capitalize', C.textMut)}>{b.type}</p>
                      </div>
                      <span className={cn('text-[12px] font-semibold', C.textPri)}>₹{b.price}</span>
                    </div>
                  );
                })}
                {bookings.length > 4 && (
                  <p className={cn('px-5 py-2.5 text-[11px] text-center', C.textMut)}>+{bookings.length - 4} more bookings</p>
                )}
              </div>
            </div>
          )}

          {/* Discover sights */}
          <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>
            <SectionHeader icon={MapPin} label="Explore area"
              action={
                <button onClick={handleDiscoverSights} disabled={discoveringSights}
                  className="text-[11px] font-semibold text-[#d97757] hover:opacity-75 disabled:opacity-40 transition-opacity">
                  {discoveringSights ? 'Scanning…' : 'Discover'}
                </button>
              }
            />
            <div className="p-4">
              {discoveredSights.length === 0 && !discoveringSights ? (
                <p className={cn('text-[12px] text-center py-4 border border-dashed rounded-xl', C.textMut, 'border-black/[0.07] dark:border-white/[0.06]')}>
                  Discover nearby places in {trip.destination}
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {discoveredSights.map((s, i) => (
                    <div key={i} className={cn(
                      'group flex items-center justify-between gap-3 p-3 rounded-xl border transition-all',
                      'bg-[#faf8f0] dark:bg-[#141312]', C.border,
                      'hover:border-[#d97757]/30'
                    )}>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <p className={cn('text-[12px] font-semibold truncate', C.textPri)}>{s.name}</p>
                          {s.kind && <span className="text-[9px] opacity-60">{s.kind}</span>}
                        </div>
                        <p className={cn('text-[10px]', C.textMut)}>{s.category} · {s.dist_km} km</p>
                      </div>
                      <button onClick={() => handleAddToPicks(s)}
                        className="text-[11px] font-semibold text-[#d97757] hover:opacity-75 shrink-0 transition-opacity">
                        + Pick
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Unassigned picks */}
          {selectedPlaces.filter(sp => {
            const n = (sp.place_name || sp.name || '').trim().toLowerCase();
            return !itinerary.some(d => d.activities?.some(a => (a.name || '').trim().toLowerCase() === n));
          }).length > 0 && (
            <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>
              <SectionHeader icon={MapPin} label="Unassigned places" />
              <div className="p-4 space-y-2">
                {selectedPlaces.filter(sp => !itinerary.some(d => d.activities?.some(a => a.name === (sp.place_name || sp.name)))).map((p, i) => (
                  <div key={i} className={cn('flex items-center gap-3 p-3 rounded-xl border', 'bg-[#faf8f0] dark:bg-[#141312]', C.border)}>
                    <div className="flex-1 min-w-0">
                      <p className={cn('text-[12px] font-semibold truncate', C.textPri)}>{p.place_name}</p>
                      <p className={cn('text-[10px] mt-0.5', C.textMut)}>{p.category}</p>
                    </div>
                    <Select onValueChange={(val) => { if (val) handlePinSuggestion(p, parseInt(val)); }}>
                      <SelectTrigger className={cn('h-7 text-[11px] px-2 rounded-lg w-16 cursor-pointer', 'bg-white dark:bg-[#1c1b18]', 'border border-black/[0.09] dark:border-white/[0.08]', C.textMut, 'focus:ring-0 outline-none')}>
                        <SelectValue placeholder="Day" />
                      </SelectTrigger>
                      <SelectContent>
                        {itinerary.map(d => <SelectItem key={d.day} value={d.day.toString()}>Day {d.day}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    <button onClick={() => handleRemovePick(p.place_name)}
                      className="w-6 h-6 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-red-500/10 hover:text-red-500 transition-all">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* AI Suggestions */}
          {suggestions.length > 0 && (
            <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>
              <SectionHeader icon={Sparkles} label="AI suggestions" />
              <div className="p-4 space-y-3">
                {suggestions.map((s, i) => (
                  <div key={i} className={cn('p-3.5 rounded-xl border space-y-3', 'bg-[#faf8f0] dark:bg-[#141312]', C.border)}>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <p className={cn('text-[12px] font-semibold', C.textPri)}>{s.name}</p>
                        <p className={cn('text-[11px] mt-0.5', C.textMut)}>{s.category} · {s.dist_km} km</p>
                      </div>
                      <div className="flex gap-1">
                        {s.maps && (
                          <button onClick={() => window.open(s.maps, '_blank')}
                            className={cn('w-6 h-6 rounded-lg flex items-center justify-center transition-all', C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]')}>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button onClick={() => setSuggestions(prev => prev.filter((_, j) => j !== i))}
                          className="w-6 h-6 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-red-500/10 hover:text-red-500 transition-all">
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {itinerary.map(d => (
                        <button key={d.day} onClick={() => handlePinSuggestion(s, d.day)}
                          className={cn(
                            'text-[11px] font-medium px-2.5 py-1 rounded-lg border transition-all',
                            C.border, C.textMut,
                            'hover:bg-[#d97757] hover:text-white hover:border-[#d97757]'
                          )}>
                          Day {d.day}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Hotels */}
          {hotels.length > 0 && (
            <div className={cn('rounded-2xl border overflow-hidden', C.border, 'bg-white dark:bg-[#1c1b18]')}>
              <SectionHeader icon={Hotel} label="Hotels nearby" />
              <div className="p-4 space-y-2">
                {hotels.map((h, i) => (
                  <div key={i} className={cn(
                    'group flex items-center gap-3 p-3 rounded-xl border transition-all',
                    'bg-[#faf8f0] dark:bg-[#141312]', C.border, 'hover:border-[#d97757]/30'
                  )}>
                    <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
                      <Hotel className="w-4 h-4 text-[#d97757]" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className={cn('text-[12px] font-semibold truncate', C.textPri)}>{h.name}</p>
                        {h.type && (
                          <span className="text-[9px] font-bold uppercase text-[#d97757]/60">{h.type}</span>
                        )}
                      </div>
                      <p className={cn('text-[10px] mt-0.5', C.textMut)}>
                        {h.stars !== 'N/A' ? `★ ${h.stars}` : 'Unrated'} · {h.dist_km} km
                      </p>
                    </div>
                    <button onClick={() => window.open(`https://www.google.com/maps?q=${encodeURIComponent(h.name + ' ' + trip.destination)}`, '_blank')}
                      className={cn('w-6 h-6 rounded-lg flex items-center justify-center transition-all', C.textMut, 'hover:text-[#d97757]')}>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Quick links */}
          <div className="grid grid-cols-2 gap-3">
            <Link to={`/packing/${id}`}
              className={cn('group flex items-center gap-2.5 p-4 rounded-2xl border transition-all', C.border, 'bg-white dark:bg-[#1c1b18]', 'hover:border-[#d97757]/30')}>
              <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0 group-hover:bg-[#d97757]/20 transition-colors">
                <ShoppingBag className="w-4 h-4 text-[#d97757]" />
              </div>
              <div>
                <p className={cn('text-[10px]', C.textMut)}>Checklist</p>
                <p className={cn('text-[12px] font-semibold', C.textPri)}>Packing</p>
              </div>
            </Link>
            <Link to="/safety"
              className={cn('group flex items-center gap-2.5 p-4 rounded-2xl border transition-all', C.border, 'bg-white dark:bg-[#1c1b18]', 'hover:border-red-500/30')}>
              <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center shrink-0 group-hover:bg-red-500/20 transition-colors">
                <ShieldAlert className="w-4 h-4 text-red-500" />
              </div>
              <div>
                <p className={cn('text-[10px]', C.textMut)}>Emergency</p>
                <p className={cn('text-[12px] font-semibold', C.textPri)}>Safety</p>
              </div>
            </Link>
          </div>
        </div>
      </div>

   {/* ── REVIEW DISCLAIMER ── */}
      {trip && (parseInt(trip.has_reviewed) === 0) && !reviewedAcrossSession && (
        <div className="max-w-screen-xl mx-auto px-5 mb-6">
          <div className={cn(
            'rounded-2xl border overflow-hidden',
            'bg-white dark:bg-[#1c1b18]',
            'border-black/[0.07] dark:border-white/[0.06]',
            'shadow-[0_2px_16px_rgba(0,0,0,0.04)]'
          )}>
            {/* Orange top accent */}
            <div className="h-px w-full bg-gradient-to-r from-transparent via-[#d97757]/60 to-transparent" />

            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-5 py-4">

              {/* Left — icon + text */}
              <div className="flex items-start sm:items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0 mt-0.5 sm:mt-0">
                  <Sparkles className="w-4 h-4 text-[#d97757]" />
                </div>
                <div className="space-y-0.5">
                  <p className={cn('text-[13px] font-semibold', C.textPri)}>
                    Help us improve your next trip
                  </p>
                  <p className={cn('text-[12px] leading-relaxed max-w-md', C.textMut)}>
                    Your feedback trains our AI for more accurate, personalised recommendations.
                  </p>
                </div>
              </div>

              {/* Right — CTA */}
              <button
                onClick={() => setShowReview(true)}
                className={cn(
                  'flex items-center gap-2 h-9 px-4 rounded-xl shrink-0 whitespace-nowrap',
                  'text-[12px] font-semibold text-white bg-[#d97757]',
                  'shadow-[0_2px_12px_rgba(217,119,87,0.28)]',
                  'hover:shadow-[0_4px_20px_rgba(217,119,87,0.38)] hover:-translate-y-px active:translate-y-0',
                  'transition-all duration-150'
                )}
              >
                <Sparkles className="w-3 h-3" />
                Share your thoughts
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── PRO PLAN MODAL ─────────────────────────────────────────────────── */}
      {(proPlan || proPlanLoading) && typeof document !== 'undefined' && createPortal(
        <div className={cn(
          "fixed inset-0 z-[9999] flex items-center justify-center p-4 md:p-10 animate-in fade-in duration-300",
          "bg-white/40 dark:bg-[#1a1816]/60 backdrop-blur-2xl"
        )}>
          <div className={cn(
            'rounded-2xl border max-w-2xl w-full max-h-[88vh] overflow-hidden flex flex-col',
            'bg-white dark:bg-[#1c1b18]', C.border,
            'shadow-[0_24px_80px_rgba(0,0,0,0.18)]',
            'animate-in zoom-in-95 duration-200'
          )}>

            {/* Modal header */}
            <div className={cn('flex items-center justify-between px-6 py-5 border-b', C.divider)}>
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#d97757]/10 flex items-center justify-center">
                  <Sparkles className="w-4 h-4 text-[#d97757]" />
                </div>
                <div>
                  <p className={cn('text-[11px]', C.textMut)}>AI-generated</p>
                  <h2 className={cn('text-[15px] font-bold', C.textPri)}>Day {proPlanDay} plan</h2>
                </div>
              </div>
              <button
                onClick={() => { setProPlan(null); setProPlanDay(null); setProPlanLoading(false); }}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal body */}
            <div className="flex-1 overflow-y-auto px-6 py-6">
              {proPlanLoading ? (
                <div className="min-h-[300px] flex flex-col items-center justify-center gap-6">
                  <div className="relative">
                    <Logo size={48} variant="default" className="animate-logo-spin-slow" />
                  </div>
                  <div className="text-center space-y-2">
                    <p className={cn('text-[13px] font-medium', C.textPri)}>Generating your day plan…</p>
                    <div className="space-y-1">
                      {proPlanLogs.slice(-1).map((log, idx) => (
                        <p key={idx} className={cn('text-[11px] animate-in slide-in-from-bottom-1 font-medium', C.textMut)}>
                          {log}
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-5 animate-in fade-in slide-in-from-bottom-3 duration-500">
                  {/* Ready indicator */}
                  <div className="flex items-center gap-2">
                    <div className="w-1.5 h-1.5 rounded-full bg-[#d97757] animate-pulse" />
                    <span className={cn('text-[11px] font-medium text-[#d97757]')}>Plan ready</span>
                  </div>

                  {/* Plan text */}
                  <div className="markdown-content">
                    <ReactMarkdown>{proPlan}</ReactMarkdown>
                  </div>

                  {/* Footer */}
                  <div className={cn('pt-5 border-t text-[11px]', C.divider, C.textMut)}>
                    AI-generated plan for Day {proPlanDay} · {trip.destination}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

{/* ── GALLERY MODAL ────────────────────────────────────────── */}
      {selectedGalleryImage && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-4 sm:p-6 md:p-10 animate-in fade-in duration-200"
          style={{ background: 'rgba(26,24,22,0.76)', backdropFilter: 'blur(20px) saturate(1.4)' }}
          onClick={() => setSelectedGalleryImage(null)}
        >
          {/* Close — always visible, floating top-right */}
          <button
            onClick={(e) => { e.stopPropagation(); setSelectedGalleryImage(null); }}
            className="absolute top-4 right-4 z-10 w-9 h-9 rounded-xl flex items-center justify-center bg-white/10 hover:bg-white/20 border border-white/10 text-white/70 hover:text-white backdrop-blur-sm transition-all duration-150"
          >
            <X className="w-4 h-4" />
          </button>

          <div
            className={cn(
              'flex flex-col md:flex-row',
              'rounded-2xl border overflow-hidden',
              'w-full max-w-[92vw] md:max-w-3xl',
              'max-h-[90vh] md:max-h-[82vh]',
              'bg-white dark:bg-[#1c1b18]',
              'border-black/[0.07] dark:border-white/[0.06]',
              'shadow-[0_24px_80px_rgba(0,0,0,0.26)]',
              'animate-in zoom-in-95 duration-200'
            )}
            onClick={e => e.stopPropagation()}
          >
            {/* ── Image pane ───────────────────────────────────────── */}
            <div className={cn(
              'relative bg-[#141312] overflow-hidden shrink-0',
              'h-[52vw] max-h-[280px] md:h-auto md:max-h-none md:w-[58%]'
            )}>
              <img
                src={selectedGalleryImage.url}
                alt={selectedGalleryImage.title}
                className="w-full h-full object-cover hover:scale-[1.025] transition-transform duration-500"
                style={{ objectPosition: 'center' }}
              />

              {/* Gradient — bottom on mobile */}
              <div className="absolute bottom-0 left-0 right-0 h-20 bg-gradient-to-t from-[#141312]/70 to-transparent md:hidden" />

              {/* Source badge */}
              <div className="absolute top-3 left-3">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-semibold bg-[#1a1816]/55 text-white/80 backdrop-blur-md border border-white/[0.10]">
                  {selectedGalleryImage.source || 'Photo'}
                </span>
              </div>
            </div>

            {/* ── Info pane ────────────────────────────────────────── */}
            <div className="flex flex-col justify-between p-5 md:p-6 md:w-[42%] overflow-y-auto">

              {/* Header */}
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className={cn('text-[16px] font-bold leading-snug', C.textPri)}>
                      {selectedGalleryImage.title || trip.destination}
                    </h2>
                    <div className="flex items-center gap-1.5 mt-1">
                      <MapPin className="w-3 h-3 text-[#d97757] shrink-0" />
                      <p className={cn('text-[12px] truncate', C.textMut)}>{trip.destination}</p>
                    </div>
                  </div>
                  {/* Desktop close (mobile uses the floating button) */}
                  <button
                    onClick={() => setSelectedGalleryImage(null)}
                    className={cn(
                      'hidden md:flex w-8 h-8 rounded-xl items-center justify-center shrink-0',
                      'bg-[#faf8f0] dark:bg-[#141312]',
                      'border border-black/[0.07] dark:border-white/[0.06]',
                      C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
                      'transition-all duration-150'
                    )}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Divider */}
                <div className="h-px bg-black/[0.05] dark:bg-white/[0.05]" />

                {/* Description */}
                <p className={cn('text-[13px] leading-relaxed', C.textMut)}>
                  {selectedGalleryImage.description ||
                    `A glimpse into the character and atmosphere of ${trip.destination} — capturing its architecture, culture, and everyday life.`}
                </p>

                {/* Optional meta pills */}
                {(selectedGalleryImage.photographer || selectedGalleryImage.license) && (
                  <div className="flex flex-wrap gap-2">
                    {selectedGalleryImage.photographer && (
                      <span className={cn(
                        'inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-medium',
                        'bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05]',
                        C.textMut
                      )}>
                        <User className="w-3 h-3 text-[#d97757]" />
                        {selectedGalleryImage.photographer}
                      </span>
                    )}
                    {selectedGalleryImage.license && (
                      <span className={cn(
                        'inline-flex items-center px-2.5 py-1 rounded-lg text-[11px] font-medium',
                        'bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05]',
                        C.textMut
                      )}>
                        {selectedGalleryImage.license}
                      </span>
                    )}
                  </div>
                )}
              </div>

              {/* Actions */}
              <div className="flex flex-col gap-2 mt-5">
                <a
                  href={selectedGalleryImage.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={cn(
                    'flex items-center justify-center gap-2 w-full h-10 rounded-xl',
                    'text-[13px] font-semibold text-white bg-[#d97757]',
                    'shadow-[0_2px_12px_rgba(217,119,87,0.28)]',
                    'hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0',
                    'transition-all duration-150'
                  )}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  View original
                </a>
                <button
                  onClick={() => setSelectedGalleryImage(null)}
                  className={cn(
                    'w-full h-10 rounded-xl border text-[13px] font-medium transition-all duration-150',
                    'bg-[#faf8f0] dark:bg-[#141312]',
                    'border-black/[0.07] dark:border-white/[0.06]',
                    C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                  )}
                >
                  Close
                </button>
              </div>
            </div>
          </div>

          {/* Dismiss hint */}
          <p className="absolute bottom-4 left-1/2 -translate-x-1/2 text-[11px] text-white/25 tracking-wide pointer-events-none select-none hidden sm:block">
            Click outside to close
          </p>
        </div>,
        document.body
      )}

{/* ── IMAGE LIGHTBOX MODAL ────────────────────────────────────────── */}
      {expandedImage && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-6 animate-in fade-in duration-200"
          style={{ background: 'rgba(26,24,22,0.72)', backdropFilter: 'blur(20px) saturate(1.4)' }}
          onClick={() => setExpandedImage(null)}
        >
          {/* Close button */}
          <button
            className={cn(
              'absolute top-5 right-5 w-9 h-9 rounded-xl flex items-center justify-center',
              'bg-white/10 dark:bg-white/[0.08] hover:bg-white/20 dark:hover:bg-white/[0.14]',
              'text-white/70 hover:text-white',
              'border border-white/10',
              'backdrop-blur-sm transition-all duration-150',
              'hover:scale-105 active:scale-95'
            )}
            onClick={(e) => { e.stopPropagation(); setExpandedImage(null); }}
          >
            <X className="w-4 h-4" />
          </button>

          {/* Image container */}
          <div
            className="relative flex flex-col items-center gap-4 animate-in zoom-in-95 duration-250"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Image card */}
            <div className={cn(
              'rounded-2xl overflow-hidden',
              'border border-white/[0.10]',
              'shadow-[0_32px_96px_rgba(0,0,0,0.45)]',
              'max-w-[88vw] max-h-[80vh]'
            )}>
              <img
                src={expandedImage}
                alt="Enlarged view"
                className="block w-full h-full object-contain max-w-[88vw] max-h-[80vh]"
              />
            </div>

            {/* Caption strip */}
            <div className="flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-[#d97757]" />
              <p className="text-[11px] font-medium text-white/50 tracking-widest uppercase">
                Activity photo
              </p>
              <div className="w-1 h-1 rounded-full bg-[#d97757]" />
            </div>
          </div>

          {/* Dismiss hint */}
          <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-[11px] text-white/30 tracking-wide">
            Click anywhere to close
          </p>
        </div>,
        document.body
      )}
      {placeForDetails && typeof document !== 'undefined' && createPortal(
        <PlaceDetailsView 
          place={placeForDetails} 
          onClose={() => setPlaceForDetails(null)} 
          tripDestination={(() => {
            const firstAct = itinerary?.[0]?.activities?.[0];
            if (!firstAct) return null;
            const lon = parseFloat(firstAct.lon);
            const lat = parseFloat(firstAct.lat);
            return (!isNaN(lon) && !isNaN(lat)) ? [lon, lat] : null;
          })()}
        />,
        document.body
      )}
      <ReviewModal 
        isOpen={showReview} 
        onClose={() => setShowReview(false)} 
        onSuccess={() => setReviewedAcrossSession(true)}
        tripId={id} 
      />
    </div>
  );
};

export default ItineraryView;