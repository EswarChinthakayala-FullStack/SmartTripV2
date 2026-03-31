import React, { useState } from 'react';
import {
  Train, Search, MapPin, Clock, ArrowRight,
  Loader2, Navigation, Database, Settings2, Activity,
  Calendar, Info, Sparkles, History
} from 'lucide-react';
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { format, parseISO, startOfDay } from "date-fns";
import api from '../api';
import { cn } from "@/lib/utils";
import { toast } from "sonner";

const FEATURES = [
  { id: 'search', label: 'Search trains', icon: Search, desc: 'Find trains between stations' },
  { id: 'status', label: 'Live status', icon: Activity, desc: 'Real-time train position and delay information' },
  { id: 'route', label: 'Route map', icon: Navigation, desc: 'Full station sequence and schedule' },
  { id: 'service', label: 'Service info', icon: Train, desc: 'Operational days and service parameters' },
];

const lbl = 'block text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] mb-1.5';

const inp = cn(
  'w-full h-11 px-4 rounded-xl text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-4 focus:ring-[#d97757]/10',
  'transition-all duration-200'
);

// ─── Train Autocomplete Component ───────────────────────────
const TrainAutocomplete = ({ label, value, onChange, placeholder, icon: Icon = MapPin }) => {
  const [suggestions, setSuggestions] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [show, setShow] = React.useState(false);
  const timer = React.useRef(null);

  const fetchSuggestions = async (q) => {
    if (!q || q.length < 2) { setSuggestions([]); return; }
    setLoading(true);
    try {
      const { data } = await api.get(`/ai/train/stations?query=${q}`);
      setSuggestions(data.stations || []);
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
          className={cn(inp, 'pr-10')} 
          value={value} 
          onChange={handleChange}
          onFocus={() => setShow(true)}
          onBlur={() => setTimeout(() => setShow(false), 200)}
        />
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d97757]" />
          ) : (
            <Icon className="w-4 h-4 text-[#7c7269] group-focus-within/autocomplete:text-[#d97757] transition-colors" />
          )}
        </div>
      </div>
      
      {show && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-[1001] rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white/95 dark:bg-[#1c1b18]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="max-h-64 overflow-y-auto scrollbar-hide">
            <div className="px-4 py-2.5 border-b border-black/[0.04] dark:border-white/[0.04] bg-[#faf8f0]/50 dark:bg-[#141312]/50">
              <span className="text-[10px] font-black text-[#d97757] uppercase tracking-widest">Suggested Stations</span>
            </div>
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(s.code);
                  setShow(false);
                }}
                className="w-full px-4 py-3.5 text-left hover:bg-[#d97757]/5 dark:hover:bg-[#d97757]/10 border-b last:border-0 border-black/[0.03] dark:border-white/[0.03] transition-all flex items-center gap-3 group/item"
              >
                <div className="w-9 h-9 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] flex items-center justify-center shrink-0 group-hover/item:border-[#d97757]/30 transition-colors">
                  <Navigation className="w-4 h-4 text-[#d97757]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6] group-hover/item:text-[#d97757] transition-colors truncate">
                      {s.name}
                    </span>
                    <span className="text-[11px] font-black bg-[#d97757]/10 text-[#d97757] px-1.5 py-0.5 rounded-md ml-2 shrink-0">
                      {s.code}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate mt-0.5 opacity-80">
                    {s.state}{s.zone ? ` · ${s.zone} Zone` : ''}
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

// ─── Train Number Autocomplete Component ───────────────────────────
const TrainNumberAutocomplete = ({ label, value, onChange, placeholder }) => {
  const [suggestions, setSuggestions] = React.useState([]);
  const [loading, setLoading] = React.useState(false);
  const [show, setShow] = React.useState(false);
  const timer = React.useRef(null);

  const fetchSuggestions = async (q) => {
    if (!q || q.length < 2) { setSuggestions([]); return; }
    setLoading(true);
    try {
      const { data } = await api.post('/ai/train/find', { query: q });
      setSuggestions(data.trains || []);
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
          className={cn(inp, 'pr-10')} 
          value={value} 
          onChange={handleChange}
          onFocus={() => setShow(true)}
          onBlur={() => setTimeout(() => setShow(false), 200)}
        />
        <div className="absolute right-3.5 top-1/2 -translate-y-1/2 flex items-center pointer-events-none">
          {loading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d97757]" />
          ) : (
            <Train className="w-4 h-4 text-[#7c7269] group-focus-within/autocomplete:text-[#d97757] transition-colors" />
          )}
        </div>
      </div>
      
      {show && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-[1001] rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white/95 dark:bg-[#1c1b18]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="max-h-64 overflow-y-auto scrollbar-hide">
            <div className="px-4 py-2.5 border-b border-black/[0.04] dark:border-white/[0.04] bg-[#faf8f0]/50 dark:bg-[#141312]/50">
              <span className="text-[10px] font-black text-[#d97757] uppercase tracking-widest">Suggested Trains</span>
            </div>
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(s.number);
                  setShow(false);
                }}
                className="w-full px-4 py-3.5 text-left hover:bg-[#d97757]/5 dark:hover:bg-[#d97757]/10 border-b last:border-0 border-black/[0.03] dark:border-white/[0.03] transition-all flex items-center gap-3 group/item"
              >
                <div className="w-9 h-9 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] flex items-center justify-center shrink-0 group-hover/item:border-[#d97757]/30 transition-colors">
                  <Activity className="w-4 h-4 text-[#d97757]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6] group-hover/item:text-[#d97757] transition-colors truncate">
                      {s.name}
                    </span>
                    <span className="text-[11px] font-black bg-[#d97757]/10 text-[#d97757] px-1.5 py-0.5 rounded-md ml-2 shrink-0">
                      {s.number}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate mt-0.5 opacity-80">
                    {s.from_name} → {s.to_name}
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

const parseStatus = (text) => {
  if (!text || typeof text !== 'string') return null;
  
  // Normalize messy separators
  const raw = text.replace(/~+/g, ' ').replace(/\s+/g, ' ').trim();
  
  const d = { 
    location: 'In transit', 
    delay: 'On time', 
    next: null, 
    last_update: new Date().toLocaleTimeString(),
    journey: 'In transit',
    timings: 'Daily service',
    coaches: 'All classes available',
    flags: 'Operational',
    ping: 'Live'
  };

  // 1. Timings (Looking for HH.MM format)
  const times = raw.match(/(\d{2}\.\d{2})/g) || [];
  if (times.length >= 2) {
    d.timings = `Sch. Dep: ${times[0]} · Sch. Arr: ${times[1]}`;
  }

  // 2. Journey (Source -> Destination)
  const journeyMatch = raw.match(/SF EXP\s+([A-Za-z\s]+?)\s+([A-Z]{3})\s+.*?\s+([A-Za-z\s]+?)\s+([A-Z]{3})/i);
  if (journeyMatch) {
    d.journey = `${journeyMatch[1].trim()} (${journeyMatch[2]}) → ${journeyMatch[3].trim()} (${journeyMatch[4]})`;
  } else {
    const stations = raw.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*(?:\s+Jn|Central|Terminus|Cantt|City|Ctr))/gi);
    if (stations && stations.length >= 2) {
      d.journey = `${stations[0]} → ${stations[stations.length - 1]}`;
    }
  }

  // 3. Delay
  const delayMatch = raw.match(/delay:?\s*(\d+)?\s*mins?/i);
  if (delayMatch) {
    const mins = parseInt(delayMatch[1] || '0');
    d.delay = mins > 0 ? `${mins} min late` : 'On time';
  } else if (raw.toLowerCase().includes('on time')) {
    d.delay = 'On time';
  }

  // 4. GPS Ping (The timestamp)
  const pingMatch = raw.match(/at\s+(\d{4}-\d{1,2}-\d{1,2}-\d{1,2}-\d{1,2}-\d{1,2})/);
  if (pingMatch) {
    const p = pingMatch[1].split('-');
    d.ping = `${p[0]}-${p[1]}-${p[2]} ${p[3]}:${p[4]}:${p[5]}`;
  }

  // 5. Operational Flags
  const flagMatch = raw.match(/[01]{7,}/);
  if (flagMatch) d.flags = flagMatch[0];

  // 6. Location (Find actual station name, exclude the timestamp)
  const atMatches = raw.match(/at\s+([^.]+?)(?=\s+delay|\s+updated|\.|$)/gi) || [];
  let foundLoc = '';
  for (let m of atMatches) {
    const val = m.replace(/^at\s+/i, '').trim();
    if (val && !/^\d/.test(val)) {
      foundLoc = val;
      break;
    }
  }
  
  if (!foundLoc) {
    const allStations = raw.match(/([A-Z][a-z]+(?:\s+[A-Z][a-z]+)*(?:\s+Jn|Central|Terminus|Cantt|City|Ctr))/gi) || [];
    if (allStations.length > 0) {
      foundLoc = allStations[allStations.length - 1];
    }
  }
  d.location = foundLoc || d.location;

  // 7. Coach Composition
  const coachTypes = ['GN', 'CC', '2S', 'SL', '3A', '2A', '1A', '3E', 'PC'];
  const available = [];
  coachTypes.forEach(t => {
    if (raw.includes(t + ':')) available.push(t);
  });
  if (available.length > 0) {
    d.coaches = available.join(', ') + ' available';
  } else {
    const ccMatch = raw.match(/([A-Z0-9]+:[A-Z0-9,:]+)/g);
    if (ccMatch) d.coaches = ccMatch.slice(0, 5).join(' · ');
  }

  return d;
};

function SectionHeader({ icon: Icon, title }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="w-6 h-6 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
        <Icon className="w-3.5 h-3.5 text-[#d97757]" />
      </div>
      <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{title}</span>
    </div>
  );
}

function TrainStatusCard({ status, trainNumber }) {
  // Always use parseStatus on the full raw string if possible
  const combinedRaw = typeof status === 'string' ? status : `${status.current_station} ${status.status}`;
  const info = parseStatus(combinedRaw) || {
    location: (typeof status === 'object' ? status.current_station : 'In transit'),
    delay: (typeof status === 'object' ? (status.delay_min > 0 ? `${status.delay_min} min late` : 'On time') : 'Checking...'),
    last_update: new Date().toLocaleTimeString(),
    journey: 'In transit',
    timings: 'Daily service',
    coaches: 'All classes',
    flags: 'Operational',
    ping: 'Live'
  };

  const late = info.delay.toLowerCase().includes('late');
  const onTime = info.delay.toLowerCase().includes('on time');

  return (
    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden animate-in zoom-in-95 duration-300">
      <div className="px-6 py-5 bg-[#1a1816] dark:bg-[#f0ede6] flex items-center justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/10 dark:bg-black/10 text-white dark:text-[#1a1816] text-[10px] font-semibold mb-2">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            Live tracking
          </span>
          <h2 className="text-2xl font-bold text-white dark:text-[#1a1816] tracking-tight">Train {trainNumber}</h2>
        </div>
        <div className="text-right">
          <p className="text-[10px] text-white/50 dark:text-[#1a1816]/50 mb-0.5">Last updated</p>
          <p className="text-[13px] font-semibold text-white dark:text-[#1a1816]">{info.last_update}</p>
        </div>
      </div>

      <div className="p-6 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div className="p-4 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.04]">
            <div className="flex items-center gap-2 mb-2">
              <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
              <span className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-wider">Current Position</span>
            </div>
            <p className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{info.location}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.04]">
            <div className="flex items-center gap-2 mb-2">
              <Clock className="w-3.5 h-3.5 text-[#d97757]" />
              <span className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-wider">Running Status</span>
            </div>
            <p className={cn('text-[15px] font-bold',
              late ? 'text-red-500' : onTime ? 'text-emerald-500' : 'text-[#1a1816] dark:text-[#f0ede6]'
            )}>{info.delay}</p>
          </div>
        </div>

        {/* Detailed Info Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-black/[0.05] dark:border-white/[0.05] mt-4">
           <div>
              <p className="text-[10px] font-black text-[#d97757] uppercase tracking-[0.1em] mb-1">Journey Info</p>
              <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{info.journey}</p>
           </div>
           <div>
              <p className="text-[10px] font-black text-[#d97757] uppercase tracking-[0.1em] mb-1">Scheduled Timings</p>
              <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{info.timings}</p>
           </div>
           <div className="md:col-span-2">
              <p className="text-[10px] font-black text-[#d97757] uppercase tracking-[0.1em] mb-1">Coach Composition</p>
              <p className="text-[12px] font-medium text-[#7c7269] dark:text-[#8a8278] leading-snug">{info.coaches}</p>
           </div>
           <div>
              <p className="text-[10px] font-black text-[#d97757] uppercase tracking-[0.1em] mb-1">Last GPS Ping</p>
              <p className="text-[12px] font-mono text-[#7c7269] dark:text-[#8a8278]">{info.ping}</p>
           </div>
           <div>
              <p className="text-[10px] font-black text-[#d97757] uppercase tracking-[0.1em] mb-1">Operational Flags</p>
              <p className="text-[12px] font-mono text-[#7c7269] dark:text-[#8a8278] truncate">{info.flags}</p>
           </div>
        </div>

        {info.next && (
          <div className="flex items-center gap-3 p-4 rounded-xl border border-black/[0.07] dark:border-white/[0.06] bg-[#faf8f0]/40 dark:bg-[#141312]/40">
            <div className="w-8 h-8 rounded-full bg-[#d97757]/10 flex items-center justify-center shrink-0">
              <ArrowRight className="w-4 h-4 text-[#d97757]" />
            </div>
            <div>
              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] font-bold uppercase tracking-wider mb-0.5">Next Stop</p>
              <p className="text-[14px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{info.next}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const TrainExplorer = () => {
  const [activeFeature, setActiveFeature] = useState('search');
  const [form, setForm] = useState({
    trainNumber: '',
    source: '',
    destination: '',
    date: format(new Date(), "yyyy-MM-dd"),
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [showCal, setShowCal] = useState(false);
  const [cityImage, setCityImage] = useState(null);
  const [history, setHistory] = useState([]);

  const fetchHistory = async () => {
    try {
      const res = await api.get('/ai/train/history');
      setHistory(res.data);
    } catch (err) {
      console.error('Failed to fetch train history:', err);
    }
  };

  React.useEffect(() => {
    fetchHistory();
  }, []);

  const set = (k, v) => setForm(p => ({ ...p, [k]: v }));

  const handleAction = async () => {
    setLoading(true); setResult(null);
    try {
      let endpoint = '';
      let payload = {};

      if (activeFeature === 'search') {
        endpoint = '/ai/train/search';
        payload = { origin: form.source, destination: form.destination, date: form.date };
      } else {
        endpoint =
          activeFeature === 'status' ? '/ai/train/live-status' :
            activeFeature === 'route' ? '/ai/train/route' :
              '/ai/train/service';
        payload = { train_number: form.trainNumber };
      }

      const { data } = await api.post(endpoint, payload);
      setResult(data);

      // Fetch city image for hero
      const targetCity = form.destination || form.source || (data.trains && data.trains[0]?.to_name);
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
    } catch (err) {
      console.error('Train API error:', err);
      setResult({ error: 'Could not fetch train data. Please check your inputs and try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleRecentSearch = (h) => {
    const featureMap = {
      'search': 'search',
      'live_status': 'status',
      'route': 'route',
      'service_info': 'service'
    };
    
    setActiveFeature(featureMap[h.feature_used] || 'search');
    
    if (h.train_number) set('trainNumber', h.train_number);
    if (h.origin) set('source', h.origin);
    if (h.destination) set('destination', h.destination);
    if (h.search_date) {
      try {
        set('date', format(parseISO(h.search_date), "yyyy-MM-dd"));
      } catch (e) {
        set('date', format(new Date(), "yyyy-MM-dd"));
      }
    }
    
    setResult(null);
    setCityImage(null);
    toast.success("Loaded search from history");
  };

  const renderInputs = () => {
    switch (activeFeature) {
      case 'search':
        return (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <TrainAutocomplete 
              label="Source Station" 
              placeholder="e.g. MAS, MS, NDLS…" 
              value={form.source} 
              onChange={v => set('source', v)} 
              icon={MapPin} 
            />
            <TrainAutocomplete 
              label="Destination Station" 
              placeholder="e.g. DEL, SBC, CSTM…" 
              value={form.destination} 
              onChange={v => set('destination', v)} 
              icon={Navigation} 
            />
            <div className="relative">
              <label className={lbl}>Travel Date</label>
              <button
                type="button"
                onClick={() => setShowCal(!showCal)}
                className={cn(inp, "flex items-center justify-start text-left font-normal px-3.5", !form.date && "text-[#7c7269]/60")}
              >
                <Sparkles className="mr-2.5 h-3.5 w-3.5 opacity-50 shrink-0" />
                <span className="truncate">{form.date ? format(parseISO(form.date), "MMM d, yyyy") : "Pick a date"}</span>
              </button>
              {showCal && (
                <div className="absolute top-full right-0 mt-2 z-[110] p-1 rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                  <CalendarUI
                    mode="single"
                    selected={form.date ? parseISO(form.date) : null}
                    onSelect={(date) => {
                      if (date) set('date', format(date, "yyyy-MM-dd"));
                      setShowCal(false);
                    }}
                    disabled={(date) => date < startOfDay(new Date())}
                    initialFocus
                  />
                </div>
              )}
            </div>
          </div>
        );
      default:
        return (
          <TrainNumberAutocomplete
            label="Train Number or Name"
            placeholder="e.g. 12622, Shatabdi…"
            value={form.trainNumber}
            onChange={v => set('trainNumber', v)}
          />
        );
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* Header */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
            <Train className="w-4 h-4 text-[#d97757]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">Train Explorer</h1>
        </div>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
          Real-time train tracking, route maps and search for Indian Railways.
        </p>
      </div>

      {/* Feature tabs grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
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
          <span className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">
            {FEATURES.find(f => f.id === activeFeature)?.desc}
          </span>
        </div>
        <div className="p-5 space-y-4">
          {renderInputs()}
          <button
            onClick={handleAction}
            disabled={loading || (activeFeature === 'search' ? (!form.source || !form.destination) : !form.trainNumber)}
            className={cn(
              'w-full h-10 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2',
              'bg-[#d97757] text-white',
              'shadow-[0_2px_12px_rgba(217,119,87,0.30)]',
              'hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0',
              'disabled:opacity-50 disabled:pointer-events-none transition-all duration-150'
            )}
          >
            {loading
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Fetching data…</>
              : <><Search className="w-4 h-4" /> {activeFeature === 'search' ? 'Search trains' : activeFeature === 'status' ? 'Track train' : 'Get info'}</>
            }
          </button>

          {/* Recent Searches List */}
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
                    <div className="flex flex-col items-start">
                      <span className="text-[11px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
                        {h.train_number ? `Train ${h.train_number}` : `${h.origin} → ${h.destination}`}
                      </span>
                      <span className="text-[9px] text-[#7c7269] dark:text-[#8a8278] opacity-50 group-hover:opacity-100 transition-opacity">
                        {h.feature_used.replace(/_/g, ' ')}
                      </span>
                    </div>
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

          {/* City Hero Context */}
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
                  <span className="px-2 py-0.5 rounded-lg bg-white/20 backdrop-blur-md text-white text-[10px] font-black uppercase tracking-widest border border-white/10">Travel Context</span>
                </div>
                <h2 className="text-3xl font-black text-white tracking-tight capitalize">
                  {form.destination || 'Explore Railways'}
                </h2>
                <p className="text-white/70 text-[13px] font-medium mt-1 max-w-md line-clamp-1">
                  Discover routes and live tracking info for your journey.
                </p>
              </div>
              <div className="absolute top-6 right-8">
                <div className="w-12 h-12 rounded-2xl bg-white/10 backdrop-blur-md border border-white/20 flex items-center justify-center">
                  <Train className="w-6 h-6 text-white" />
                </div>
              </div>
            </div>
          )}

          {result.error && (
            <div className="flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed border-red-200/70 dark:border-red-500/20 bg-red-50/50 dark:bg-red-500/[0.04]">
              <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1.5">Could not fetch data</p>
              <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">{result.error}</p>
            </div>
          )}

          {!result.error && activeFeature === 'status' && (
            <TrainStatusCard status={result} trainNumber={form.trainNumber} />
          )}

          {!result.error && activeFeature === 'search' && Array.isArray(result.trains) && (
            <div className="space-y-4">
              <SectionHeader icon={Search} title={`${result.trains.length} trains found`} />
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {result.trains.map((t, i) => (
                  <div key={i} className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] p-5 space-y-4 hover:border-[#d97757]/25 transition-all">
                    <div className="flex items-start justify-between">
                      <div>
                        <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816] text-[11px] font-bold mb-2">{t.train_number || t.number}</span>
                        <h3 className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-tight">{t.train_name || t.name}</h3>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">Departure</p>
                        <p className="text-[14px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{t.departure_time || t.departure}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between py-3 border-y border-black/[0.04] dark:border-white/[0.04]">
                      <div>
                        <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] uppercase">From</p>
                        <p className="text-[12px] font-semibold">{t.source || t.from}</p>
                      </div>
                      <div className="flex-1 flex items-center justify-center px-4">
                        <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.08]" />
                        <Train className="w-3.5 h-3.5 mx-2 text-[#d97757] opacity-60" />
                        <div className="h-px flex-1 bg-black/[0.08] dark:bg-white/[0.08]" />
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] uppercase">To</p>
                        <p className="text-[12px] font-semibold">{t.destination || t.to}</p>
                      </div>
                    </div>
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-[#7c7269] dark:text-[#8a8278]">{t.travel_time || 'Daily service'}</span>
                      <span className="font-semibold text-emerald-500">{t.arrival_time || t.arrival} Arrival</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!result.error && !['status', 'search'].includes(activeFeature) && (
            <div className="space-y-4">
              <SectionHeader
                icon={activeFeature === 'route' ? Navigation : Train}
                title={activeFeature === 'route' ? `Route — Train ${form.trainNumber}` : `Service info — Train ${form.trainNumber}`}
              />

              {/* Station table for route */}
              {activeFeature === 'route' && Array.isArray(result.stations) && (
                <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left">
                      <thead className="bg-[#faf8f0] dark:bg-[#141312] border-b border-black/[0.06] dark:border-white/[0.05]">
                        <tr>
                          {['#', 'Station', 'Arrival', 'Departure', 'Day'].map((h, i) => (
                            <th key={h} className={cn('px-5 py-3 text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278]', i > 1 && 'text-right')}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-black/[0.04] dark:divide-white/[0.04]">
                        {result.stations.map((s, i) => (
                          <tr key={i} className="hover:bg-black/[0.02] dark:hover:bg-white/[0.02] transition-colors">
                            <td className="px-5 py-3 text-[11px] text-[#7c7269] dark:text-[#8a8278]">{i + 1}</td>
                            <td className="px-5 py-3">
                              <p className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{s.station_name || s.name}</p>
                              <p className="text-[10px] font-mono text-[#7c7269] dark:text-[#8a8278]">{s.station_code || s.code}</p>
                            </td>
                            <td className="px-5 py-3 text-[12px] text-right text-[#7c7269] dark:text-[#8a8278] font-bold">{s.arrival || '—'}</td>
                            <td className="px-5 py-3 text-[12px] text-right text-[#7c7269] dark:text-[#8a8278]">{s.departure || '—'}</td>
                            <td className="px-5 py-3 text-[12px] text-right text-[#7c7269] dark:text-[#8a8278]">Day {s.day || '1'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* Service Details Card */}
              {activeFeature === 'service' && (
                <div className="p-5 rounded-2xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] mb-6">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    <div>
                      <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] uppercase mb-1">Train Identity</p>
                      <p className="text-[14px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{result.name}</p>
                      <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">{result.type} · {result.zone} Zone</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] uppercase mb-1">Route</p>
                      <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{result.from} → {result.to}</p>
                    </div>
                    <div>
                      <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] uppercase mb-1">Available Classes</p>
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {(result.classes || '').split('|').map(c => (
                          <span key={c} className="px-2 py-0.5 rounded-md bg-[#d97757]/10 text-[#d97757] text-[10px] font-bold border border-[#d97757]/10 uppercase">
                            {c.trim()}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Service days grid */}
              {activeFeature === 'service' && result.service_days && (
                <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                  {Object.entries(result.service_days).map(([day, runs]) => (
                    <div key={day} className={cn(
                      'flex flex-col items-center gap-1.5 p-3 rounded-xl border text-center',
                      runs
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600'
                        : 'bg-[#faf8f0] dark:bg-[#141312] border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278]'
                    )}>
                      <span className="text-[12px] font-semibold capitalize">{day}</span>
                      <span className="text-[10px]">{runs ? '✓ Runs' : '✗ No service'}</span>
                    </div>
                  ))}
                </div>
              )}

              {/* Raw data toggle */}
              <details className="group pt-2 border-t border-black/[0.05] dark:border-white/[0.04]">
                <summary className="flex items-center gap-2 cursor-pointer text-[11px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6] list-none transition-colors duration-150 select-none">
                  <Database className="w-3.5 h-3.5" /> Raw response data
                </summary>
                <pre className="mt-3 p-4 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05] text-[11px] font-mono text-[#7c7269] dark:text-[#8a8278] overflow-auto max-h-80">
                  {JSON.stringify(result, null, 2)}
                </pre>
              </details>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default TrainExplorer;