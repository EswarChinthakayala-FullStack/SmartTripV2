import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles, Map as MapIcon, Calendar, Wallet,
  MapPin, Globe, CheckCircle2, ArrowLeft, Info,
  Minus, X, Compass, Mountain, Palmtree, Camera, Coffee,
  Loader2, Cloud, Search
} from 'lucide-react';
import api from '../api';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { format, parseISO, differenceInDays, startOfDay, addDays } from "date-fns";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

const themes = [
  { name: 'Adventure Trip', icon: Mountain },
  { name: 'Island Paradise', icon: Palmtree },
  { name: 'City Explorer', icon: Camera },
  { name: 'Relax & Chill', icon: Coffee },
];

/* Shared input class */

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

/* ══════════════════════════════════════════
   AI PLANNER
══════════════════════════════════════════ */
const AiPlanner = () => {
  const [formData, setFormData] = useState({
    destination: '', source: '', days: 5,
    theme: 'Adventure Trip', activities: '',
    departure_date: format(new Date(), 'yyyy-MM-dd'), 
    return_date: format(addDays(new Date(), 5), 'yyyy-MM-dd'),
    budget: 'Standard', budget_numeric: '', travelers: 1,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [step, setStep] = useState(1);
  const [allPlaces, setAllPlaces] = useState([]);
  const [selectedPlaces, setSelectedPlaces] = useState([]);
  const [visibleCount, setVisibleCount] = useState(10);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All');
  const [expandedPlace, setExpandedPlace] = useState(null);
  const [showDepCal, setShowDepCal] = useState(false);
  const [showRetCal, setShowRetCal] = useState(false);
  const [liveLogs, setLiveLogs] = useState([]);
  const [citySuggestions, setCitySuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const navigate = useNavigate();

  /* Loading state handled via liveLogs */

  const set = (key, val) => {
    setFormData(p => {
      let newState = { ...p, [key]: val };

      // Validate that days don't exceed the chosen date range
      if (newState.departure_date && newState.return_date) {
        const diff = differenceInDays(parseISO(newState.return_date), parseISO(newState.departure_date)) + 1;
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

    if (key === 'destination' && val.length > 2) {
      debouncedSearch(val);
    } else if (key === 'destination') {
      setCitySuggestions([]);
      setShowSuggestions(false);
    }
  };

  const debouncedSearch = React.useCallback(
    (() => {
      let timeout;
      return (q) => {
        if (timeout) clearTimeout(timeout);
        timeout = setTimeout(async () => {
          try {
            const { data } = await api.get(`/trip/search-city?q=${encodeURIComponent(q)}`);
            setCitySuggestions(data.results || []);
            setShowSuggestions(true);
          } catch (err) {
            setCitySuggestions([]);
          }
        }, 300);
      };
    })(),
    []
  );

  const fetchPlaces = async () => {
    if (!formData.destination) { setError('Please enter a destination first.'); return; }
    setLoading(true);
    setError('');
    try {
      // Fetch a large pool of 60-100 places once for local pagination/filtering
      const { data } = await api.post('/trip/explore-places', { location: formData.destination, limit: 100 });
      if (data?.places?.length > 0) {
        setAllPlaces(data.places);
        if (step === 1) setStep(2);
      } else {
        setError('No places found for this destination.');
      }
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleViewDetails = async (place) => {
    setExpandedPlace({ ...place, summary: '', image_url: '', loading: true });
    try {
      const { data } = await api.post('/trip/place-details', { place_name: place.name });
      setExpandedPlace({ ...place, ...data, loading: false });
    } catch {
      setExpandedPlace({ ...place, summary: 'Details unavailable.', loading: false });
    }
  };

  const togglePlace = (place) => {
    setSelectedPlaces(prev =>
      prev.find(p => p.name === place.name)
        ? prev.filter(p => p.name !== place.name)
        : [...prev, place]
    );
  };

  const handleLoadMore = () => {
    setVisibleCount(prev => prev + 10);
  };

  const categories = ['All', ...new Set(allPlaces.map(p => p.category).filter(Boolean))];

  const filteredPlaces = allPlaces.filter(p => {
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (p.category && p.category.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesCat = categoryFilter === 'All' || p.category === categoryFilter;
    return matchesSearch && matchesCat;
  });

  const displayPlaces = filteredPlaces.slice(0, visibleCount);

  const handleGenerateTrip = async (e) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');
    setLiveLogs(['Initializing SmartTrip AI Engine...', 'Waking up agents...']);
    
    const budgetMap = { 'Economy': 500, 'Standard': 1500, 'Luxury': 5000 };
    const finalBudget = formData.budget_numeric ? parseFloat(formData.budget_numeric) : (budgetMap[formData.budget] * (formData.days || 1));

    const payload = {
      ...formData,
      budget: finalBudget, 
      preferences: { budget_level: formData.budget },
      interests: formData.activities.split(',').map(s => s.trim()).filter(Boolean),
      selected_places: selectedPlaces,
    };

    try {
      const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || '/api'}/trip/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error('Failed to start generation');

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let done = false;

      while (!done) {
        const { value, done: readerDone } = await reader.read();
        done = readerDone;
        if (value) {
          const chunk = decoder.decode(value, { stream: true });
          const lines = chunk.split('\n').filter(l => l.trim());
          
          for (const line of lines) {
            try {
              const data = JSON.parse(line);
              if (data.log) {
                setLiveLogs(prev => [...prev.slice(-3), data.log]);
              }
              if (data.trip_id) {
                navigate(`/itinerary/${data.trip_id}?new=true`);
                return;
              }
              if (data.error) {
                setError(data.error);
                setLoading(false);
                return;
              }
            } catch (err) {
              // Partial JSON chunk, skip
            }
          }
        }
      }
    } catch (err) {
      console.error('Stream error:', err);
      setError('Failed to generate itinerary. Using fallback...');
      setLoading(false);
    }
  };

  const agents = [
    { id: 'finance', name: 'Analyst Agent', model: 'Gemini 1.5 Pro', icon: Wallet, logs: ['budget', 'estimate', 'finance'] },
    { id: 'geo', name: 'Geo Agent', model: 'Claude 3.5 Sonnet', icon: MapPin, logs: ['resolving', 'location', 'geocode'] },
    { id: 'scout', name: 'Scout Agent', model: 'GPT-4o', icon: Search, logs: ['fetching', 'attractions', 'osm', 'scraper'] },
    { id: 'intel', name: 'Intel Agent', model: 'Gemini 1.5 Pro', icon: Globe, logs: ['enriching', 'popularity', 'wikipedia'] },
    { id: 'stay', name: 'Stay Agent', model: 'Claude 3.5 Sonnet', icon: Coffee, logs: ['hotels', 'accommodation'] },
    { id: 'weather', name: 'Aero Agent', model: 'GPT-4o', icon: Cloud, logs: ['weather', 'forecast'] },
    { id: 'route', name: 'Orchestrator', model: 'SmartTrip V4', icon: Sparkles, logs: ['clustering', 'zones', 'optimizing', 'route'] },
  ];

  // Helper to determine if an agent is currently active or completed
  const getAgentStatus = (agentId, agentLogs, index) => {
    const lastLog = liveLogs[liveLogs.length - 1]?.toLowerCase() || '';
    const isMatched = agentLogs.some(keyword => lastLog.includes(keyword));
    const hasHistory = liveLogs.some(log => agentLogs.some(keyword => log.toLowerCase().includes(keyword)));
    
    // Check if any agent FOLLOWING this one in the list has already started
    const subsequentAgentStarted = agents.slice(index + 1).some(aheadAgent => 
      liveLogs.some(log => aheadAgent.logs.some(keyword => log.toLowerCase().includes(keyword)))
    );

    if (isMatched) return 'active';
    if (hasHistory || subsequentAgentStarted) return 'completed';
    return 'pending';
  };

  return (
    <div className="max-w-[1440px] mx-auto space-y-8 animate-in fade-in duration-500 pb-20 px-6">

{/* ── Loading overlay ── */}
      {loading && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#fffdf5] dark:bg-[#121110] transition-colors duration-500">
          <div className="max-w-sm w-full mx-6 flex flex-col items-center gap-10">

            {/* ── Agent icon row ── */}
            <div className="flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-600">
              {agents.map((agent, i) => {
                const status = getAgentStatus(agent.id, agent.logs, i);
                const Icon = agent.icon || Globe;

                return (
                  <div key={agent.id} className="flex flex-col items-center gap-2">
                    {/* Icon bubble */}
                    <div className={cn(
                      'relative w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-500',
                      status === 'completed'
                        ? 'bg-[#d97757]/10 border border-[#d97757]/20'
                        : status === 'active'
                        ? 'bg-white dark:bg-[#1c1b18] border border-[#d97757]/40 shadow-[0_0_0_4px_rgba(217,119,87,0.08)] scale-110'
                        : 'bg-[#faf8f0] dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06] opacity-35'
                    )}>
                      {status === 'completed' ? (
                        <CheckCircle2 className="w-5 h-5 text-[#d97757]" />
                      ) : (
                        <Icon className={cn(
                          'w-5 h-5 transition-colors duration-300',
                          status === 'active' ? 'text-[#d97757]' : 'text-[#7c7269] dark:text-[#8a8278]'
                        )} />
                      )}

                      {/* Spinning ring on active */}
                      {status === 'active' && (
                        <div className="absolute inset-[-3px] rounded-2xl border-2 border-transparent border-t-[#d97757] animate-spin" />
                      )}
                    </div>

                    {/* Dot indicator */}
                    <div className={cn(
                      'w-1 h-1 rounded-full transition-all duration-500',
                      status === 'active'    ? 'bg-[#d97757] scale-125'       :
                      status === 'completed' ? 'bg-[#d97757]/40'              :
                                              'bg-black/10 dark:bg-white/10'
                    )} />
                  </div>
                );
              })}
            </div>

            {/* ── Main message block ── */}
            <div className="w-full space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-700">

              {/* Active agent name + status */}
              {(() => {
                const activeAgent  = agents.find((a, i) => getAgentStatus(a.id, a.logs, i) === 'active');
                const doneCount    = agents.filter((a, i) => getAgentStatus(a.id, a.logs, i) === 'completed').length;
                const displayAgent = activeAgent || agents[agents.length - 1];
                const Icon         = displayAgent?.icon || Globe;

                return (
                  <div className="space-y-1.5">
                    <div className="flex items-center gap-2">
                      <div className="w-5 h-5 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
                        <Icon className="w-3 h-3 text-[#d97757]" />
                      </div>
                      <span className="text-[12px] font-semibold text-[#d97757]">
                        {displayAgent?.name || 'SmartTrip AI'}
                      </span>
                      <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                        · {doneCount}/{agents.length} complete
                      </span>
                    </div>

                    <h2 className="text-[22px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-snug">
                      Curating your<br />perfect trip
                    </h2>
                    <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                      Our AI agents are working together to plan every detail of your journey.
                    </p>
                  </div>
                );
              })()}

              {/* Progress bar */}
              <div className="space-y-2">
                <div className="h-1.5 w-full rounded-full bg-[#faf8f0] dark:bg-[#1c1b18] border border-black/[0.05] dark:border-white/[0.05] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#d97757] transition-all duration-700 ease-out"
                    style={{
                      width: `${Math.round(
                        (agents.filter((a, i) => getAgentStatus(a.id, a.logs, i) === 'completed').length / agents.length) * 100
                      )}%`
                    }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-[#7c7269]/60 dark:text-[#8a8278]/60">
                  <span>Planning in progress</span>
                  <span>
                    {Math.round(
                      (agents.filter((a, i) => getAgentStatus(a.id, a.logs, i) === 'completed').length / agents.length) * 100
                    )}%
                  </span>
                </div>
              </div>

              {/* Live log line */}
              <div className="flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#faf8f0] dark:bg-[#1c1b18] border border-black/[0.06] dark:border-white/[0.05]">
                {/* Typing cursor dots */}
                <div className="flex items-center gap-0.5 pt-[3px] shrink-0">
                  <span className="w-1 h-1 rounded-full bg-[#d97757] animate-bounce [animation-delay:-0.3s]" />
                  <span className="w-1 h-1 rounded-full bg-[#d97757] animate-bounce [animation-delay:-0.15s]" />
                  <span className="w-1 h-1 rounded-full bg-[#d97757] animate-bounce" />
                </div>
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed truncate">
                  {liveLogs[liveLogs.length - 1] || 'Initialising agents…'}
                </p>
              </div>
            </div>

          </div>
        </div>
      )}

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-[#d97757]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Trip Planner
          </h1>
        </div>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
          Tell us where you want to go and we'll build your perfect itinerary.
        </p>
      </div>

      {/* ════════════════════════════════
          STEP 1 — Parameters
      ════════════════════════════════ */}
      {step === 1 && !loading && (
        <form onSubmit={e => { e.preventDefault(); fetchPlaces(); }} className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Left (2/3) */}
          <div className="lg:col-span-2 space-y-5">

            {error && (
              <div className="flex items-center gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-500/[0.08] border border-red-200/70 dark:border-red-500/20">
                <Info className="w-4 h-4 text-red-500 shrink-0" />
                <p className="text-[12px] text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}

            {/* Destination card */}
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
              <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
                <Globe className="w-3.5 h-3.5 text-[#d97757]" />
                <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Destination</span>
              </div>
              <div className="p-5 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className={labelCls}>Where to?</label>
                    <div className="relative">
                      <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                      <input
                        placeholder="e.g. Kyoto, Japan"
                        className={cn(inputCls, 'pl-9')}
                        value={formData.destination}
                        onChange={e => set('destination', e.target.value)}
                        onFocus={() => { if (citySuggestions.length > 0) setShowSuggestions(true); }}
                        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
                        required
                        autoComplete="off"
                      />
                      {showSuggestions && citySuggestions.length > 0 && (
                        <div className="absolute top-full left-0 right-0 mt-2 z-[150] rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl overflow-hidden animate-in fade-in zoom-in-95">
                          {citySuggestions.map((city, idx) => (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => {
                                setFormData(p => ({ ...p, destination: city.display_name }));
                                setCitySuggestions([]);
                                setShowSuggestions(false);
                              }}
                              className="w-full px-4 py-2.5 text-left text-[13px] hover:bg-[#faf8f0] dark:hover:bg-[#141312] transition-colors border-b border-black/[0.03] dark:border-white/[0.03] last:border-0"
                            >
                              <div className="font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{city.display_name.split(',')[0]}</div>
                              <div className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate">{city.display_name.split(',').slice(1).join(',')}</div>
                            </button>
                          ))}
                        </div>
                      )}

                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Travelling from <span className="text-[#7c7269] dark:text-[#8a8278] font-normal">(optional)</span></label>
                    <input
                      placeholder="e.g. Mumbai"
                      className={inputCls}
                      value={formData.source}
                      onChange={e => set('source', e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="md:col-span-2">
                    <label className={labelCls}>Travel dates</label>
                    <div className="grid grid-cols-2 gap-2">
                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => { setShowDepCal(!showDepCal); setShowRetCal(false); }}
                          className={cn(inputCls, "flex items-center justify-start text-left font-normal", !formData.departure_date && "text-[#7c7269]/60")}
                        >
                          <Calendar className="mr-2 h-4 w-4 opacity-50" />
                          {formData.departure_date ? format(parseISO(formData.departure_date), "PPP") : <span>Pick a date</span>}
                        </button>
                        {showDepCal && (
                          <div className="absolute top-full left-0 mt-2 z-[110] p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                            <CalendarUI
                              mode="single"
                              selected={formData.departure_date ? parseISO(formData.departure_date) : null}
                              disabled={(date) => date < startOfDay(new Date())}
                              onSelect={(date) => {
                                if (date) set('departure_date', format(date, "yyyy-MM-dd"));
                                setShowDepCal(false);
                              }}
                              initialFocus
                            />
                          </div>
                        )}
                      </div>

                      <div className="relative">
                        <button
                          type="button"
                          onClick={() => { setShowRetCal(!showRetCal); setShowDepCal(false); }}
                          className={cn(inputCls, "flex items-center justify-start text-left font-normal", !formData.return_date && "text-[#7c7269]/60")}
                        >
                          <Calendar className="mr-2 h-4 w-4 opacity-50" />
                          {formData.return_date ? format(parseISO(formData.return_date), "PPP") : <span>Pick a date</span>}
                        </button>
                        {showRetCal && (
                          <div className="absolute top-full right-0 mt-2 z-[110] p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                            <CalendarUI
                              mode="single"
                              selected={formData.return_date ? parseISO(formData.return_date) : null}
                              disabled={(date) => 
                                date < startOfDay(new Date()) || 
                                (formData.departure_date && date < startOfDay(parseISO(formData.departure_date)))
                              }
                              onSelect={(date) => {
                                if (date) set('return_date', format(date, "yyyy-MM-dd"));
                                setShowRetCal(false);
                              }}
                              initialFocus
                            />
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Duration (days)</label>
                    <input
                      type="number" min="1" max="31"
                      className={cn(inputCls, 'text-center')}
                      value={formData.days}
                      onChange={e => set('days', parseInt(e.target.value) || '')}
                      required
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Theme card */}
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
              <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
                <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Trip style</span>
              </div>
              <div className="p-5">
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  {themes.map(t => (
                    <button
                      key={t.name} type="button"
                      onClick={() => set('theme', t.name)}
                      className={cn(
                        'flex flex-col items-center gap-2.5 p-4 rounded-xl border transition-all duration-150',
                        formData.theme === t.name
                          ? 'bg-[#1a1816] dark:bg-[#f0ede6] border-[#1a1816] dark:border-[#f0ede6] text-white dark:text-[#1a1816]'
                          : 'bg-[#faf8f0] dark:bg-[#141312] border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                      )}
                    >
                      <t.icon className="w-5 h-5" />
                      <span className="text-[11px] font-medium text-center leading-tight">{t.name}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Right (1/3) */}
          <div className="space-y-5">
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
              <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
                <Wallet className="w-3.5 h-3.5 text-[#d97757]" />
                <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Preferences</span>
              </div>
              <div className="p-5 space-y-5">
                <div>
                  <label className={labelCls}>Budget Level</label>
                  <div className="flex p-1 bg-[#faf8f0] dark:bg-[#141312] rounded-lg border border-black/[0.07] dark:border-white/[0.06] mb-3">
                    {['Economy', 'Standard', 'Luxury'].map(b => (
                      <button
                        key={b} type="button"
                        onClick={() => set('budget', b)}
                        className={cn(
                          'flex-1 py-1.5 text-[11px] font-medium rounded-md transition-all duration-150',
                          formData.budget === b
                            ? 'bg-white dark:bg-[#1c1b18] text-[#1a1816] dark:text-[#f0ede6] shadow-sm border border-black/[0.06] dark:border-white/[0.06]'
                            : 'text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                        )}
                      >{b}</button>
                    ))}
                  </div>
                  <div>
                    <label className={labelCls}>Specific Budget <span className="text-[10px] opacity-60">(Optional ₹)</span></label>
                    <input
                      type="number"
                      placeholder="e.g. 50000"
                      className={inputCls}
                      value={formData.budget_numeric}
                      onChange={e => set('budget_numeric', e.target.value)}
                    />
                  </div>
                </div>

                {/* Travelers */}
                <div>
                  <label className={labelCls}>Travellers</label>
                  <Select
                    value={formData.travelers.toString()}
                    onValueChange={(val) => set('travelers', parseInt(val))}
                  >
                    <SelectTrigger className={inputCls}>
                      <SelectValue placeholder="Select travellers" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Solo</SelectItem>
                      <SelectItem value="2">Couple</SelectItem>
                      <SelectItem value="4">Small group (4)</SelectItem>
                      <SelectItem value="6">Large group (6+)</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Activities */}
                <div>
                  <label className={labelCls}>Interests <span className="text-[#7c7269] dark:text-[#8a8278] font-normal">(comma separated)</span></label>
                  <input
                    placeholder="e.g. hiking, street food, temples"
                    className={inputCls}
                    value={formData.activities}
                    onChange={e => set('activities', e.target.value)}
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full h-11 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0 transition-all duration-150 flex items-center justify-center gap-2"
            >
              <Compass className="w-4 h-4" />
              Explore places
            </button>
          </div>
        </form>
      )}

      {/* ════════════════════════════════
          STEP 2 — Place selection
      ════════════════════════════════ */}
      {step === 2 && !loading && (
        <div className="flex flex-col lg:flex-row gap-6 h-auto lg:h-[calc(100vh-210px)] min-h-0 w-full animate-in fade-in duration-500 overflow-visible lg:overflow-hidden">

          {/* Place feed */}
          <div className="flex-1 flex flex-col gap-5 min-h-[400px] lg:min-h-0 min-w-0">
            {/* Sub-header */}
            <div className="space-y-4 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => setStep(1)}
                    className="w-8 h-8 rounded-lg border border-black/[0.07] dark:border-white/[0.06] flex items-center justify-center text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150"
                  >
                    <ArrowLeft className="w-4 h-4" />
                  </button>
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">
                      Pick your places
                    </h2>
                    <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">
                      Found {filteredPlaces.length} results near {formData.destination}
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleGenerateTrip}
                  disabled={selectedPlaces.length === 0}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px disabled:opacity-50 disabled:pointer-events-none transition-all duration-150"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Generate trip ({selectedPlaces.length})
                </button>
              </div>

              {/* Filters & Search */}
              <div className="flex flex-col md:flex-row gap-3 items-start md:items-center">
                <div className="relative w-full md:w-80 shrink-0">
                  <Compass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                  <input
                    placeholder="Search attractions..."
                    className={cn(inputCls, "pl-9")}
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </div>
                <div className="flex-1 flex gap-1.5 overflow-x-auto pb-1 scrollbar-none w-full min-w-0">
                  {categories.slice(0, 10).map(cat => (
                    <button
                      key={cat}
                      onClick={() => { setCategoryFilter(cat); setVisibleCount(10); }}
                      className={cn(
                        "px-3 py-1.5 rounded-full text-[11px] font-medium whitespace-nowrap transition-all duration-150",
                        categoryFilter === cat
                          ? "bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816]"
                          : "bg-black/[0.04] dark:bg-white/[0.04] text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.08] dark:hover:bg-white/[0.08]"
                      )}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex-1 lg:overflow-y-auto pr-2 space-y-5 pb-12 min-h-0 scrollbar-thin scrollbar-thumb-black/[0.1] dark:scrollbar-thumb-white/[0.1]">
              <div className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-4">
                {displayPlaces.map((place, idx) => {
                  const isSelected = !!selectedPlaces.find(p => p.name === place.name);
                  return (
                    <div
                      key={idx}
                      onClick={() => togglePlace(place)}
                      className={cn(
                        'relative group flex gap-3.5 p-4 rounded-xl border cursor-pointer transition-all duration-150',
                        isSelected
                          ? 'border-[#d97757]/40 bg-[#d97757]/[0.04] dark:bg-[#d97757]/[0.06]'
                          : 'border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] hover:border-[#d97757]/25 hover:shadow-[0_2px_12px_rgba(217,119,87,0.07)]'
                      )}
                    >
                      <div className="w-12 h-12 rounded-xl bg-[#d97757]/10 dark:bg-[#d97757]/15 flex items-center justify-center shrink-0 text-[12px] font-semibold text-[#d97757]">
                        {idx + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{place.name}</p>
                        <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate flex items-center gap-1 mt-0.5">
                          <MapPin className="w-3 h-3 shrink-0" />
                          {place.address?.split(',')[0] || 'Unknown area'}
                        </p>
                        <div className="flex flex-wrap items-center gap-2.5 mt-3">
                          <span className="px-2.5 py-0.5 rounded-md bg-black/[0.04] dark:bg-white/[0.05] text-[10px] font-medium text-[#7c7269] dark:text-[#8a8278] border border-black/[0.05] dark:border-white/[0.05] whitespace-nowrap">
                            {place.category || 'Attraction'}
                          </span>
                          <button
                            onClick={e => { e.stopPropagation(); handleViewDetails(place); }}
                            className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors duration-150"
                          >
                            View details
                          </button>
                        </div>
                      </div>
                      {isSelected && (
                        <div className="absolute top-2.5 right-2.5 w-5 h-5 rounded-full bg-[#d97757] flex items-center justify-center shadow-sm">
                          <CheckCircle2 className="w-3 h-3 text-white" />
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {visibleCount < filteredPlaces.length && (
                <button
                  onClick={handleLoadMore}
                  className="w-full py-4 rounded-xl text-[12px] font-semibold text-[#7c7269] dark:text-[#8a8278] border border-dashed border-black/[0.1] dark:border-white/[0.1] hover:border-[#d97757]/40 hover:text-[#d97757] hover:bg-[#d97757]/[0.02] transition-all duration-200"
                >
                  Load more places ({filteredPlaces.length - visibleCount} remaining)
                </button>
              )}
            </div>
          </div>

          {/* Selection panel sidebar */}
          {selectedPlaces.length > 0 && (
            <div className="w-full lg:w-80 shrink-0 flex flex-col gap-4 min-h-0 animate-in slide-in-from-right-4 duration-300">
              <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden shrink-0">
                <div className="px-4 py-3 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                    Selected
                  </span>
                  <span className="text-[11px] font-medium text-[#1a1816] dark:text-[#f0ede6]">
                    {selectedPlaces.length}
                  </span>
                </div>
                <div className="p-3 max-h-[400px] lg:max-h-none flex-1 lg:overflow-y-auto space-y-1.5 scrollbar-thin scrollbar-thumb-black/[0.1] dark:scrollbar-thumb-white/[0.1]">
                  {selectedPlaces.map((p, i) => (
                    <div key={i} className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05]">
                      <p className="text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6] truncate">{p.name}</p>
                      <button
                        onClick={() => togglePlace(p)}
                        className="w-5 h-5 rounded-full text-[#7c7269] dark:text-[#8a8278] hover:bg-red-500/10 hover:text-red-500 flex items-center justify-center transition-all duration-150 shrink-0"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Place details overlay ── */}
      {expandedPlace && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center p-4 bg-[#fffdf5]/50 dark:bg-[#121110]/50 backdrop-blur-sm animate-in fade-in duration-200">
          <div className="max-w-lg w-full rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-[0_8px_48px_rgba(0,0,0,0.15)] dark:shadow-[0_8px_48px_rgba(0,0,0,0.60)] overflow-hidden animate-in slide-in-from-bottom-4 duration-250">
            {/* Image */}
            <div className="aspect-video relative bg-black/[0.04] dark:bg-white/[0.04]">
              {expandedPlace.loading ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-[#d97757]" />
                  <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">Loading details…</span>
                </div>
              ) : expandedPlace.image_url ? (
                <img src={expandedPlace.image_url} alt={expandedPlace.name} className="w-full h-full object-cover" />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <MapPin className="w-8 h-8 text-[#7c7269]/30 dark:text-[#8a8278]/30" />
                </div>
              )}
              <button
                onClick={() => setExpandedPlace(null)}
                className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/50 text-white flex items-center justify-center hover:bg-black/70 transition-colors duration-150"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-4">
              <div className="space-y-1">
                <h2 className="text-[17px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{expandedPlace.name}</h2>
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {expandedPlace.address}
                </p>
              </div>
              <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                {expandedPlace.summary || 'No description available.'}
              </p>
              <div className="flex gap-2.5 pt-1">
                <button
                  onClick={() => { togglePlace(expandedPlace); setExpandedPlace(null); }}
                  className="flex-1 h-10 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px transition-all duration-150"
                >
                  {selectedPlaces.find(p => p.name === expandedPlace.name) ? 'Remove from list' : 'Add to trip'}
                </button>
                {expandedPlace.wiki_url && (
                  <a
                    href={expandedPlace.wiki_url} target="_blank" rel="noreferrer"
                    className="flex-1 h-10 rounded-xl text-[13px] font-medium border border-black/[0.08] dark:border-white/[0.07] text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150 flex items-center justify-center"
                  >
                    Wikipedia
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default AiPlanner;