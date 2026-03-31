import React, { useState, useRef } from 'react';
import {
  Hospital, Phone, MapPin, Star, Search,
  Loader2, ArrowRight, ExternalLink,
  Info, ChevronDown, AlertTriangle,
  Heart, Shield, Crosshair, Clock, FlaskConical,
  Stethoscope, Pill, Zap, Navigation,
  Activity, Plus
} from 'lucide-react';
import { createPortal } from 'react-dom';
import api from '../api';
import { cn } from "@/lib/utils";
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import PlaceDetailsView from '../components/PlaceDetailsView';

/* ── Design tokens ─────────────────────────────────────────────────────────── */
const C = {
  bg:      'bg-[#fffdf5] dark:bg-[#121110]',
  card:    'bg-white dark:bg-[#1c1b18]',
  input:   'bg-[#faf8f0] dark:bg-[#141312]',
  border:  'border-black/[0.07] dark:border-white/[0.06]',
  divider: 'border-black/[0.05] dark:border-white/[0.04]',
  textPri: 'text-[#1a1816] dark:text-[#f0ede6]',
  textMut: 'text-[#7c7269] dark:text-[#8a8278]',
};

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

const btnPrimary = cn(
  'flex items-center justify-center gap-2 h-10 px-5 rounded-xl',
  'text-[13px] font-semibold text-white bg-[#d97757]',
  'shadow-[0_2px_12px_rgba(217,119,87,0.28)]',
  'hover:shadow-[0_4px_20px_rgba(217,119,87,0.38)] hover:-translate-y-px active:translate-y-0',
  'disabled:opacity-50 disabled:pointer-events-none transition-all duration-150'
);

/* ── Facility type config ───────────────────────────────────────────────────── */
const TYPE_CONFIG = {
  hospital:   { icon: Hospital,     color: 'text-red-500',    bg: 'bg-red-500/10',    label: 'Hospital' },
  clinic:     { icon: Stethoscope,  color: 'text-blue-500',   bg: 'bg-blue-500/10',   label: 'Clinic' },
  pharmacy:   { icon: Pill,         color: 'text-emerald-500',bg: 'bg-emerald-500/10',label: 'Pharmacy' },
  doctors:    { icon: Stethoscope,  color: 'text-purple-500', bg: 'bg-purple-500/10', label: 'Doctor' },
  emergency:  { icon: Zap,          color: 'text-amber-500',  bg: 'bg-amber-500/10',  label: 'Emergency' },
  blood_bank: { icon: Heart,        color: 'text-rose-500',   bg: 'bg-rose-500/10',   label: 'Blood Bank' },
  laboratory: { icon: FlaskConical, color: 'text-indigo-500', bg: 'bg-indigo-500/10', label: 'Lab' },
};

/* ── Section header ─────────────────────────────────────────────────────────── */
const SectionHeader = ({ icon: Icon, label, action }) => (
  <div className={cn('px-5 py-3 border-b flex items-center justify-between', C.divider)}>
    <div className="flex items-center gap-2">
      <Icon className="w-3.5 h-3.5 text-[#d97757]" />
      <span className={cn('text-[10px] font-semibold uppercase tracking-widest', C.textMut)}>{label}</span>
    </div>
    {action}
  </div>
);

/* ── Skeleton ───────────────────────────────────────────────────────────────── */
const Skeleton = ({ className }) => (
  <div className={cn('animate-pulse rounded-xl bg-black/[0.05] dark:bg-white/[0.05]', className)} />
);

/* ── Location autocomplete ──────────────────────────────────────────────────── */
const LocationAutocomplete = ({ value, onChange, onSelect }) => {
  const [suggestions, setSuggestions] = useState([]);
  const [loading,     setLoading]     = useState(false);
  const [show,        setShow]        = useState(false);
  const timer = useRef(null);

  const fetchSuggestions = async (q) => {
    if (!q || q.length < 2) { setSuggestions([]); return; }
    setLoading(true);
    try {
      // Corrected to POST to match AI Service v3
      const { data } = await api.post('/ai/location/search', { query: q });
      setSuggestions(Array.isArray(data) ? data : []);
    } catch { setSuggestions([]); }
    finally { setLoading(false); }
  };

  const handleChange = (v) => {
    onChange(v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchSuggestions(v), 300);
    setShow(true);
  };

  return (
    <div className="relative w-full">
      <label className={labelCls}>Location</label>
      <div className="relative group/loc">
        <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#7c7269] group-focus-within/loc:text-[#d97757] transition-colors" />
        <input
          placeholder="City, landmark or area…"
          className={cn(inputCls, 'pl-9')}
          value={value}
          onChange={e => handleChange(e.target.value)}
          onFocus={() => setShow(true)}
          onBlur={() => setTimeout(() => setShow(false), 200)}
        />
        {loading && (
          <Loader2 className="absolute right-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 animate-spin text-[#d97757]" />
        )}
      </div>

      {show && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-[1001] rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white/95 dark:bg-[#1c1b18]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="max-h-64 overflow-y-auto scrollbar-hide">
            <div className="px-4 py-2 border-b border-black/[0.04] dark:border-white/[0.04] bg-[#faf8f0]/50 dark:bg-[#141312]/50">
              <span className="text-[9px] font-black text-[#d97757] uppercase tracking-widest">Suggested Locations</span>
            </div>
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onSelect(s);
                  setShow(false);
                }}
                className="w-full px-4 py-3.5 text-left hover:bg-[#d97757]/5 dark:hover:bg-[#d97757]/10 border-b last:border-0 border-black/[0.03] dark:border-white/[0.03] transition-all flex items-center gap-3 group/item text-[#1a1816] dark:text-[#f0ede6]"
              >
                <div className="w-9 h-9 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] flex items-center justify-center shrink-0 group-hover/item:border-[#d97757]/30 transition-colors">
                  <MapPin className="w-4 h-4 text-[#d97757]" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between mb-0.5">
                    <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6] group-hover/item:text-[#d97757] transition-colors truncate">
                      {s.name || s.display_name?.split(',')[0] || "Location"}
                    </span>
                    {s.address?.country_code && (
                      <span className="text-[10px] font-black bg-[#d97757]/10 text-[#d97757] px-1.5 py-0.5 rounded-md ml-2 shrink-0 uppercase">
                        {s.address.country_code}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate opacity-80 leading-tight">
                    {s.display_name || "Select this location"}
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

/* ── Hospital card ──────────────────────────────────────────────────────────── */
const HospitalCard = ({ facility, onDetails }) => {
  const config = TYPE_CONFIG[facility.type] || TYPE_CONFIG.hospital;
  const Icon   = config.icon;

  return (
    <div className={cn(
      'group flex flex-col rounded-2xl border overflow-hidden transition-all duration-200',
      C.card, C.border,
      'hover:border-black/[0.12] dark:hover:border-white/[0.10]',
      'hover:shadow-[0_8px_32px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_8px_32px_rgba(0,0,0,0.35)]',
      'hover:-translate-y-0.5'
    )}>

      {/* Card header strip */}
      <div className={cn('px-5 py-4 border-b flex items-start justify-between gap-3', C.divider)}>
        <div className="flex items-center gap-3">
          <div className={cn(
            'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
            config.bg
          )}>
            <Icon className={cn('w-4 h-4', config.color)} />
          </div>
          <div>
            <h3 className={cn('text-[13px] font-semibold leading-tight line-clamp-1', C.textPri)}>
              {facility.name}
            </h3>
            <div className="flex items-center gap-2 mt-0.5">
              <span className={cn('text-[10px] font-medium', C.textMut)}>
                {config.label}
              </span>
              {facility.emergency === 'yes' && (
                <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-red-500/10 text-red-500 text-[9px] font-bold uppercase tracking-wide">
                  <Zap className="w-2.5 h-2.5" /> 24/7
                </span>
              )}
            </div>
          </div>
        </div>

        {facility.rating && (
          <div className="flex items-center gap-1 shrink-0">
            <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
            <span className={cn('text-[12px] font-bold', C.textPri)}>{facility.rating}</span>
          </div>
        )}
      </div>

      {/* Body */}
      <div className="flex flex-col flex-1 p-4 space-y-3">

        {/* Address */}
        <div className="flex items-start gap-2">
          <MapPin className="w-3 h-3 text-[#d97757] mt-0.5 shrink-0" />
          <p className={cn('text-[12px] leading-relaxed line-clamp-2', C.textMut)}>
            {facility.address}
          </p>
        </div>

        {/* Phone */}
        {facility.phone && (
          <div className="flex items-center gap-2">
            <Phone className="w-3 h-3 text-[#d97757] shrink-0" />
            <span className={cn('text-[12px] font-semibold', C.textPri)}>{facility.phone}</span>
          </div>
        )}

        {/* Hours */}
        {facility.opening_hours && (
          <div className="flex items-center gap-2">
            <Clock className="w-3 h-3 text-[#d97757] shrink-0" />
            <span className={cn(
              'text-[12px] font-semibold',
              facility.opening_hours?.includes('24') ? 'text-emerald-500' : C.textPri
            )}>
              {facility.opening_hours}
            </span>
          </div>
        )}

        {/* Divider */}
        <div className={cn('h-px', 'bg-black/[0.04] dark:bg-white/[0.04]')} />

        {/* Specialty chips */}
        {facility.specialties?.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {facility.specialties.slice(0, 3).map((s, i) => (
              <span key={i} className={cn(
                'px-2 py-0.5 rounded-lg text-[10px] font-medium',
                C.input, 'border', C.border, C.textMut
              )}>
                {s}
              </span>
            ))}
            {facility.specialties.length > 3 && (
              <span className={cn('text-[10px] self-center', C.textMut)}>
                +{facility.specialties.length - 3}
              </span>
            )}
          </div>
        )}

        <div className="flex-1" />

        {/* Actions */}
        <div className="flex gap-2 pt-1">
          <a
            href={facility.directions_url}
            target="_blank"
            rel="noreferrer"
            className={cn(
              'flex-1 h-9 rounded-xl flex items-center justify-center gap-1.5',
              'text-[12px] font-semibold transition-all duration-150',
              'bg-[#d97757]/10 text-[#d97757] border border-[#d97757]/20',
              'hover:bg-[#d97757] hover:text-white hover:border-[#d97757]',
              'hover:shadow-[0_2px_12px_rgba(217,119,87,0.28)]'
            )}
          >
            <Navigation className="w-3.5 h-3.5" />
            Navigate
          </a>
          <button
            onClick={() => onDetails(facility)}
            className={cn(
              'w-9 h-9 rounded-xl flex items-center justify-center shrink-0',
              C.input, 'border', C.border,
              C.textMut, 'hover:text-[#d97757] hover:border-[#d97757]/30 transition-all duration-150'
            )}
          >
            <ExternalLink className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};

/* ── Loading skeleton grid ──────────────────────────────────────────────────── */
const LoadingSkeleton = () => (
  <div className="space-y-6">
    <div className="space-y-2">
      <Skeleton className="h-5 w-40" />
      <Skeleton className="h-4 w-24" />
    </div>
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
      {[1,2,3,4,5,6].map(i => (
        <div key={i} className={cn('rounded-2xl border overflow-hidden', C.card, C.border)}
          style={{ animationDelay: `${i * 60}ms` }}>
          <div className={cn('px-5 py-4 border-b flex items-center gap-3', C.divider)}>
            <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
            <div className="space-y-1.5 flex-1">
              <Skeleton className="h-3.5 w-3/4" />
              <Skeleton className="h-3 w-1/2" />
            </div>
          </div>
          <div className="p-4 space-y-3">
            <Skeleton className="h-3 w-full" />
            <Skeleton className="h-3 w-5/6" />
            <Skeleton className="h-3 w-2/3" />
            <div className="flex gap-1.5 pt-1">
              <Skeleton className="h-5 w-16 rounded-lg" />
              <Skeleton className="h-5 w-14 rounded-lg" />
            </div>
            <div className="flex gap-2 pt-2">
              <Skeleton className="flex-1 h-9 rounded-xl" />
              <Skeleton className="w-9 h-9 rounded-xl shrink-0" />
            </div>
          </div>
        </div>
      ))}
    </div>
  </div>
);

/* ══════════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════════════════════════ */
const HospitalExplorer = () => {
  const [location,  setLocation]  = useState('');
  const [selectedGeo, setSelectedGeo] = useState(null);
  const [loading,   setLoading]   = useState(false);
  const [result,    setResult]    = useState(null);
  const [filter,    setFilter]    = useState('all');
  const [radius,    setRadius]    = useState(5000);
  const [visCount,  setVisCount]  = useState(9);
  const [placeDetails, setPlaceDetails] = useState(null);

  const handleSearch = async (isEmergency = false) => {
    const queryLoc = selectedGeo?.display_name || location;
    if (!queryLoc) return;
    setLoading(true);
    setResult(null);
    setFilter('all');
    setVisCount(9);
    try {
      const endpoint = isEmergency ? '/ai/hospital/emergency' : '/ai/hospital/search';
      const { data } = await api.post(endpoint, { 
        location: queryLoc, 
        radius_m: radius, 
        limit: 30, 
        enrich: 1 
      });
      setResult(data);
    } catch {
      setResult({ error: 'Search failed. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const filtered = result?.facilities?.filter(f => {
    if (filter === 'all')       return true;
    if (filter === 'emergency') return f.emergency === 'yes';
    return f.type === filter;
  }) || [];

  const FILTER_TABS = [
    { id: 'all',       label: 'All' },
    { id: 'hospital',  label: 'Hospitals' },
    { id: 'clinic',    label: 'Clinics' },
    { id: 'pharmacy',  label: 'Pharmacy' },
    { id: 'emergency', label: '24/7 Only' },
  ];

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* ── Page header ── */}
      <div className={cn('pb-5 border-b', C.divider)}>
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-red-500/10 flex items-center justify-center">
            <Hospital className="w-4 h-4 text-red-500" />
          </div>
          <h1 className={cn('text-[20px] font-bold tracking-tight', C.textPri)}>Hospital Explorer</h1>
        </div>
        <p className={cn('text-[13px] ml-11', C.textMut)}>
          Find verified healthcare facilities, pharmacies and emergency services near you.
        </p>
      </div>

      {/* ── Search card ── */}
      <div className={cn('rounded-2xl border overflow-visible z-[60]', C.card, C.border)}>
        <SectionHeader icon={Search} label="Search parameters" />
        <div className="p-5 space-y-4">

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* Location */}
            <div className="sm:col-span-2">
              <LocationAutocomplete
                value={location}
                onChange={setLocation}
                onSelect={geo => {
                  setLocation(geo.name || geo.display_name?.split(',')[0]);
                  setSelectedGeo(geo);
                }}
              />
            </div>

            {/* Radius */}
            <div>
              <label className={labelCls}>Search radius</label>
              <Select value={String(radius)} onValueChange={v => setRadius(Number(v))}>
                <SelectTrigger className={inputCls}>
                  <SelectValue placeholder="Select radius" />
                </SelectTrigger>
                <SelectContent className="z-[120]">
                  <SelectItem value="2000">2 km — Nearby</SelectItem>
                  <SelectItem value="5000">5 km — Moderate</SelectItem>
                  <SelectItem value="10000">10 km — Wide</SelectItem>
                  <SelectItem value="20000">20 km — City scale</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Primary search */}
          <button
            onClick={() => handleSearch(false)}
            disabled={loading || !location}
            className={cn(btnPrimary, 'w-full')}
          >
            {loading
              ? <><Loader2 className="w-4 h-4 animate-spin" />Searching…</>
              : <><Search className="w-4 h-4" />Find Healthcare</>
            }
          </button>

          {/* Quick action pills */}
          <div className={cn('pt-4 border-t flex flex-wrap gap-2', C.divider)}>
            <p className={cn('text-[10px] font-semibold uppercase tracking-widest self-center mr-1', C.textMut)}>
              Quick:
            </p>
            {[
              { label: 'Emergency near me', icon: AlertTriangle, color: 'red',     action: () => handleSearch(true) },
              { label: 'Blood banks',       icon: Heart,         color: 'rose',    action: () => { setFilter('blood_bank'); } },
              { label: '24/7 pharmacies',   icon: Pill,          color: 'emerald', action: () => setFilter('pharmacy') },
            ].map((q, i) => (
              <button
                key={i}
                onClick={q.action}
                className={cn(
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-[11px] font-semibold transition-all',
                  q.color === 'red'
                    ? 'bg-red-500/10 text-red-500 border border-red-500/20 hover:bg-red-500/15'
                    : q.color === 'rose'
                    ? 'bg-rose-500/10 text-rose-500 border border-rose-500/20 hover:bg-rose-500/15'
                    : 'bg-emerald-500/10 text-emerald-500 border border-emerald-500/20 hover:bg-emerald-500/15'
                )}
              >
                <q.icon className="w-3 h-3" />
                {q.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Loading ── */}
      {loading && <LoadingSkeleton />}

      {/* ── Results ── */}
      {result && !loading && (
        <div className="space-y-5 animate-in fade-in slide-in-from-bottom-2 duration-300">

          {result.error ? (
            <div className="flex items-center gap-2.5 p-4 rounded-xl bg-red-50 dark:bg-red-500/[0.07] border border-red-200/70 dark:border-red-500/20">
              <Info className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-[12px] text-red-600 dark:text-red-400">{result.error}</p>
            </div>
          ) : (
            <>
              {/* Emergency helplines banner */}
              {result.emergency_numbers && (
                <div className={cn('rounded-2xl border overflow-hidden', C.card, 'border-red-500/20')}>
                  <div className="px-5 py-3 bg-red-500/[0.04] border-b border-red-500/10 flex items-center gap-2">
                    <Zap className="w-3.5 h-3.5 text-red-500" />
                    <span className="text-[10px] font-semibold uppercase tracking-widest text-red-500">
                      Emergency helplines — {result.location?.city || 'Local'}
                    </span>
                  </div>
                  <div className="px-5 py-4 flex flex-wrap gap-3">
                    {Object.entries(result.emergency_numbers).slice(0, 5).map(([label, num]) => (
                      <div key={label} className={cn('flex items-center gap-3 px-4 py-2.5 rounded-xl border', C.input, C.border)}>
                        <div>
                          <p className={cn('text-[10px] font-semibold uppercase tracking-widest', C.textMut)}>{label}</p>
                          <p className={cn('text-[16px] font-bold tracking-tight', C.textPri)}>{num}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Filter bar + count */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Shield className="w-3.5 h-3.5 text-[#d97757]" />
                  <span className={cn('text-[13px] font-semibold', C.textPri)}>
                    {filtered.length} facilities found
                  </span>
                </div>
                <div className="flex items-center gap-1 p-1 rounded-xl bg-black/[0.03] dark:bg-white/[0.03] overflow-x-auto">
                  {FILTER_TABS.map(tab => (
                    <button
                      key={tab.id}
                      onClick={() => setFilter(tab.id)}
                      className={cn(
                        'flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-[11px] font-semibold transition-all whitespace-nowrap',
                        filter === tab.id
                          ? cn('bg-white dark:bg-[#1c1b18] text-[#d97757] shadow-sm border', C.border)
                          : cn(C.textMut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]')
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Grid */}
              {filtered.length === 0 ? (
                <div className={cn(
                  'flex flex-col items-center justify-center py-16 gap-4 rounded-2xl border border-dashed text-center',
                  C.divider
                )}>
                  <div className={cn('w-12 h-12 rounded-2xl flex items-center justify-center', C.input)}>
                    <Crosshair className="w-6 h-6 text-[#7c7269]/40" />
                  </div>
                  <div className="space-y-1">
                    <p className={cn('text-[14px] font-semibold', C.textPri)}>No facilities match</p>
                    <p className={cn('text-[12px]', C.textMut)}>Try a different filter or wider radius.</p>
                  </div>
                  <button onClick={() => setFilter('all')} className={cn(btnPrimary)}>
                    Show all
                  </button>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {filtered.slice(0, visCount).map((fac, idx) => (
                      <HospitalCard key={idx} facility={fac} onDetails={setPlaceDetails} />
                    ))}
                  </div>

                  {filtered.length > visCount && (
                    <div className="flex justify-center pt-2">
                      <button
                        onClick={() => setVisCount(p => p + 9)}
                        className={cn(
                          'flex items-center gap-2 px-5 py-2.5 rounded-xl',
                          'text-[12px] font-medium', C.textMut,
                          'border border-dashed', C.border,
                          'hover:border-[#d97757]/40 hover:text-[#d97757] hover:bg-[#d97757]/[0.04]',
                          'transition-all duration-150'
                        )}
                      >
                        <ChevronDown className="w-3.5 h-3.5" />
                        Show more
                        <span className="px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.05] text-[10px] font-semibold">
                          {filtered.length - visCount} left
                        </span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Empty state / info cards ── */}
      {!result && !loading && (
        <div className={cn('rounded-2xl border overflow-hidden', C.card, C.border)}>
          <SectionHeader icon={Info} label="About this tool" />
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-black/[0.05] dark:divide-white/[0.04]">
            {[
              {
                icon: Shield,
                color: 'text-blue-500',
                bg: 'bg-blue-500/10',
                title: 'Live verified data',
                desc: 'Real-time data from OSM, government records and healthcare platforms.',
              },
              {
                icon: Zap,
                color: 'text-amber-500',
                bg: 'bg-amber-500/10',
                title: 'Emergency ready',
                desc: 'Instant access to 24/7 hospitals and local emergency helplines.',
              },
              {
                icon: Activity,
                color: 'text-emerald-500',
                bg: 'bg-emerald-500/10',
                title: 'Global coverage',
                desc: 'Coverage in 190+ countries from major cities to remote areas.',
              },
            ].map((f, i) => (
              <div key={i} className="p-5 space-y-3">
                <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center', f.bg)}>
                  <f.icon className={cn('w-4 h-4', f.color)} />
                </div>
                <p className={cn('text-[13px] font-semibold', C.textPri)}>{f.title}</p>
                <p className={cn('text-[12px] leading-relaxed', C.textMut)}>{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Place Details Portal ── */}
      {placeDetails && typeof document !== 'undefined' && createPortal(
        <PlaceDetailsView 
          place={{
            ...placeDetails,
            place_name: placeDetails.name,
            location: placeDetails.address,
            image: placeDetails.image || '',
            lat: placeDetails.lat,
            lon: placeDetails.lon
          }} 
          onClose={() => setPlaceDetails(null)} 
          tripDestination={selectedGeo ? [selectedGeo.lon, selectedGeo.lat] : null}
        />,
        document.body
      )}

    </div>
  );
};

export default HospitalExplorer;