import React, { useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import {
  Plane, Hotel, Bus, Train, Cloud, Utensils,
  ShoppingBag, Hospital, MapPin, DollarSign,
  Sparkles, ArrowRight, Loader2, ChevronDown,
  ExternalLink, Navigation, CheckCircle2, AlertTriangle,
  Mountain, Coffee, Landmark, Heart, Users, Wallet, Gem
} from 'lucide-react';
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { format, parseISO, startOfDay, differenceInDays, addDays } from "date-fns";
import api from '../api';
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const VIBES = [
  { key: 'adventure', label: 'Adventure', icon: Mountain },
  { key: 'relaxation', label: 'Relaxation', icon: Coffee },
  { key: 'culture', label: 'Culture', icon: Landmark },
  { key: 'foodie', label: 'Foodie', icon: Utensils },
  { key: 'romantic', label: 'Romantic', icon: Heart },
  { key: 'family', label: 'Family', icon: Users },
  { key: 'budget', label: 'Budget', icon: Wallet },
  { key: 'luxury', label: 'Luxury', icon: Gem },
];

const PIPELINE_ICONS = {
  weather: Cloud,
  flights: Plane,
  hotels: Hotel,
  restaurants: Utensils,
  transport: Train,
  hospitals: Hospital,
  shopping: ShoppingBag,
};

/* ── Shared input class ── */
const inputCls = cn(
  'w-full h-10 px-3.5 rounded-lg text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
  'transition-all duration-150'
);

const labelCls = 'block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6] mb-1.5';

/* ── Section card wrapper ── */
const SectionCard = ({ icon: Icon, title, sectionKey, expandedSections, toggleSection, children }) => (
  <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
    <button
      onClick={() => toggleSection(sectionKey)}
      className="w-full flex items-center justify-between px-5 py-4 border-b border-black/[0.05] dark:border-white/[0.04] hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors duration-150"
    >
      <div className="flex items-center gap-2.5">
        <div className="w-7 h-7 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
          <Icon className="w-3.5 h-3.5 text-[#d97757]" />
        </div>
        <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{title}</span>
      </div>
      <ChevronDown className={cn(
        'w-4 h-4 text-[#7c7269] dark:text-[#8a8278] transition-transform duration-200',
        expandedSections[sectionKey] && 'rotate-180'
      )} />
    </button>
    {expandedSections[sectionKey] && (
      <div className="p-5 animate-in fade-in duration-200">
        {children}
      </div>
    )}
  </div>
);

const AdvancedPlanner = () => {
  const location = useLocation();
  const passedState = location.state || {};

  const [form, setForm] = useState({
    source: passedState.source || '',
    destination: passedState.destination || '',
    from_date: passedState.from_date || format(new Date(), 'yyyy-MM-dd'),
    to_date: passedState.to_date || format(addDays(new Date(), 3), 'yyyy-MM-dd'),
    days: passedState.days || 3,
    vibe: 'adventure',
    budget: passedState.budget || 10000,
    travelers: 1,
    interests: [],
  });

  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [expandedSections, setExpandedSections] = useState({});
  const [showFromCal, setShowFromCal] = useState(false);
  const [showToCal, setShowToCal] = useState(false);

  const set = (key, val) => {
    setForm(p => {
      let newState = { ...p, [key]: val };

      // Validate that days don't exceed the chosen date range
      if (newState.from_date && newState.to_date) {
        const diff = differenceInDays(parseISO(newState.to_date), parseISO(newState.from_date)) + 1;
        if (diff > 0 && newState.days > diff) {
          if (key === 'days') {
            toast.info(`Adjusted to maximum ${diff} days between selected dates.`);
          } else if (p.days > diff) {
            toast.info(`Days reduced to ${diff} to fit the selected date range.`);
          }
          newState.days = diff;
        }
      }
      return newState;
    });
  };
  const toggleSection = key => setExpandedSections(p => ({ ...p, [key]: !p[key] }));

  const handleSubmit = async () => {
    if (!form.destination || !form.days) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await api.post('/ai/advanced-plan', form);
      setResult(res.data);
    } catch {
      setResult({ error: 'Failed to generate your plan. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const onlineCount = result?.pipeline_status
    ? Object.values(result.pipeline_status).filter(v => v === '✅').length
    : 0;

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-20">

      {/* ── Development Status Banner ── */}
      <div className="rounded-2xl border border-amber-500/20 bg-amber-500/[0.05] p-5 flex items-center gap-4 animate-in slide-in-from-top-4 duration-700">
        <div className="w-10 h-10 rounded-xl bg-amber-500/10 flex items-center justify-center shrink-0">
          <AlertTriangle className="w-5 h-5 text-amber-500" />
        </div>
        <div className="space-y-1">
          <p className="text-[13px] font-bold text-amber-600 dark:text-amber-400">Under Development</p>
          <p className="text-[12px] text-amber-600/80 dark:text-amber-400/80 leading-relaxed">
            The Advanced AI Planner is currently in early beta. Some features like real-time flight bookings and hotel deep-scans are being refined. Feel free to give it a try and share your feedback!
          </p>
        </div>
      </div>

      {/* ── Header ── */}
      <div className="flex items-center justify-between gap-4 pb-7 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
              <Navigation className="w-4 h-4 text-[#d97757]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
              Advanced Planner
            </h1>
          </div>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
            Multi-agent AI planning with real-time flights, hotels, weather and more.
          </p>
        </div>
        <Link
          to="/explore"
          className="hidden md:flex items-center gap-2 px-4 py-2 rounded-xl text-[13px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150"
        >
          Explore places <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* ── Form ── */}
      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
        <div className="p-6 md:p-8 space-y-8">

          {/* Destination section */}
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Destination</span>
              <div className="h-px flex-1 bg-black/[0.05] dark:bg-white/[0.05]" />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className={labelCls}>Where to?</label>
                <div className="relative">
                  <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                  <input
                    placeholder="e.g. Kyoto, Japan"
                    className={cn(inputCls, 'pl-9 h-11')}
                    value={form.destination}
                    onChange={e => set('destination', e.target.value)}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Travelling from <span className="font-normal text-[#7c7269] dark:text-[#8a8278]">(optional)</span></label>
                <div className="relative">
                  <Navigation className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                  <input
                    placeholder="e.g. Mumbai"
                    className={cn(inputCls, 'pl-9 h-11')}
                    value={form.source}
                    onChange={e => set('source', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-1">
                <label className={labelCls}>Travel dates</label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => { setShowFromCal(!showFromCal); setShowToCal(false); }}
                      className={cn(inputCls, "flex items-center justify-start text-left font-normal px-2.5", !form.from_date && "text-[#7c7269]/60")}
                    >
                      <Sparkles className="mr-2 h-3.5 w-3.5 opacity-50 shrink-0" />
                      <span className="truncate">{form.from_date ? format(parseISO(form.from_date), "MMM d, yyyy") : "Start date"}</span>
                    </button>
                    {showFromCal && (
                      <div className="absolute top-full left-0 mt-2 z-[110] p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                        <CalendarUI
                          mode="single"
                          selected={form.from_date ? parseISO(form.from_date) : null}
                          onSelect={(date) => {
                            if (date) set('from_date', format(date, "yyyy-MM-dd"));
                            setShowFromCal(false);
                          }}
                          disabled={(date) => date < startOfDay(new Date())}
                          initialFocus
                        />
                      </div>
                    )}
                  </div>

                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => { setShowToCal(!showToCal); setShowFromCal(false); }}
                      className={cn(inputCls, "flex items-center justify-start text-left font-normal px-2.5", !form.to_date && "text-[#7c7269]/60")}
                    >
                      <Sparkles className="mr-2 h-3.5 w-3.5 opacity-50 shrink-0" />
                      <span className="truncate">{form.to_date ? format(parseISO(form.to_date), "MMM d, yyyy") : "End date"}</span>
                    </button>
                    {showToCal && (
                      <div className="absolute top-full right-0 mt-2 z-[110] p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                        <CalendarUI
                          mode="single"
                          selected={form.to_date ? parseISO(form.to_date) : null}
                          onSelect={(date) => {
                            if (date) set('to_date', format(date, "yyyy-MM-dd"));
                            setShowToCal(false);
                          }}
                          disabled={(date) => date < startOfDay(new Date()) || (form.from_date && date < startOfDay(parseISO(form.from_date)))}
                          initialFocus
                        />
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div>
                <label className={labelCls}>Duration (days)</label>
                <input type="number" min={1} max={30} className={cn(inputCls, 'text-center')} value={form.days} onChange={e => set('days', parseInt(e.target.value) || 1)} />
              </div>
              <div>
                <label className={labelCls}>Budget (₹)</label>
                <div className="relative">
                  <DollarSign className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                  <input type="number" className={cn(inputCls, 'pl-9')} value={form.budget} onChange={e => set('budget', parseInt(e.target.value) || 0)} />
                </div>
              </div>
            </div>
          </div>

          {/* Vibe + Crew */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">

            {/* Vibe */}
            <div className="lg:col-span-2 space-y-4">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Trip style</span>
                <div className="h-px flex-1 bg-black/[0.05] dark:bg-white/[0.05]" />
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {VIBES.map(v => (
                  <button
                    key={v.key}
                    onClick={() => set('vibe', v.key)}
                    className={cn(
                      'flex flex-col items-center gap-2 p-4 rounded-xl border transition-all duration-150',
                      form.vibe === v.key
                        ? 'bg-[#1a1816] dark:bg-[#f0ede6] border-[#1a1816] dark:border-[#f0ede6] text-white dark:text-[#1a1816]'
                        : 'bg-[#faf8f0] dark:bg-[#141312] border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                    )}
                  >
                    <v.icon className="w-5 h-5" />
                    <span className="text-[11px] font-medium">{v.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Crew + submit */}
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Travellers</span>
                <div className="h-px flex-1 bg-black/[0.05] dark:bg-white/[0.05]" />
              </div>

              <div className="p-4 rounded-xl border border-black/[0.07] dark:border-white/[0.06] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]">People</span>
                  <span className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{form.travelers}</span>
                </div>
                <input
                  type="range" min={1} max={10}
                  className="w-full h-1.5 rounded-full bg-black/[0.06] dark:bg-white/[0.06] appearance-none cursor-pointer accent-[#d97757]"
                  value={form.travelers}
                  onChange={e => set('travelers', parseInt(e.target.value))}
                />
                <div className="flex justify-between text-[10px] text-[#7c7269] dark:text-[#8a8278]">
                  <span>1</span><span>10</span>
                </div>
              </div>

              <button
                onClick={handleSubmit}
                disabled={loading || !form.destination}
                className={cn(
                  'w-full h-11 rounded-xl text-[13px] font-semibold',
                  'flex items-center justify-center gap-2',
                  'bg-[#d97757] text-white',
                  'shadow-[0_2px_12px_rgba(217,119,87,0.30)]',
                  'hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px',
                  'active:translate-y-0',
                  'disabled:opacity-50 disabled:pointer-events-none',
                  'transition-all duration-150'
                )}
              >
                {loading
                  ? <><Loader2 className="w-4 h-4 animate-spin" /> Generating…</>
                  : <><Sparkles className="w-4 h-4" /> Generate itinerary</>
                }
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Loading state ── */}
      {loading && (
        <div className="rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] p-12 flex flex-col items-center gap-8">
          {/* Spinner */}
          <div className="relative w-16 h-16">
            <div className="absolute inset-0 rounded-full border-[3px] border-black/[0.05] dark:border-white/[0.05]" />
            <div className="absolute inset-0 rounded-full border-[3px] border-t-[#d97757] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
            <div className="absolute inset-0 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#d97757]" />
            </div>
          </div>

          <div className="text-center space-y-1.5">
            <h3 className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] animate-pulse">
              Building your itinerary…
            </h3>
            <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">
              Gathering flights, hotels, weather and local data in parallel.
            </p>
          </div>

          {/* Pipeline icons */}
          <div className="flex items-center gap-3 flex-wrap justify-center">
            {Object.entries(PIPELINE_ICONS).map(([key, Icon], idx) => (
              <div key={key} className="flex flex-col items-center gap-1.5">
                <div className={cn(
                  'w-10 h-10 rounded-xl border flex items-center justify-center transition-all duration-500',
                  idx < 4
                    ? 'bg-[#d97757] border-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.30)]'
                    : 'bg-black/[0.03] dark:bg-white/[0.03] border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278]'
                )}>
                  <Icon className="w-4 h-4" />
                </div>
                <span className="text-[9px] font-medium text-[#7c7269] dark:text-[#8a8278] capitalize">{key}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Results ── */}
      {result && !result.error && (
        <div className="space-y-6 animate-in slide-in-from-bottom-4 duration-500">

          {/* Pipeline status bar */}
          {result.pipeline_status && (
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-[#1a1816] dark:bg-[#f0ede6] overflow-hidden">
              <div className="px-6 py-4 border-b border-white/10 dark:border-black/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-[13px] font-semibold text-white dark:text-[#1a1816]">
                    Plan ready
                  </span>
                </div>
                <span className="text-[11px] font-medium text-white/60 dark:text-[#1a1816]/60">
                  {onlineCount} of 7 data sources active
                </span>
              </div>
              <div className="px-6 py-4 grid grid-cols-4 sm:grid-cols-7 gap-3">
                {Object.entries(result.pipeline_status).map(([key, status]) => {
                  const Icon = PIPELINE_ICONS[key] || Sparkles;
                  const ok = status === '✅';
                  const warn = status === '⚠️';
                  return (
                    <div key={key} className={cn(
                      'flex flex-col items-center gap-1.5 p-3 rounded-xl border transition-all',
                      ok ? 'bg-white/[0.06] dark:bg-black/[0.06] border-emerald-500/25' :
                        warn ? 'bg-white/[0.03] dark:bg-black/[0.03] border-amber-500/25' :
                          'bg-white/[0.02] dark:bg-black/[0.02] border-white/10 dark:border-black/10'
                    )}>
                      <Icon className={cn('w-4 h-4',
                        ok ? 'text-emerald-400' : warn ? 'text-amber-400' : 'text-white/30 dark:text-black/30'
                      )} />
                      <span className="text-[9px] font-medium text-white/50 dark:text-black/50 capitalize">{key}</span>
                      <span className="text-[11px]">{status}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Result sections grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-4">
              {result.weather && !result.weather.error && (
                <SectionCard icon={Cloud} title="Weather forecast" sectionKey="weather" expandedSections={expandedSections} toggleSection={toggleSection}>
                  <pre className="text-[11px] text-[#7c7269] dark:text-[#8a8278] whitespace-pre-wrap bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] p-4 rounded-xl max-h-[220px] overflow-y-auto font-mono">
                    {JSON.stringify(result.weather, null, 2)}
                  </pre>
                </SectionCard>
              )}
              {result.transport && !result.transport.error && (
                <SectionCard icon={Train} title="Transport options" sectionKey="transport" expandedSections={expandedSections} toggleSection={toggleSection}>
                  <pre className="text-[11px] text-[#7c7269] dark:text-[#8a8278] whitespace-pre-wrap bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] p-4 rounded-xl max-h-[300px] overflow-y-auto font-mono">
                    {JSON.stringify(result.transport, null, 2)}
                  </pre>
                </SectionCard>
              )}
              {result.restaurants && !result.restaurants.error && (
                <SectionCard icon={Utensils} title="Restaurants" sectionKey="restaurants" expandedSections={expandedSections} toggleSection={toggleSection}>
                  <pre className="text-[11px] text-[#7c7269] dark:text-[#8a8278] whitespace-pre-wrap bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] p-4 rounded-xl max-h-[300px] overflow-y-auto font-mono">
                    {JSON.stringify(result.restaurants, null, 2)}
                  </pre>
                </SectionCard>
              )}
            </div>

            <div className="space-y-4">
              {result.flights && !result.flights.error && (
                <SectionCard icon={Plane} title="Flights" sectionKey="flights" expandedSections={expandedSections} toggleSection={toggleSection}>
                  <div className="space-y-3">
                    {result.flights.route_info && (
                      <div className="flex items-center justify-between p-3 rounded-xl bg-[#1a1816] dark:bg-[#f0ede6]">
                        <span className="text-[12px] font-medium text-white dark:text-[#1a1816]">Route</span>
                        <span className="text-[12px] text-white/60 dark:text-[#1a1816]/60">
                          {result.flights.route_info.distance_km || '—'} km · {result.flights.route_info.est_flight_time || '—'}
                        </span>
                      </div>
                    )}
                    {result.flights.booking_links && (
                      <div className="grid grid-cols-2 gap-2">
                        {Object.entries(result.flights.booking_links).map(([site, url]) => (
                          <button
                            key={site}
                            onClick={() => window.open(url, '_blank')}
                            className="group flex items-center justify-between px-3 py-2 rounded-lg border border-black/[0.07] dark:border-white/[0.06] text-[12px] font-medium text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150"
                          >
                            {site.replace(/_/g, ' ')}
                            <ExternalLink className="w-3 h-3 group-hover:translate-x-0.5 transition-transform duration-150" />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </SectionCard>
              )}
              {result.hotels && !result.hotels.error && (
                <SectionCard icon={Hotel} title="Hotels" sectionKey="hotels" expandedSections={expandedSections} toggleSection={toggleSection}>
                  <pre className="text-[11px] text-[#7c7269] dark:text-[#8a8278] whitespace-pre-wrap bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] p-4 rounded-xl max-h-[300px] overflow-y-auto font-mono">
                    {JSON.stringify(result.hotels, null, 2)}
                  </pre>
                </SectionCard>
              )}
              {result.hospitals && !result.hospitals.error && (
                <SectionCard icon={Hospital} title="Nearby hospitals" sectionKey="hospitals" expandedSections={expandedSections} toggleSection={toggleSection}>
                  <pre className="text-[11px] text-[#7c7269] dark:text-[#8a8278] whitespace-pre-wrap bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] p-4 rounded-xl max-h-[220px] overflow-y-auto font-mono">
                    {JSON.stringify(result.hospitals, null, 2)}
                  </pre>
                </SectionCard>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── Error state ── */}
      {result?.error && (
        <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-red-200/70 dark:border-red-500/20 bg-red-50/50 dark:bg-red-500/[0.04]">
          <div className="w-12 h-12 rounded-2xl bg-red-100 dark:bg-red-500/10 flex items-center justify-center mb-4">
            <AlertTriangle className="w-6 h-6 text-red-500" />
          </div>
          <h3 className="text-[15px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1.5">
            Something went wrong
          </h3>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] max-w-sm mb-6 leading-relaxed">
            {result.error}
          </p>
          <button
            onClick={() => setResult(null)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px transition-all duration-150"
          >
            Try again
          </button>
        </div>
      )}

    </div>
  );
};

export default AdvancedPlanner;