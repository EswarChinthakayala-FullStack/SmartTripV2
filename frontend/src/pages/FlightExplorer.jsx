import React, { useState, useRef } from 'react';
import {
  Plane, Search, MapPin, Globe, Navigation,
  ExternalLink, Loader2, Database, Radio,
  ArrowRight, Sparkles, Map, Info, X, Clock,
  Calendar, CheckCircle2, Ticket, History
} from 'lucide-react';
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { format, parseISO, startOfDay } from "date-fns";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import api from '../api';
import { cn } from "@/lib/utils";
import { getAirlineLogo, getICAOCode } from '../lib/airlineData';

const FEATURES = [
  { id: 'search', label: 'Flight search', icon: Search, desc: 'Search flights with live fares' },
  { id: 'live', label: 'Live traffic', icon: Radio, desc: 'Real-time aircraft near an airport' },
  { id: 'find', label: 'Find airport', icon: MapPin, desc: 'Look up an airport by name or code' },
  { id: 'country', label: 'By country', icon: Globe, desc: 'All airports in a country' },
  { id: 'city', label: 'By city', icon: Navigation, desc: 'Airports serving a city' },
  { id: 'route', label: 'Route info', icon: ArrowRight, desc: 'Distance & flight time between two airports' },
  { id: 'nearest', label: 'Nearest', icon: Map, desc: 'Find airports closest to coordinates' },
  { id: 'booking', label: 'Book flights', icon: ExternalLink, desc: 'Direct links to booking sites' },
  { id: 'stats', label: 'DB stats', icon: Database, desc: 'Database overview & metrics' },
];

const inp = cn(
  'w-full h-10 px-3.5 rounded-lg text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
  'transition-all duration-150'
);
const lbl = 'block text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] mb-1.5';

// ─── Generic Autocomplete Component ───────────────────────────
const GenericAutocomplete = ({ label, value, onChange, onSelect, placeholder, icon: Icon = MapPin, type = 'airport' }) => {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const timer = useRef(null);

  const fetchSuggestions = async (q) => {
    if (!q || q.length < 2) { setSuggestions([]); return; }
    setLoading(true);
    try {
      const endpoint = type === 'airport' ? '/ai/flight/find-airport' : '/ai/location/search';
      const payload = type === 'airport' ? { query: q } : { params: { query: q } };
      
      const { data } = type === 'airport' 
        ? await api.post(endpoint, { ...payload, is_suggestion: true })
        : await api.get(endpoint, payload);

      setSuggestions(Array.isArray(data) ? data : []);
    } catch { 
      setSuggestions([]); 
    } finally { 
      setLoading(false); 
    }
  };

  const handleChange = (e) => {
    const v = e.target.value;
    onChange(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchSuggestions(v), 300);
    setShow(true);
  };

  return (
    <div className="relative group/autocomplete">
      <label className={lbl}>{label}</label>
      <div className="relative">
        <input 
          placeholder={placeholder} 
          className={cn(inp, 'pr-10 focus:ring-[#d97757]/20 transition-all')} 
          value={value} 
          onChange={handleChange}
          onFocus={() => setShow(true)}
          onBlur={() => setTimeout(() => setShow(false), 200)}
        />
        <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d97757]" />
          ) : (
            <Icon className="w-3.5 h-3.5 text-[#7c7269] group-focus-within/autocomplete:text-[#d97757] transition-colors" />
          )}
        </div>
      </div>
      
      {show && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-[1001] rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white/95 dark:bg-[#1c1b18]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="max-h-64 overflow-y-auto scrollbar-hide">
            <div className="px-3 py-2 border-b border-black/[0.04] dark:border-white/[0.04]">
              <span className="text-[10px] font-black text-[#d97757] uppercase tracking-widest px-1">Suggested {type === 'airport' ? 'Airports' : 'Locations'}</span>
            </div>
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  if (onSelect) {
                    onSelect(s);
                  } else {
                    onChange(s.code || s.iata || s.city || s.name);
                  }
                  setShow(false);
                }}
                className="w-full px-4 py-3 text-left hover:bg-[#d97757]/5 dark:hover:bg-[#d97757]/10 border-b last:border-0 border-black/[0.03] dark:border-white/[0.03] transition-all flex items-center gap-3 group/item"
              >
                <div className="w-8 h-8 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] flex items-center justify-center shrink-0 group-hover/item:border-[#d97757]/30 transition-colors">
                  {type === 'airport' ? <Plane className="w-3.5 h-3.5 text-[#d97757]" /> : <MapPin className="w-3.5 h-3.5 text-[#d97757]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6] group-hover/item:text-[#d97757] transition-colors truncate">
                      {s.name || s.display?.split(',')[0]}
                    </span>
                    {s.code && (
                      <span className="text-[11px] font-black bg-[#d97757]/10 text-[#d97757] px-1.5 py-0.5 rounded-md ml-2 shrink-0">
                        {s.code}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate mt-0.5 opacity-80">
                    {s.city ? `${s.city}, ` : ''}{s.country || s.display?.split(',').slice(1).join(',')}
                  </p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

const FlightExplorer = () => {
  const [activeFeature, setActiveFeature] = useState('search');
  const [form, setForm] = useState({
    origin: '', destination: '', date: format(new Date(), 'yyyy-MM-dd'), query: '',
    lat: '', lon: '', radius: 60, country: '', city: '', n: 5,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(10);
  const [showDateCal, setShowDateCal] = useState(false);
  const [selectedFlight, setSelectedFlight] = useState(null);
  const [cityImage, setCityImage] = useState(null);
  const [history, setHistory] = useState([]);
  const timer = React.useRef(null);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/ai/flight/history');
      setHistory(res.data);
    } catch (err) {
      console.error('Failed to fetch history:', err);
    }
  };

  React.useEffect(() => {
    fetchHistory();
  }, []);

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleAction = async () => {
    // ─── Validation ─────────────────────────────
    const validation = {
      search: ['origin', 'destination', 'date'],
      route: ['origin', 'destination'],
      booking: ['origin', 'destination', 'date'],
      live: ['query'],
      find: ['query'],
      country: ['country'],
      city: ['city'],
      nearest: ['lat', 'lon'],
    };

    const required = validation[activeFeature] || [];
    const missing = required.filter(f => !form[f]);

    if (missing.length > 0) {
      toast.error(`Please fill in all required fields: ${missing.join(', ')}`);
      return;
    }

    setLoading(true); setResult(null); setVisibleCount(10);
    const endpointMap = {
      search: '/ai/flight/search', live: '/ai/flight/live-near',
      find: '/ai/flight/find-airport', country: '/ai/flight/airports-by-country',
      city: '/ai/flight/airports-by-city', route: '/ai/flight/route-info',
      nearest: '/ai/flight/nearest', booking: '/ai/flight/booking-links', stats: null,
    };
    try {
      if (activeFeature === 'stats') {
        const res = await api.get('/ai/flight/db-stats');
        setResult(res.data);
      } else {
        const res = await api.post(endpointMap[activeFeature], {
          ...form,
          lat: form.lat ? parseFloat(form.lat) : null,
          lon: form.lon ? parseFloat(form.lon) : null,
          radius: parseInt(form.radius),
          n: parseInt(form.n),
        });
        setResult(res.data);

        // Fetch city image for hero
        const targetCity = res.data.destination?.city || 
                          res.data.city || 
                          (Array.isArray(res.data) && res.data[0]?.destination_city) ||
                          form.destination || 
                          form.city || 
                          form.country || 
                          form.query;

        if (targetCity && typeof targetCity === 'string') {
          try {
            const imgRes = await api.get(`/ai/city-image/${encodeURIComponent(targetCity)}`);
            setCityImage(imgRes.data.image_url);
          } catch {
            setCityImage(null);
          }
        }
        
        // Refresh history
        fetchHistory();
      }
    } catch (err) {
      setResult({ error: err.response?.data?.error || 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleRecentSearch = (h) => {
    setActiveFeature(h.feature_used === 'live_radar' ? 'live' : 
                   h.feature_used === 'airports_by_country' ? 'country' :
                   h.feature_used === 'airports_by_city' ? 'city' :
                   h.feature_used === 'nearest_airports' ? 'nearest' :
                   h.feature_used === 'booking_links' ? 'booking' : 
                   h.feature_used === 'find_airport' ? 'find' : 'search');
    
    if (h.origin) set('origin', h.origin);
    if (h.destination) set('destination', h.destination);
    if (h.search_date) set('date', format(parseISO(h.search_date), "yyyy-MM-dd"));
    
    // Auto-execute
    setResult(null);
    setCityImage(null);
  };

  const renderInputs = () => {
    switch (activeFeature) {
      case 'search': case 'route': case 'booking':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <GenericAutocomplete label="Origin" placeholder="MAA, Chennai…" value={form.origin} onChange={v => set('origin', v)} icon={Plane} />
            <GenericAutocomplete label="Destination" placeholder="DEL, Delhi…" value={form.destination} onChange={v => set('destination', v)} icon={Plane} />
            {activeFeature !== 'route' && (
              <div className="relative">
                <label className={lbl}>Departure date</label>
                <button
                  type="button"
                  onClick={() => setShowDateCal(!showDateCal)}
                  className={cn(inp, "flex items-center justify-start text-left font-normal px-2.5", !form.date && "text-[#7c7269]/60")}
                >
                  <Sparkles className="mr-2 h-3.5 w-3.5 opacity-50 shrink-0" />
                  <span className="truncate">{form.date ? format(parseISO(form.date), "MMM d, yyyy") : "Pick a date"}</span>
                </button>
                {showDateCal && (
                  <div className="absolute top-full right-0 mt-2 z-[110] p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                    <CalendarUI
                      mode="single"
                      selected={form.date ? parseISO(form.date) : null}
                      onSelect={(date) => {
                        if (date) set('date', format(date, "yyyy-MM-dd"));
                        setShowDateCal(false);
                      }}
                      disabled={(date) => date < startOfDay(new Date())}
                      initialFocus
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        );
      case 'live':
        return (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <GenericAutocomplete label="Airport" placeholder="MAA, BOM…" value={form.query} onChange={v => set('query', v)} icon={Radio} />
            <div>
              <label className={lbl}>Scan radius (nm)</label>
              <input type="number" className={inp} value={form.radius} onChange={e => set('radius', e.target.value)} />
            </div>
          </div>
        );
      case 'find':
        return <GenericAutocomplete label="City / IATA / ICAO" placeholder="Chennai, VOMM, MAA…" value={form.query} onChange={v => set('query', v)} icon={Search} />;
      case 'country':
        return <GenericAutocomplete label="Country" placeholder="India, USA…" type="location" value={form.country} onChange={v => set('country', v)} icon={Globe} />;
      case 'city':
        return <GenericAutocomplete label="City" placeholder="Mumbai, Tokyo…" type="location" value={form.city} onChange={v => set('city', v)} icon={Navigation} />;
      case 'nearest':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="md:col-span-2">
              <GenericAutocomplete 
                label="Search Location" 
                placeholder="Search for a place…" 
                type="location"
                value={form.query} 
                onChange={v => set('query', v)} 
                onSelect={(s) => {
                  set('query', s.name || s.display);
                  set('lat', s.lat);
                  set('lon', s.lon);
                }}
                icon={Search} 
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
               <div className="col-span-1">
                 <label className={lbl}>Limit</label>
                 <input type="number" min={1} max={20} className={inp} value={form.n} onChange={e => set('n', e.target.value)} />
               </div>
               <div className="col-span-2 opacity-50">
                 <label className={lbl}>Coords</label>
                 <div className={cn(inp, "flex items-center text-[10px] truncate bg-black/[0.02] dark:bg-white/[0.02]")}>
                   {form.lat ? `${parseFloat(form.lat).toFixed(3)}, ${parseFloat(form.lon).toFixed(3)}` : 'None'}
                 </div>
               </div>
            </div>
          </div>
        );
      default:
        return <p className="text-center text-[12px] text-[#7c7269] dark:text-[#8a8278] py-6">No inputs needed — just hit Search.</p>;
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* Header */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
            <Plane className="w-4 h-4 text-[#d97757]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">Flight Explorer</h1>
        </div>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
          Real-time flight search, live ADS-B traffic and global airport data.
        </p>
      </div>

      {/* Feature tabs */}
      <div className="grid grid-cols-3 md:grid-cols-5 lg:grid-cols-9 gap-2">
        {FEATURES.map(f => (
          <button
            key={f.id}
            onClick={() => { setActiveFeature(f.id); setResult(null); }}
            className={cn(
              'flex flex-col items-center gap-2 py-3 px-2 rounded-xl border transition-all duration-150',
              activeFeature === f.id
                ? 'bg-[#1a1816] dark:bg-[#f0ede6] border-[#1a1816] dark:border-[#f0ede6] text-white dark:text-[#1a1816]'
                : 'bg-[#faf8f0] dark:bg-[#141312] border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
            )}
          >
            <f.icon className="w-4 h-4" />
            <span className="text-[10px] font-medium text-center leading-tight">{f.label}</span>
          </button>
        ))}
      </div>

      {/* Input card */}
      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
        <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
          <Info className="w-3.5 h-3.5 text-[#7c7269] dark:text-[#8a8278]" />
          <span className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">{FEATURES.find(f => f.id === activeFeature)?.desc}</span>
        </div>
        <div className="p-5 space-y-4">
          {renderInputs()}
          
          <div className="pt-2">
            <button
              onClick={handleAction}
              disabled={loading}
              className="w-full h-12 rounded-2xl bg-[#d97757] text-white text-[14px] font-black uppercase tracking-widest shadow-lg shadow-[#d97757]/20 hover:scale-[1.01] active:scale-[0.98] disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Sparkles className="w-5 h-5" />
              )}
              {loading ? 'Processing...' : (activeFeature === 'stats' ? 'Get DB stats' : `Execute ${activeFeature}`)}
            </button>
          </div>

          {/* Recent Searches Overlay/List */}
          {history && history.length > 0 && (
            <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.05]">
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <History className="w-3 h-3 text-[#d97757]" />
                  <p className="text-[10px] font-black uppercase tracking-widest text-[#7c7269]">Recent Searches</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((h) => (
                  <button
                    key={h.search_id}
                    onClick={() => handleRecentSearch(h)}
                    className="px-3 py-1.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] hover:border-[#d97757]/40 transition-all flex items-center gap-2 group"
                  >
                    <span className="text-[11px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
                      {h.origin || h.destination || 'Search'}
                      {h.destination && h.origin && ` → ${h.destination}`}
                    </span>
                    <span className="text-[9px] text-[#7c7269] dark:text-[#8a8278] opacity-50 group-hover:opacity-100 transition-opacity">
                      {h.feature_used.replace(/_/g, ' ')}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Results */}
      {result && (
        <div className="space-y-8 animate-in slide-in-from-bottom-2 duration-500">
          
          {/* City/Context Hero */}
          {cityImage && !result.error && (
            <div className="relative h-48 sm:h-64 rounded-3xl overflow-hidden shadow-xl group/hero">
              <img 
                src={cityImage} 
                alt="Destination" 
                className="w-full h-full object-cover transition-transform duration-1000 group-hover/hero:scale-105" 
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
              <div className="absolute bottom-6 left-8">
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-widest border border-white/10">Destination Insight</span>
                </div>
                <h2 className="text-3xl font-black text-white tracking-tight">
                  {result.destination?.city || result.city || form.country || form.query || 'Explore'}
                </h2>
                <p className="text-white/70 text-[13px] font-medium mt-1 max-w-md line-clamp-1">
                  {result.destination?.name || result.name || 'Ready for your next adventure?'}
                </p>
              </div>
              <div className="absolute top-6 right-8">
                <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center">
                  <Sparkles className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          )}

          {result.error && (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-red-200/70 dark:border-red-500/20 bg-red-50/50 dark:bg-red-500/[0.04]">
              <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1.5">Search failed</p>
              <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">{result.error}</p>
            </div>
          )}

          {!result.error && (
            <>
              {/* Airport grid */}
              {Array.isArray(result) && activeFeature !== 'live' && (
                <div className="space-y-4">
                  <SectionHeader icon={MapPin} title={`${result.length} airport${result.length !== 1 ? 's' : ''} found`} />
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {result.slice(0, visibleCount).map((ap, i) => <AirportCard key={i} ap={ap} />)}
                  </div>
                  {visibleCount < result.length && (
                    <div className="flex justify-center pt-2">
                      <button
                        onClick={() => setVisibleCount(p => p + 10)}
                        className="px-6 py-2 rounded-xl text-[12px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150"
                      >
                        Load more
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Flight search */}
              {activeFeature === 'search' && result.scraped_flights && (
                <div className="space-y-8">
                  <SectionHeader icon={Sparkles} title="Available fares" />
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {result.scraped_flights.slice(0, visibleCount).map((f, i) => (
                      <FlightCard key={i} f={f} origin={result.origin?.code} dest={result.destination?.code} onOpenDetails={() => setSelectedFlight(f)} />
                    ))}
                  </div>
                  {result.on_route_flights?.length > 0 && (
                    <div className="space-y-3">
                      <SectionHeader icon={Radio} title="Aircraft currently on this route" accent="emerald" />
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                        {result.on_route_flights.map((ac, i) => (
                          <div key={i} className="flex items-center justify-between px-4 py-3 rounded-xl border border-black/[0.07] dark:border-white/[0.06] bg-[#faf8f0] dark:bg-[#141312] hover:border-[#d97757]/20 transition-all duration-150">
                            <div>
                              <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{ac.callsign}</p>
                              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">{ac.airline} · {ac.aircraft_type}</p>
                            </div>
                            <div className="text-right">
                              <p className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{ac.altitude_ft} ft</p>
                              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">{ac.speed_kmh} km/h</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Live table */}
              {(activeFeature === 'live' || (activeFeature === 'search' && result.live_near_origin)) && (
                <div className="space-y-3">
                  <SectionHeader icon={Database} title="Live aircraft nearby" />
                  <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left">
                        <thead className="bg-[#faf8f0] dark:bg-[#141312] border-b border-black/[0.06] dark:border-white/[0.05]">
                          <tr>
                            {['Callsign', 'Airline', 'Altitude', 'Distance'].map((h, i) => (
                              <th key={h} className={cn('px-5 py-3 text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278]', i > 1 && 'text-right')}>{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                          {(activeFeature === 'live' ? result.airborne : result.live_near_origin)?.slice(0, visibleCount)?.map((ac, i) => (
                            <tr key={i} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                              <td className="px-5 py-3 text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{ac.callsign}</td>
                              <td className="px-5 py-3 text-[12px] text-[#7c7269] dark:text-[#8a8278]">
                                <div className="flex items-center gap-2">
                                  {getAirlineLogo(ac.airline, 40, 40) && (
                                    <img src={getAirlineLogo(ac.airline, 40, 40)} className="w-4 h-4 object-contain opacity-70" alt="" />
                                  )}
                                  {ac.airline}
                                  {getICAOCode(ac.airline) && (
                                    <span className="text-[9px] opacity-40 uppercase ml-1">({getICAOCode(ac.airline)})</span>
                                  )}
                                </div>
                              </td>
                              <td className="px-5 py-3 text-[12px] font-mono text-right text-[#1a1816] dark:text-[#f0ede6]">{ac.altitude_ft?.toLocaleString()} ft</td>
                              <td className="px-5 py-3 text-[12px] text-right text-[#7c7269] dark:text-[#8a8278]">{ac.dist_km} km</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}

              {/* Route info */}
              {activeFeature === 'route' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
                  <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] p-8 relative overflow-hidden">
                    <Plane className="absolute top-4 right-4 w-24 h-24 text-[#d97757]/5 rotate-45" />
                    <div className="space-y-8 relative">
                      <div className="flex items-center gap-4">
                        <div className="text-center">
                          <div className="text-4xl font-bold tracking-tighter text-[#1a1816] dark:text-[#f0ede6]">{result.origin_iata}</div>
                          <div className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mt-1">Departure</div>
                        </div>
                        <div className="flex-1 flex items-center gap-2 px-4">
                          <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
                          <div className="w-7 h-7 rounded-full bg-[#d97757]/10 flex items-center justify-center">
                            <Plane className="w-3.5 h-3.5 text-[#d97757] rotate-90" />
                          </div>
                          <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
                        </div>
                        <div className="text-center">
                          <div className="text-4xl font-bold tracking-tighter text-[#1a1816] dark:text-[#f0ede6]">{result.dest_iata}</div>
                          <div className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mt-1">Arrival</div>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.05]">
                        <div>
                          <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mb-1">Distance</p>
                          <p className="text-xl font-bold text-[#1a1816] dark:text-[#f0ede6]">{result.distance_km} <span className="text-sm font-normal text-[#7c7269] dark:text-[#8a8278]">km</span></p>
                        </div>
                        <div className="text-right">
                          <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mb-1">Est. flight time</p>
                          <p className="text-xl font-bold text-emerald-500">{result.est_flight_time}</p>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-3">
                    {['origin', 'dest'].map(type => (
                      <div key={type} className="p-4 rounded-xl border border-black/[0.07] dark:border-white/[0.06] space-y-1.5 hover:border-[#d97757]/20 transition-all duration-150">
                        <p className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278]">{type === 'origin' ? 'Departure' : 'Arrival'} airport</p>
                        <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{result[`${type}_direct_routes`]} direct routes</p>
                        <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">{result[`${type}_carriers`]}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}


              {/* Booking links cards */}
              {activeFeature === 'booking' && result && !Array.isArray(result) && (
                <div className="space-y-4">
                  <SectionHeader icon={ExternalLink} title="Available booking platforms" />
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                    {Object.entries(result).map(([name, url]) => (
                      <a 
                        key={name} 
                        href={url} 
                        target="_blank" 
                        rel="noreferrer"
                        className="p-5 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] hover:border-[#d97757]/30 hover:shadow-lg transition-all group/bcard"
                      >
                        <div className="flex items-center justify-between mb-3">
                          <div className="w-10 h-10 rounded-xl bg-[#d97757]/5 flex items-center justify-center group-hover/bcard:bg-[#d97757]/10 transition-colors">
                            <ExternalLink className="w-5 h-5 text-[#d97757]" />
                          </div>
                          <span className="text-[10px] font-bold text-[#d97757] uppercase tracking-widest">Secure link</span>
                        </div>
                        <p className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6] capitalize mb-1">{name.replace(/_/g, ' ')}</p>
                        <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">Visit site to complete booking</p>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {/* DB Stats visualization */}
              {activeFeature === 'stats' && result && (
                <div className="space-y-6">
                  <SectionHeader icon={Database} title="Database overview" />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {result.table_counts && Object.entries(result.table_counts).map(([table, count]) => (
                      <div key={table} className="p-6 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-[#faf8f0] dark:bg-[#141312]">
                        <div className="flex items-center justify-between mb-4">
                           <div className="w-10 h-10 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] flex items-center justify-center">
                              <Database className="w-5 h-5 text-[#7c7269]" />
                           </div>
                           <span className="px-2 py-1 rounded bg-[#d97757]/10 text-[#d97757] text-[10px] font-bold uppercase">Table</span>
                        </div>
                        <p className="text-[28px] font-black tracking-tight text-[#1a1816] dark:text-[#f0ede6]">{count.toLocaleString()}</p>
                        <p className="text-[13px] font-bold text-[#7c7269] dark:text-[#8a8278] capitalize">{table.replace(/_/g, ' ')}</p>
                      </div>
                    ))}
                    {result.total_records !== undefined && (
                       <div className="p-6 rounded-2xl bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816] md:col-span-3">
                          <div className="flex items-center justify-between mb-2">
                             <p className="text-[12px] font-bold uppercase tracking-widest opacity-60">System Summary</p>
                             <Sparkles className="w-4 h-4 text-[#d97757]" />
                          </div>
                          <p className="text-3xl font-black mb-1">{result.total_records.toLocaleString()} total records</p>
                          <p className="text-[14px] opacity-70">Across all primary data entities in the SmartTripAI ecosystem.</p>
                       </div>
                    )}
                  </div>
                </div>
              )}

              {/* Raw data */}
              <details className="group pt-4 border-t border-black/[0.05] dark:border-white/[0.04]">
                <summary className="flex items-center gap-2 cursor-pointer text-[11px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6] list-none transition-colors duration-150 select-none">
                  <Database className="w-3.5 h-3.5" /> Raw response data
                </summary>
                <pre className="mt-3 p-4 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05] text-[11px] font-mono text-[#7c7269] dark:text-[#8a8278] overflow-auto max-h-80">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </details>
            </>
          )}
        </div>
      )}

{/* ── Flight Details Modal ── */}
      <Dialog open={!!selectedFlight} onOpenChange={() => setSelectedFlight(null)}>
        <DialogContent className="max-w-xl w-[calc(100vw-2rem)] [&>button]:hidden bg-white dark:bg-[#1c1b18] border-black/[0.07] dark:border-white/[0.06] p-0 overflow-hidden rounded-2xl shadow-[0_20px_60px_rgba(0,0,0,0.14)]">
          {selectedFlight && (
            <div className="flex flex-col">

              {/* ── Hero header ── */}
              <div className="relative bg-[#1a1816] dark:bg-[#f0ede6] px-6 pt-6 pb-7">

                {/* Close */}
                <button
                  onClick={() => setSelectedFlight(null)}
                  className="absolute top-4 right-4 w-8 h-8 rounded-xl flex items-center justify-center bg-white/10 dark:bg-black/10 hover:bg-white/20 dark:hover:bg-black/20 text-white/70 dark:text-[#1a1816]/60 hover:text-white dark:hover:text-[#1a1816] transition-all"
                >
                  <X className="w-4 h-4" />
                </button>

                {/* Badge + price row */}
                  <div className="flex items-center gap-4">
                    <div className="w-14 h-14 rounded-2xl bg-white/10 dark:bg-black/10 border border-white/20 flex items-center justify-center overflow-hidden">
                       {(selectedFlight.logo || getAirlineLogo(selectedFlight.airline, 120, 120) || selectedFlight.airline_code || selectedFlight.airline_iata || selectedFlight.iata) ? (
                         <img 
                            src={selectedFlight.logo || getAirlineLogo(selectedFlight.airline, 120, 120) || `https://pics.avs.io/120/120/${selectedFlight.airline_code || selectedFlight.airline_iata || selectedFlight.iata}.png`} 
                            alt={selectedFlight.airline}
                            className="w-10 h-10 object-contain drop-shadow-lg"
                         />
                       ) : (
                         <Plane className="w-7 h-7 text-white/40 dark:text-[#1a1816]/30" />
                       )}
                    </div>
                    <div>
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/10 dark:bg-black/10 text-[10px] font-semibold text-white/80 dark:text-[#1a1816]/70 uppercase tracking-widest mb-2">
                        <Ticket className="w-3 h-3" />
                        Ticket details
                      </span>
                      <p className="text-[28px] sm:text-[34px] font-black tracking-tight text-white dark:text-[#1a1816] leading-none">
                        ₹{selectedFlight.price}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[10px] text-white/50 dark:text-[#1a1816]/50 uppercase tracking-widest mb-1">Airline</p>
                    <p className="text-[16px] font-bold text-white dark:text-[#1a1816]">{selectedFlight.airline}</p>
                    {getICAOCode(selectedFlight.airline) && (
                      <p className="text-[10px] text-white/40 dark:text-[#1a1816]/40 font-mono mt-0.5">ICAO: {getICAOCode(selectedFlight.airline)}</p>
                    )}
                  </div>

                {/* Flight arc */}
                <div className="grid grid-cols-3 items-center gap-3">
                  <div>
                    <p className="text-[9px] text-white/50 dark:text-[#1a1816]/50 uppercase tracking-widest mb-1">Departure</p>
                    <p className="text-[22px] sm:text-[26px] font-black text-white dark:text-[#1a1816] leading-none">{selectedFlight.departure_time}</p>
                    <p className="text-[11px] font-semibold text-white/70 dark:text-[#1a1816]/60 mt-0.5">{selectedFlight.origin_code || result.origin?.code || result.origin_iata || form.origin}</p>
                  </div>

                  <div className="flex flex-col items-center gap-1.5">
                    <p className="text-[9px] text-white/40 dark:text-[#1a1816]/40 font-medium">{selectedFlight.stops}</p>
                    <div className="w-full flex items-center gap-1.5">
                      <div className="flex-1 h-px bg-white/20 dark:bg-black/15" />
                      <div className="w-6 h-6 rounded-lg bg-[#d97757]/20 flex items-center justify-center">
                        <Plane className="w-3.5 h-3.5 text-[#d97757] rotate-90" />
                      </div>
                      <div className="flex-1 h-px bg-white/20 dark:bg-black/15" />
                    </div>
                    <p className="text-[9px] text-white/40 dark:text-[#1a1816]/40 font-medium">
                      {selectedFlight.duration || ''}
                    </p>
                  </div>

                  <div className="text-right">
                    <p className="text-[9px] text-white/50 dark:text-[#1a1816]/50 uppercase tracking-widest mb-1">Arrival</p>
                    <p className="text-[22px] sm:text-[26px] font-black text-white dark:text-[#1a1816] leading-none">{selectedFlight.arrival_time}</p>
                    <p className="text-[11px] font-semibold text-white/70 dark:text-[#1a1816]/60 mt-0.5">{selectedFlight.dest_code || result.destination?.code || result.dest_iata || form.destination}</p>
                  </div>
                </div>
              </div>

              {/* ── Body ── */}
              <div className="px-6 py-5 space-y-5">

                {/* Flight detail quote */}
                <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05]">
                  <Info className="w-3.5 h-3.5 text-[#d97757] mt-0.5 shrink-0" />
                  <p className="text-[13px] text-[#1a1816] dark:text-[#f0ede6] leading-relaxed">
                    {selectedFlight.detail}
                  </p>
                </div>

                {/* Status + source chips */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="flex items-center gap-3 p-3.5 rounded-xl border border-black/[0.06] dark:border-white/[0.05] bg-[#faf8f0] dark:bg-[#141312]">
                    <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center shrink-0">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest font-semibold">Status</p>
                      <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">Available</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 p-3.5 rounded-xl border border-black/[0.06] dark:border-white/[0.05] bg-[#faf8f0] dark:bg-[#141312]">
                    <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
                      <Clock className="w-4 h-4 text-[#d97757]" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest font-semibold">Source</p>
                      <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] capitalize truncate">{selectedFlight.source}</p>
                    </div>
                  </div>
                </div>

                {/* Booking links */}
                {result.booking_links && (
                  <div className="space-y-2.5">
                    <p className="text-[10px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Book on</p>
                    <div className="flex flex-wrap gap-2">
                      {Object.entries(result.booking_links).slice(0, 4).map(([name, url]) => (
                        <a
                          key={name}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-black/[0.07] dark:border-white/[0.06] text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6] hover:bg-[#d97757] hover:text-white hover:border-[#d97757] hover:shadow-[0_2px_12px_rgba(217,119,87,0.25)] transition-all duration-150 capitalize"
                        >
                          <ExternalLink className="w-3 h-3 opacity-60" />
                          {name.replace('_', ' ')}
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* ── Footer ── */}
              <div className="px-6 pb-5 pt-2 border-t border-black/[0.05] dark:border-white/[0.04] flex items-center justify-between gap-3">
                <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                  Prices may vary on booking sites.
                </p>
                <button
                  onClick={() => setSelectedFlight(null)}
                  className="h-9 px-4 rounded-xl text-[12px] font-semibold border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] bg-[#faf8f0] dark:bg-[#141312] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150"
                >
                  Close
                </button>
              </div>

            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};

function SectionHeader({ icon: Icon, title, accent }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-6 h-6 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
        <Icon className={cn('w-3.5 h-3.5', accent === 'emerald' ? 'text-emerald-500' : 'text-[#d97757]')} />
      </div>
      <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{title}</span>
    </div>
  );
}

function AirportCard({ ap }) {
  return (
    <div className="group rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden hover:border-[#d97757]/25 hover:shadow-[0_4px_20px_rgba(217,119,87,0.08)] transition-all duration-200">
      <div className="p-4 border-b border-black/[0.04] dark:border-white/[0.04]">
        <div className="flex items-center justify-between mb-2">
          <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816] text-[11px] font-bold">{ap.code}</span>
          <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">{ap.icao}</span>
        </div>
        <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{ap.name}</p>
        <div className="flex items-center gap-1 mt-1 text-[12px] text-[#7c7269] dark:text-[#8a8278]">
          <MapPin className="w-3 h-3" />{ap.city && `${ap.city}, `}{ap.country}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-2 p-3">
        {[{ href: ap.maps_url, icon: MapPin, label: 'Map' }, { href: ap.fr24_url, icon: Radio, label: 'Radar' }].map(({ href, icon: Icon, label }) => (
          <a key={label} href={href} target="_blank" rel="noreferrer"
            className="flex items-center justify-center gap-1.5 py-2 rounded-lg text-[11px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:bg-[#d97757] hover:text-white hover:border-[#d97757] transition-all duration-150">
            <Icon className="w-3 h-3" />{label}
          </a>
        ))}
      </div>
    </div>
  );
}

function FlightCard({ f, origin, dest, onOpenDetails }) {
  return (
    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden hover:border-[#d97757]/25 hover:shadow-[0_4px_20px_rgba(217,119,87,0.08)] transition-all duration-200">
      <div className="p-5 space-y-4">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] flex items-center justify-center shrink-0 overflow-hidden">
               {(f.logo || getAirlineLogo(f.airline, 100, 100) || f.airline_code || f.airline_iata || f.iata) ? (
                 <img 
                    src={f.logo || getAirlineLogo(f.airline, 100, 100) || `https://pics.avs.io/100/100/${f.airline_code || f.airline_iata || f.iata}.png`} 
                    alt={f.airline}
                    className="w-7 h-7 object-contain opacity-90 group-hover:scale-110 transition-transform"
                 />
               ) : (
                 <Plane className="w-5 h-5 text-[#d97757]/40" />
               )}
            </div>
            <div>
               <div className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">₹{f.price}</div>
               <p className="text-[10px] font-bold text-[#7c7269] dark:text-[#8a8278] leading-none">{f.airline}</p>
            </div>
          </div>
          <span className="px-2.5 py-0.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] text-[10px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-wider">{f.source}</span>
        </div>
        <div className="flex items-center gap-3 py-3 border-y border-black/[0.04] dark:border-white/[0.04]">
          <div className="text-center">
            <p className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{f.departure_time}</p>
            <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">{origin}</p>
          </div>
          <div className="flex-1 flex flex-col items-center gap-1">
            <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">{f.stops}</p>
            <div className="w-full flex items-center gap-1">
              <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
              <Plane className="w-3.5 h-3.5 text-[#d97757] rotate-90 shrink-0" />
              <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
            </div>
          </div>
          <div className="text-center">
            <p className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{f.arrival_time}</p>
            <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">{dest}</p>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278] lowercase">{f.source}</span>
          <button 
            onClick={onOpenDetails}
            className="flex items-center gap-1 text-[11px] font-black text-[#d97757] hover:underline"
          >
            Details <ArrowRight className="w-3 h-3" />
          </button>
        </div>
      </div>
    </div>
  );
}

export default FlightExplorer;