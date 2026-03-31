import React, { useState, useEffect, useRef } from 'react';
import { useParams, Link } from 'react-router-dom';
import {
  Plane, Hotel, Bus, Train, Search, Trash2, CreditCard,
  Clock, ArrowRight, MapPin, Calendar, Navigation,
  CheckCircle2, Sparkles, ExternalLink, Radio, AlertCircle,
  Loader2, Globe, Star, Pencil, Check, ShieldAlert, X, RotateCcw,ChevronDown,Plus
} from 'lucide-react';
import { toast } from "sonner";
import api from '../api';
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { format, parseISO, isValid, startOfDay, differenceInDays, addDays } from "date-fns";
import { cn } from '@/lib/utils';
import { getAirlineLogo } from '../lib/airlineData';


// ─── Helpers ──────────────────────────────────────────────────────────────────
const formatPrice = (p) => {
  if (!p || p === 'N/A' || p === 'Check Fare' || p === 'Check Price') return null;
  // If it's already a range string like ₹low - ₹high, return as is
  if (typeof p === 'string' && p.includes('–')) return p;
  if (typeof p === 'string' && p.includes('-')) return p;
  const num = String(p).replace(/[^\d.]/g, '');
  return num ? `₹${Number(num).toLocaleString('en-IN')}` : null;
};
const typeIcon = { flight: Plane, hotel: Hotel, bus: Bus, train: Train, local_transport: Navigation };

// ─── Location/Place/Airport Autocomplete Component ───────────────────────────
const LocationInput = ({ label, value, onChange, placeholder, icon: Icon = MapPin, isAirport = false, isTrain = false }) => {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const timer = useRef(null);

  const fetchSuggestions = async (q) => {
    if (!q || q.length < 2) { setSuggestions([]); return; }
    setLoading(true);
    try {
      if (isAirport) {
        const { data } = await api.post('/ai/flight/find-airport', { query: q });
        setSuggestions(Array.isArray(data) ? data : []);
      } else if (isTrain) {
        const { data } = await api.get(`/ai/train/stations?query=${q}`);
        setSuggestions(Array.isArray(data?.stations) ? data.stations : []);
      } else {
        const { data } = await api.get(`/ai/location/search?query=${q}`);
        setSuggestions(data);
      }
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

  const inputCls = cn(
    'w-full h-10 pl-10 pr-4 rounded-xl text-[13px]',
    'bg-[#faf8f0] dark:bg-[#141312]',
    'border border-black/[0.09] dark:border-white/[0.08]',
    'text-[#1a1816] dark:text-[#f0ede6]',
    'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
    'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
    'transition-all duration-150'
  );

  const labelCls = 'block text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] mb-1.5 ml-1';

  return (
    <div className="relative group/autocomplete">
      <label className={labelCls}>{label}</label>
      <div className="relative">
        <Icon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] group-focus-within/autocomplete:text-[#d97757] transition-colors" />
        <input 
          placeholder={placeholder} 
          className={inputCls} 
          value={value} 
          onChange={handleChange}
          onFocus={() => setShow(true)}
          onBlur={() => setTimeout(() => setShow(false), 200)}
        />
        {loading && (
          <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#d97757]" />
          </div>
        )}
      </div>

      {show && suggestions.length > 0 && (
        <div className="absolute top-full left-0 right-0 mt-2 z-[1001] rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white/95 dark:bg-[#1c1b18]/95 backdrop-blur-xl shadow-[0_20px_50px_rgba(0,0,0,0.15)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="max-h-64 overflow-y-auto scrollbar-hide py-1">
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  const val = isTrain ? s.code : (s.code || s.iata || s.city || s.name);
                  onChange(val);
                  setShow(false);
                }}
                className="w-full px-4 py-3 text-left hover:bg-[#d97757]/5 dark:hover:bg-[#d97757]/10 border-b last:border-0 border-black/[0.03] dark:border-white/[0.03] transition-all flex items-center gap-3 group/item text-wrap"
              >
                <div className="w-8 h-8 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] flex items-center justify-center shrink-0 group-hover/item:border-[#d97757]/30 transition-colors">
                  {isAirport ? <Plane className="w-3.5 h-3.5 text-[#d97757]" /> : isTrain ? <Train className="w-3.5 h-3.5 text-[#d97757]" /> : <MapPin className="w-3.5 h-3.5 text-[#d97757]" />}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6] group-hover/item:text-[#d97757] transition-colors truncate">
                      {s.name}
                    </span>
                    {s.code && (
                      <span className="text-[11px] font-black bg-[#d97757]/10 text-[#d97757] px-1.5 py-0.5 rounded-md ml-2 shrink-0">
                        {s.code}
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate mt-0.5 opacity-80">
                    {isTrain ? (s.state + (s.zone ? ` · ${s.zone} Zone` : '')) : `${s.city ? `${s.city}, ` : ''}${s.country}`}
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

// ─── Flight Path Header ────────────────────────────────────────────────────────
const FlightPathHeader = ({ source, destination, loading }) => {
  if (!source && !destination) return null;
  return (
    <div className="relative h-16 rounded-2xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] overflow-hidden flex items-center px-6">
      <div className="flex-1 flex items-center justify-center gap-6 relative z-10 w-full">
        <span className="text-lg font-black tracking-tighter text-[#1a1816] dark:text-[#f0ede6]">
          {source || '???'}
        </span>

        <div className="flex-1 max-w-[200px] h-px bg-black/[0.1] dark:bg-white/[0.1] relative">
          <div className={cn(
            "absolute top-1/2 -translate-y-1/2 flex items-center",
            loading ? "animate-[smallflight_2s_infinite_linear] opacity-100" : "left-1/2 -translate-x-1/2 opacity-40"
          )}>
            <div className="w-1 h-1 rounded-full bg-[#d97757]/30 blur-[1px]" />
            <Plane className="w-4 h-4 text-[#d97757] rotate-90" />
          </div>
        </div>

        <span className="text-lg font-black tracking-tighter text-[#1a1816] dark:text-[#f0ede6]">
          {destination || '???'}
        </span>
      </div>
      
      <style>{`
        @keyframes smallflight {
          0% { left: 0%; opacity: 0; }
          20% { opacity: 1; }
          80% { opacity: 1; }
          100% { left: 100%; opacity: 0; }
        }
      `}</style>
    </div>
  );
};

// ─── Shared classes ────────────────────────────────────────────────────────────
const inputCls = cn(
  'w-full h-10 px-3.5 rounded-lg text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
  'transition-all duration-150'
);
const labelCls = 'block text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] mb-1.5';
const ctaBtn = cn(
  'w-full h-10 rounded-xl text-[13px] font-semibold flex items-center justify-center gap-2',
  'bg-[#d97757] text-white',
  'shadow-[0_2px_12px_rgba(217,119,87,0.30)]',
  'hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0',
  'disabled:opacity-50 disabled:pointer-events-none transition-all duration-150'
);

// ─── Tab config ────────────────────────────────────────────────────────────────
const TABS = [
  { id: 'flights', label: 'Flights', icon: Plane },
  { id: 'hotels',  label: 'Hotels',  icon: Hotel },
  { id: 'trains',  label: 'Trains',  icon: Train },
  { id: 'buses',   label: 'Buses',   icon: Bus   },
];

// ─── Date picker field ─────────────────────────────────────────────────────────
const safeParse = (str) => {
  if (!str) return null;
  const [y, m, d] = str.split('-').map(Number);
  if (isNaN(y) || isNaN(m) || isNaN(d)) return null;
  return new Date(y, m - 1, d);
};

const DateField = ({ label, field, form, setForm }) => {
  const [open, setOpen] = useState(false);
  const val = form[field];
  const parsed = safeParse(val);
  return (
    <div className="relative">
      <label className={labelCls}>{label}</label>
      <button
        type="button"
        onClick={() => setOpen(o => !o)}
        className={cn(inputCls, 'flex items-center gap-2 text-left', !val && 'text-[#7c7269]/50')}
      >
        <Calendar className="w-3.5 h-3.5 text-[#7c7269] dark:text-[#8a8278] shrink-0" />
        {parsed && isValid(parsed) ? format(parsed, 'MMM d, yyyy') : 'Pick a date'}
      </button>
      {open && (
        <div className="absolute top-full left-0 mt-2 z-[1000] rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-[#fffdf5] dark:bg-[#1c1b18] shadow-[0_8px_32px_rgba(0,0,0,0.12)] animate-in fade-in zoom-in-95 duration-150 p-1.5">
          <CalendarUI
            mode="single"
            selected={parsed}
            onSelect={(date) => {
              if (date) {
                const formatted = format(date, 'yyyy-MM-dd');
                
                // For Hotels: Handle check-in/out logic
                if (field === 'check_in') {
                  setForm(p => {
                    const next = { ...p, [field]: formatted };
                    if (p.check_out && date >= parseISO(p.check_out)) {
                      // If check-in moves past check-out, push check-out forward by 1 day
                      next.check_out = format(addDays(date, 1), 'yyyy-MM-dd');
                    }
                    return next;
                  });
                } else if (field === 'check_out') {
                  setForm(p => ({ ...p, [field]: formatted }));
                  if (form.check_in) {
                    const nights = differenceInDays(date, parseISO(form.check_in));
                    if (nights > 0) {
                      toast.info(`Staying for ${nights} night${nights > 1 ? 's' : ''}.`);
                    }
                  }
                } else {
                  // Default behavior for other date fields (e.g. departure_date)
                  setForm(p => ({ ...p, [field]: formatted }));
                }
              }
              setOpen(false);
            }}
            disabled={(date) => {
              const currentStartOfDay = startOfDay(new Date());
              if (date < currentStartOfDay) return true;
              if (field === 'check_out' && form.check_in) {
                return date < startOfDay(parseISO(form.check_in));
              }
              return false;
            }}
            initialFocus
          />
        </div>
      )}
    </div>
  );
};

// ─── Scrape status banner ──────────────────────────────────────────────────────
const ScrapeStatus = ({ status }) => {
  if (!status?.message) return null;
  const ok = status.scraped;
  return (
    <div className={cn(
      'flex items-center gap-3 px-4 py-3 rounded-xl text-[12px] font-medium border',
      ok ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400'
         : 'bg-amber-500/10 border-amber-500/20 text-amber-600 dark:text-amber-400'
    )}>
      {ok ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
      <span>{status.message}</span>
      {!ok && status.url && (
        <a href={status.url} target="_blank" rel="noreferrer"
          className="ml-auto text-[11px] underline underline-offset-2 opacity-70 hover:opacity-100">
          Open Google Flights ↗
        </a>
      )}
    </div>
  );
};

// ─── Result card ───────────────────────────────────────────────────────────────
const ResultCard = ({ item, index, activeTab, onBook, onRefresh, isRefreshing }) => {
  const [expanded, setExpanded] = useState(false);
  const Icon = typeIcon[item.type] || (
    activeTab === 'flights' ? Plane : activeTab === 'hotels' ? Hotel : activeTab === 'trains' ? Train : Bus
  );
  const displayPrice = formatPrice(item.price || item.total_price || item.price_per_night || item.fare_estimate?.display);
  const priceLabel   = displayPrice || item.price || item.total_price || item.fare_estimate?.display || 'Check fare';

if (activeTab === 'flights') {
    return (
      <div className={cn(
        'group rounded-2xl border overflow-hidden transition-all duration-200',
        'bg-white dark:bg-[#1c1b18]',
        'border-black/[0.07] dark:border-white/[0.06]',
        'hover:border-[#d97757]/30 hover:shadow-[0_6px_28px_rgba(217,119,87,0.09)]',
        'hover:-translate-y-0.5'
      )}>

        {/* ── Main content ── */}
        <div className="flex flex-col sm:grid sm:grid-cols-[1fr_auto] p-5 gap-5">
          <div className="flex flex-col sm:flex-row gap-5 flex-1">

            {/* ── Airline ── */}
            <div className="flex items-center gap-3 sm:w-40 shrink-0">
              <div className={cn(
                'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 overflow-hidden',
                'bg-[#faf8f0] dark:bg-[#141312]',
                'border border-black/[0.07] dark:border-white/[0.06]'
              )}>
                {(item.logo || getAirlineLogo(item.airline, 100, 100)) ? (
                  <img
                    src={item.logo || getAirlineLogo(item.airline, 100, 100)}
                    alt={item.airline}
                    className="w-6 h-6 object-contain"
                    onError={e => { e.target.style.display = 'none'; }}
                  />
                ) : (
                  <Plane className="w-4 h-4 text-[#d97757]" />
                )}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5 flex-wrap">
                  <h3 className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate leading-tight">
                    {item.airline || 'Unknown'}
                  </h3>
                  {index === 0 && (
                    <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 text-[9px] font-semibold uppercase tracking-wide">
                      <span className="w-1 h-1 rounded-full bg-emerald-500 inline-block" />
                      Fastest
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                  {item.stops === 'Nonstop' ? 'Non-stop' : item.stops}
                </p>
              </div>
            </div>

            {/* ── Flight arc ── */}
            <div className="flex-1 flex items-center gap-3 sm:gap-6 lg:justify-center">

              {/* Departure */}
              <div className="text-left">
                <p className="text-[20px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-none tracking-tight">
                  {(() => {
                    const t = item.time?.split('-')?.[0]?.trim();
                    return (t && t !== 'N/A') ? t : (item.departure_time && item.departure_time !== 'N/A' ? item.departure_time : '--:--');
                  })()}
                </p>
                <p className="text-[9px] font-semibold uppercase tracking-widest text-[#d97757] mt-1">
                  Dep
                </p>
                {item.origin_code && (
                  <p className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] mt-0.5">{item.origin_code}</p>
                )}
              </div>

              {/* Arc connector */}
              <div className="flex-1 max-w-[130px] flex flex-col items-center gap-1.5">
                <span className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278]">
                  {item.duration}
                </span>
                <div className="w-full flex items-center gap-1">
                  <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
                  <div className="w-5 h-5 rounded-lg bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0">
                    <Plane className="w-2.5 h-2.5 text-[#d97757] rotate-90" />
                  </div>
                  <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
                </div>
              </div>

              {/* Arrival */}
              <div className="text-right">
                <p className="text-[20px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-none tracking-tight">
                  {(() => {
                    const t = item.time?.split('-')?.[1]?.trim();
                    return (t && t !== 'N/A') ? t : (item.arrival_time && item.arrival_time !== 'N/A' ? item.arrival_time : '--:--');
                  })()}
                </p>
                <p className="text-[9px] font-semibold uppercase tracking-widest text-[#d97757] mt-1">
                  Arr
                </p>
                {item.dest_code && (
                  <p className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] mt-0.5">{item.dest_code}</p>
                )}
              </div>
            </div>
          </div>

          {/* ── Pricing & CTAs ── */}
          <div className={cn(
            'flex sm:flex-col items-center sm:items-end justify-between sm:justify-start',
            'gap-4 sm:gap-4 sm:pl-5 sm:border-l border-black/[0.05] dark:border-white/[0.04] shrink-0'
          )}>
            {/* Price */}
            <div className="text-right">
              <div className="flex items-start gap-0.5 justify-end">
                <span className="text-[12px] font-semibold text-[#d97757] mt-1 leading-none">₹</span>
                <p className="text-[26px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-none">
                  {(() => {
                    const p = String(item.price || '');
                    const cleaned = p.replace(/[^\d]/g, '');
                    return cleaned ? cleaned.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1,') : (p && p !== '0' ? p : '0');
                  })()}
                </p>
              </div>
              <p className="text-[9px] font-medium text-[#7c7269] dark:text-[#8a8278] mt-0.5 uppercase tracking-widest">
                Round trip
              </p>
            </div>

            {/* Buttons */}
            <div className="flex sm:flex-col gap-2 w-full sm:w-28">
              <button
                onClick={() => {
                  if (item.booking_url) window.open(item.booking_url, '_blank');
                  else toast.info('Booking link not available for this carrier.');
                }}
                className={cn(
                  'flex-1 sm:flex-none h-9 px-3 rounded-xl text-[12px] font-semibold',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  'border border-black/[0.07] dark:border-white/[0.06]',
                  'text-[#1a1816] dark:text-[#f0ede6]',
                  'hover:bg-[#d97757] hover:text-white hover:border-[#d97757]',
                  'hover:shadow-[0_2px_12px_rgba(217,119,87,0.28)]',
                  'transition-all duration-150',
                  'flex items-center justify-center gap-1'
                )}
              >
                Book <ExternalLink className="w-3 h-3" />
              </button>
              <button
                onClick={() => onBook(item)}
                className={cn(
                  'flex-1 sm:flex-none h-9 px-3 rounded-xl text-[12px] font-semibold text-white',
                  'bg-[#d97757]',
                  'shadow-[0_2px_10px_rgba(217,119,87,0.28)]',
                  'hover:shadow-[0_4px_18px_rgba(217,119,87,0.38)] hover:-translate-y-px active:translate-y-0',
                  'transition-all duration-150',
                  'flex items-center justify-center gap-1'
                )}
              >
                <Plus className="w-3 h-3" /> Add
              </button>
            </div>
          </div>
        </div>

        {/* ── Detail strip ── */}
        <div className={cn(
          'px-5 py-2.5 flex items-center justify-between gap-4',
          'bg-[#faf8f0] dark:bg-[#141312]',
          'border-t border-black/[0.04] dark:border-white/[0.04]'
        )}>
          {item.full_detail && (
            <p className={cn(
              'text-[11px] text-[#7c7269] dark:text-[#8a8278] flex-1 font-medium leading-relaxed',
              !expanded && 'truncate'
            )}>
              <Sparkles className="inline w-3 h-3 mr-1.5 text-[#d97757]" />
              {item.full_detail}
            </p>
          )}
          <button
            onClick={() => setExpanded(!expanded)}
            className="flex items-center gap-1 text-[10px] font-semibold text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors shrink-0"
          >
            {expanded ? 'Less' : 'Details'}
            <ChevronDown className={cn('w-3 h-3 transition-transform duration-200', expanded && 'rotate-180')} />
          </button>
        </div>

        {/* ── Expanded details ── */}
        {expanded && (
          <div className={cn(
            'px-5 py-4 border-t border-black/[0.04] dark:border-white/[0.04]',
            'bg-white dark:bg-[#1c1b18]',
            'animate-in slide-in-from-top-1 fade-in duration-200'
          )}>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: 'Aircraft',   value: item.aircraft    || 'B737 / A320' },
                { label: 'Cabin',      value: item.cabin_class || 'Economy'     },
                { label: 'Baggage',    value: 'Included',  highlight: true       },
                { label: 'Seat pitch', value: '31–32 in'                        },
              ].map(({ label, value, highlight }) => (
                <div key={label} className="space-y-1">
                  <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                    {label}
                  </p>
                  <p className={cn(
                    'text-[12px] font-semibold',
                    highlight ? 'text-emerald-600 dark:text-emerald-400' : 'text-[#1a1816] dark:text-[#f0ede6]'
                  )}>
                    {value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

if (activeTab === 'hotels') {
    const hasImage = !!item.image_url;
    return (
      <div className={cn(
        'group rounded-2xl border overflow-hidden transition-all duration-200',
        'bg-white dark:bg-[#1c1b18]',
        'border-black/[0.07] dark:border-white/[0.06]',
        'hover:border-[#d97757]/25 hover:shadow-[0_6px_28px_rgba(217,119,87,0.08)]',
        'hover:-translate-y-0.5'
      )}>
        <div className="flex flex-col lg:grid lg:grid-cols-[220px_1fr_180px]">

          {/* ── Image ── */}
          <div className="relative h-48 lg:h-full overflow-hidden bg-[#faf8f0] dark:bg-[#141312] shrink-0">
            {hasImage ? (
              <img
                src={item.image_url}
                alt={item.name}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center">
                <Hotel className="w-8 h-8 text-[#d97757]/20" />
              </div>
            )}

            {/* Image badges */}
            <div className="absolute top-3 left-3 flex flex-col gap-1.5">
              {item.deal_badge && (
                <span className="px-2 py-0.5 rounded-lg bg-[#d97757] text-white text-[9px] font-semibold uppercase tracking-wide shadow-md">
                  {item.deal_badge}
                </span>
              )}
              {item.sustainable && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-lg bg-emerald-500 text-white text-[9px] font-semibold uppercase tracking-wide shadow-md">
                  <Sparkles className="w-2.5 h-2.5" /> Eco
                </span>
              )}
            </div>

            {item.source === 'openstreetmap' && (
              <div className="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md bg-[#1a1816]/60 backdrop-blur-sm text-white text-[8px] font-semibold uppercase tracking-wider border border-white/10">
                OSM
              </div>
            )}

            {/* Bottom gradient */}
            <div className="absolute bottom-0 left-0 right-0 h-10 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
          </div>

          {/* ── Main info ── */}
          <div className="p-5 space-y-4">

            {/* Name + stars + rating */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-start gap-2">
                <h3 className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-snug">
                  {item.name || 'Premium Property'}
                </h3>
                {item.stars && (
                  <div className="flex gap-0.5 mt-0.5">
                    {[...Array(parseInt(item.stars) || 0)].map((_, i) => (
                      <Star key={i} className="w-3 h-3 fill-amber-400 text-amber-400" />
                    ))}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {item.rating && (
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded-md bg-[#d97757] text-white text-[11px] font-bold leading-none">
                      {item.rating}
                    </span>
                    <div className="flex flex-col">
                      <span className="text-[11px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-none">
                        {item.rating_label || 'Excellent'}
                      </span>
                      <span className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">
                        {item.review_count || 'Verified'} reviews
                      </span>
                    </div>
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-[12px] text-[#7c7269] dark:text-[#8a8278]">
                  <MapPin className="w-3 h-3 text-[#d97757] shrink-0" />
                  <span className="truncate">{item.location || item.address || 'Central Area'}</span>
                </div>
              </div>
            </div>

            {/* Meta grid */}
            <div className="grid grid-cols-2 gap-3 py-3 border-y border-black/[0.05] dark:border-white/[0.04]">
              <div className="space-y-0.5">
                <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Room type</p>
                <p className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{item.room_type || 'Double Room'}</p>
                <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">{item.bed_type || 'Standard bedding'}</p>
              </div>
              <div className="space-y-0.5">
                <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Location</p>
                <p className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{item.distance || 'Near city centre'}</p>
                <div className="flex items-center gap-1 text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                  <Clock className="w-2.5 h-2.5" /> Check-in {item.checkin_time || '14:00'}
                </div>
              </div>
            </div>

            {/* Perk chips */}
            <div className="flex flex-wrap gap-1.5">
              {item.free_breakfast && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/8 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold border border-emerald-500/15">
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" /> Free breakfast
                </span>
              )}
              {item.free_cancel && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-emerald-500/8 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-semibold border border-emerald-500/15">
                  <span className="w-1 h-1 rounded-full bg-emerald-500 shrink-0" /> Free cancellation
                </span>
              )}
              {item.no_prepayment && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-amber-500/8 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 text-[10px] font-semibold border border-amber-500/15">
                  <span className="w-1 h-1 rounded-full bg-amber-500 shrink-0" /> Pay at property
                </span>
              )}
            </div>

            {/* Contact links */}
            {(item.phone && item.phone !== 'N/A') || (item.website && item.website !== 'N/A') ? (
              <div className="flex gap-4">
                {item.phone && item.phone !== 'N/A' && (
                  <a href={`tel:${item.phone}`} className="text-[11px] font-semibold text-[#d97757] hover:underline flex items-center gap-1">
                    {item.phone}
                  </a>
                )}
                {item.website && item.website !== 'N/A' && (
                  <a href={item.website} target="_blank" rel="noreferrer" className="text-[11px] font-semibold text-[#d97757] hover:underline flex items-center gap-1">
                    Website <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                )}
              </div>
            ) : null}
          </div>

          {/* ── Pricing column ── */}
          <div className={cn(
            'p-5 flex flex-col justify-between',
            'border-t lg:border-t-0 lg:border-l border-black/[0.05] dark:border-white/[0.04]',
            'bg-[#faf8f0]/60 dark:bg-[#141312]/50'
          )}>

            {/* Price */}
            <div className="text-right space-y-1">
              <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Per night</p>
              {item.original_price && (
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] line-through decoration-red-400/60">
                  ₹{Number(item.original_price).toLocaleString('en-IN')}
                </p>
              )}
              <p className="text-[26px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-none">
                {displayPrice || (item.price_band ? item.price_band.split('/')[0] : 'Check')}
              </p>
              {item.taxes && (
                <p className="text-[9px] text-emerald-600 dark:text-emerald-400 font-semibold">
                  +₹{item.taxes} taxes
                </p>
              )}
            </div>

            {/* Actions */}
            <div className="space-y-2 mt-5">
              {item.urgency && (
                <p className="text-[9px] font-semibold text-red-500 uppercase tracking-wide text-center bg-red-500/5 py-1.5 rounded-lg border border-red-500/10 animate-pulse">
                  {item.urgency}
                </p>
              )}

              {/* Toggle details */}
              <button
                onClick={() => setExpanded(!expanded)}
                className="w-full flex items-center justify-center gap-1 h-8 rounded-xl text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] hover:bg-[#d97757]/[0.04] transition-all duration-150"
              >
                {expanded ? 'Hide details' : 'Show details'}
                <ChevronDown className={cn('w-3 h-3 transition-transform duration-200', expanded && 'rotate-180')} />
              </button>

              {/* Refresh */}
              <button
                onClick={() => onRefresh(item, index)}
                disabled={isRefreshing}
                className={cn(
                  'w-full h-9 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1.5 transition-all duration-150',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  'border border-black/[0.07] dark:border-white/[0.06]',
                  'text-[#7c7269] dark:text-[#8a8278]',
                  'hover:border-[#d97757]/30 hover:text-[#d97757]',
                  isRefreshing && 'opacity-50 cursor-not-allowed'
                )}
              >
                <RotateCcw className={cn('w-3 h-3', isRefreshing ? 'animate-spin' : 'group-hover:rotate-180 transition-transform duration-500')} />
                Refresh prices
              </button>

              {/* Book externally */}
              <button
                onClick={() => {
                  const url = item.booking_url || item.booking_links?.booking_com;
                  if (url) window.open(url, '_blank');
                  else window.open(`https://www.google.com/search?q=${encodeURIComponent(item.name + ' ' + (item.location || ''))}`, '_blank');
                }}
                className={cn(
                  'w-full h-9 rounded-xl text-[12px] font-semibold transition-all duration-150',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  'border border-black/[0.07] dark:border-white/[0.06]',
                  'text-[#1a1816] dark:text-[#f0ede6]',
                  'hover:bg-[#d97757] hover:text-white hover:border-[#d97757]',
                  'hover:shadow-[0_2px_12px_rgba(217,119,87,0.28)]',
                  'flex items-center justify-center gap-1.5'
                )}
              >
                Book online <ExternalLink className="w-3 h-3" />
              </button>

              {/* Add to trip */}
              <button
                onClick={() => onBook(item)}
                className={cn(
                  'w-full h-9 rounded-xl text-[12px] font-semibold text-white transition-all duration-150',
                  'bg-[#d97757]',
                  'shadow-[0_2px_10px_rgba(217,119,87,0.28)]',
                  'hover:shadow-[0_4px_18px_rgba(217,119,87,0.38)] hover:-translate-y-px active:translate-y-0',
                  'flex items-center justify-center gap-1.5'
                )}
              >
                <Plus className="w-3 h-3" /> Add to trip
              </button>
            </div>
          </div>
        </div>

        {/* ── Expanded details ── */}
        {expanded && (
          <div className={cn(
            'px-5 py-5 border-t border-black/[0.04] dark:border-white/[0.04]',
            'bg-white dark:bg-[#1c1b18]',
            'animate-in slide-in-from-top-1 fade-in duration-200'
          )}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <p className="text-[10px] font-semibold text-[#d97757] uppercase tracking-widest">House rules</p>
                <ul className="space-y-2">
                  {[
                    `Check-in from ${item.checkin_time || '14:00'}`,
                    `Check-out by ${item.checkout_time || '11:00'}`,
                    `${item.room_type || 'Standard room'} — up to 2 guests`,
                  ].map((rule, i) => (
                    <li key={i} className="flex items-start gap-2 text-[12px] text-[#7c7269] dark:text-[#8a8278]">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                      {rule}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="space-y-3">
                <p className="text-[10px] font-semibold text-[#d97757] uppercase tracking-widest">Amenities</p>
                <div className="flex flex-wrap gap-1.5">
                  {(item.amenities || ['Free WiFi', 'Air conditioning', 'Desk', 'Flat-screen TV']).map((a, i) => (
                    <span key={i} className={cn(
                      'px-2.5 py-0.5 rounded-lg text-[11px] font-medium',
                      'bg-[#faf8f0] dark:bg-[#141312]',
                      'border border-black/[0.06] dark:border-white/[0.05]',
                      'text-[#7c7269] dark:text-[#8a8278]'
                    )}>
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </div>
            {item.full_detail && (
              <div className="mt-5 pt-5 border-t border-black/[0.04] dark:border-white/[0.04]">
                <p className="text-[10px] font-semibold text-[#d97757] uppercase tracking-widest mb-2">About</p>
                <p className="text-[12px] leading-relaxed text-[#7c7269] dark:text-[#8a8278]">{item.full_detail}</p>
              </div>
            )}
          </div>
        )}

        {/* ── Verification strip ── */}
        <div className={cn(
          'px-5 py-2.5 flex items-center justify-between gap-4',
          'bg-amber-500/[0.04] dark:bg-amber-500/[0.03]',
          'border-t border-amber-500/10'
        )}>
          <div className="flex items-center gap-2">
            <ShieldAlert className="w-3 h-3 text-amber-500 shrink-0" />
            <p className="text-[10px] font-medium text-amber-600/80 dark:text-amber-500/70 leading-relaxed">
              Prices change frequently — confirm the final rate on the booking platform before paying.
            </p>
          </div>
          {item.landmarks?.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 shrink-0">
              <p className="text-[9px] font-semibold text-[#7c7269] uppercase tracking-widest">Near</p>
              {item.landmarks.slice(0, 2).map((l, i) => (
                <span key={i} className={cn(
                  'text-[9px] font-semibold px-2 py-0.5 rounded-md uppercase',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  'border border-black/[0.06] dark:border-white/[0.05]',
                  'text-[#1a1816] dark:text-[#f0ede6]'
                )}>
                  {l}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
if (activeTab === 'trains') {
    return (
      <div className={cn(
        'group rounded-2xl border overflow-hidden transition-all duration-200',
        'bg-white dark:bg-[#1c1b18]',
        'border-black/[0.07] dark:border-white/[0.06]',
        'hover:border-[#d97757]/25 hover:shadow-[0_6px_28px_rgba(217,119,87,0.08)]',
        'hover:-translate-y-0.5'
      )}>
        <div className="flex flex-col lg:flex-row lg:items-stretch p-5 gap-5">

          {/* ── Train info ── */}
          <div className="flex-1 space-y-4 min-w-0">

            {/* Header row */}
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <span className={cn(
                  'inline-flex items-center px-2 py-0.5 rounded-md mb-1.5',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  'border border-black/[0.07] dark:border-white/[0.06]',
                  'text-[10px] font-semibold text-[#7c7269] dark:text-[#8a8278] tracking-wider'
                )}>
                  {item.number || item.train_number}
                </span>
                <h3 className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-tight flex items-center gap-2">
                  <div className="w-5 h-5 rounded-lg bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0">
                    <Train className="w-2.5 h-2.5 text-[#d97757]" />
                  </div>
                  {item.name || item.train_name || 'Indian Railways'}
                </h3>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Departure</p>
                <p className="text-[18px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-tight mt-0.5 tracking-tight">
                  {item.departure_time || item.departure || '--:--'}
                </p>
              </div>
            </div>

            {/* Route arc */}
            <div className="flex items-center gap-3 py-3 border-y border-black/[0.04] dark:border-white/[0.04]">
              <div className="min-w-0 w-2/5">
                <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest truncate">{item.from}</p>
                <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate leading-snug mt-0.5">{item.source}</p>
              </div>

              <div className="flex-1 flex items-center gap-2">
                <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
                <div className="w-6 h-6 rounded-lg bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0">
                  <ArrowRight className="w-3 h-3 text-[#d97757]" />
                </div>
                <div className="flex-1 h-px bg-black/[0.08] dark:bg-white/[0.08]" />
              </div>

              <div className="min-w-0 w-2/5 text-right">
                <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest truncate">{item.to}</p>
                <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate leading-snug mt-0.5">{item.destination}</p>
              </div>
            </div>

            {/* Duration + arrival */}
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-[12px] font-medium text-[#7c7269] dark:text-[#8a8278]">
                <Clock className="w-3 h-3 shrink-0" />
                {item.travel_time || item.duration || 'Daily service'}
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[15px] font-bold text-emerald-600 dark:text-emerald-400 leading-none">
                  {item.arrival_time || item.arrival || '--:--'}
                </span>
                <span className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Arrival</span>
              </div>
            </div>
          </div>

          {/* ── Pricing column ── */}
          <div className={cn(
            'flex flex-row lg:flex-col items-center lg:items-end justify-between lg:justify-start',
            'gap-4 lg:gap-4 pt-4 lg:pt-0',
            'border-t lg:border-t-0 lg:border-l border-black/[0.05] dark:border-white/[0.04]',
            'lg:pl-5 shrink-0 lg:w-44'
          )}>

            {/* Price */}
            <div className="text-right">
              <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest mb-1">Est. fare</p>
              <div className="flex items-start gap-0.5 justify-end">
                {(() => {
                  const p    = String(item.price || item.fare_estimate?.display || '');
                  const num  = p.replace(/[^\d]/g, '');
                  if (num) return (
                    <>
                      <span className="text-[12px] font-semibold text-[#d97757] mt-1 leading-none">₹</span>
                      <span className="text-[24px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-none">
                        {num.replace(/(\d)(?=(\d{3})+(?!\d))/g, '$1,')}
                      </span>
                    </>
                  );
                  return (
                    <span className="text-[16px] font-semibold text-[#7c7269] dark:text-[#8a8278]">
                      {p && p !== '0' ? p : 'Check fare'}
                    </span>
                  );
                })()}
              </div>
            </div>

            {/* Buttons */}
            <div className="flex lg:flex-col gap-2 w-full lg:w-full shrink-0">
              {item.booking_url && (
                <button
                  onClick={() => window.open(item.booking_url, '_blank')}
                  className={cn(
                    'flex-1 lg:flex-none flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl',
                    'text-[12px] font-semibold transition-all duration-150',
                    'bg-[#faf8f0] dark:bg-[#141312]',
                    'border border-black/[0.07] dark:border-white/[0.06]',
                    'text-[#1a1816] dark:text-[#f0ede6]',
                    'hover:bg-[#d97757] hover:text-white hover:border-[#d97757]',
                    'hover:shadow-[0_2px_12px_rgba(217,119,87,0.28)]'
                  )}
                >
                  Book <ExternalLink className="w-3 h-3" />
                </button>
              )}
              <button
                onClick={() => onBook(item)}
                className={cn(
                  'flex-1 lg:flex-none flex items-center justify-center gap-1.5 h-9 px-3 rounded-xl',
                  'text-[12px] font-semibold text-white transition-all duration-150',
                  'bg-[#d97757]',
                  'shadow-[0_2px_10px_rgba(217,119,87,0.28)]',
                  'hover:shadow-[0_4px_18px_rgba(217,119,87,0.38)] hover:-translate-y-px active:translate-y-0'
                )}
              >
                <Plus className="w-3 h-3" /> Add to trip
              </button>

              {/* Verify note */}
              <div className="flex items-center justify-end gap-1 text-[9px] font-medium text-amber-600/70 dark:text-amber-400/60">
                <ShieldAlert className="w-2.5 h-2.5" /> Verify before booking
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="group rounded-2xl border border-black/[0.1] dark:border-white/[0.08] bg-white dark:bg-[#1c1b18] overflow-hidden hover:border-[#d97757]/30 transition-all">
      <div className="flex flex-col lg:flex-row items-start justify-between p-5 gap-5">

        {/* Icon + details */}
        <div className="flex items-start gap-4 w-full min-w-0">
          <div className={cn(
            'w-10 h-10 rounded-xl flex items-center justify-center border shrink-0',
            item.is_live
              ? 'bg-[#d97757]/10 border-[#d97757]/20 text-[#d97757]'
              : 'bg-[#faf8f0] dark:bg-[#141312] border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278]'
          )}>
            {item.is_live ? <Radio className="w-4 h-4 animate-pulse" /> : <Icon className="w-4 h-4" />}
          </div>

          <div className="flex-1 space-y-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">
                {item.airline || item.operator || item.name || item.provider || 'Unknown'}
              </h3>
              {index === 0 && !item.is_live && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-[#d97757]/10 text-[#d97757] text-[10px] font-semibold">
                  Best value
                </span>
              )}
              {item.is_live && (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[10px] font-medium">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />Live
                </span>
              )}
              {item.rating != null && (
                <span className="flex items-center gap-1 text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                  <Star className="w-3 h-3 fill-amber-400 text-amber-400" /> {item.rating}
                </span>
              )}
            </div>

            {(item.time || item.duration || item.departure) && (
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px] text-[#7c7269] dark:text-[#8a8278]">
                {item.time     && <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{item.time}</span>}
                {item.duration && <span className="flex items-center gap-1"><ArrowRight className="w-3 h-3" />{item.duration}</span>}
                {item.departure && <span className="flex items-center gap-1"><ArrowRight className="w-3 h-3" />Departs {item.departure}</span>}
              </div>
            )}
            {item.location && (
              <span className="flex items-center gap-1 text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                <MapPin className="w-3 h-3" />{item.location}
              </span>
            )}
            {item.full_detail && (
              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed max-w-xl">{item.full_detail}</p>
            )}
            {Array.isArray(item.amenities) && item.amenities.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {item.amenities.map((a, idx) => (
                  <span key={idx} className="px-2 py-0.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05] text-[10px] font-medium text-[#7c7269] dark:text-[#8a8278]">{a}</span>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Price + actions */}
        <div className="flex lg:flex-col items-center lg:items-end justify-between w-full lg:w-auto gap-3 pt-3 lg:pt-0 border-t lg:border-none border-black/[0.05] dark:border-white/[0.04] shrink-0">
          <div className="text-right">
            <p className="text-xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
              {item.is_live ? '📡' : priceLabel}
            </p>
            <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] mt-0.5">
              {item.type === 'hotel' ? 'per night' : item.is_live ? 'live position' : 'est. fare'}
            </p>
          </div>
          <div className="flex flex-col gap-2 items-end">
             <div className="flex gap-2">
              {item.booking_url && (
                <button
                  onClick={() => window.open(item.booking_url, '_blank')}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150"
                >
                  {item.is_live ? 'Track' : 'Book'} <ExternalLink className="w-3 h-3" />
                </button>
              )}
              {!item.is_live && (
                <button
                  onClick={() => onBook(item)}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-semibold bg-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.25)] hover:shadow-[0_4px_14px_rgba(217,119,87,0.35)] hover:-translate-y-px transition-all duration-150"
                >
                  + Add to trip
                </button>
              )}
            </div>
            {!item.is_live && (
              <div className="flex items-center gap-1 text-[9px] text-amber-600 dark:text-amber-400 font-bold opacity-80 decoration-dotted underline">
                <ShieldAlert className="w-2.5 h-2.5" /> Verify price on website
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Empty / error state ───────────────────────────────────────────────────────
const EmptyState = ({ tab, error }) => (
  <div className={cn(
    'flex flex-col items-center justify-center py-16 text-center rounded-2xl border border-dashed',
    error
      ? 'border-red-200/70 dark:border-red-500/20 bg-red-50/40 dark:bg-red-500/[0.04]'
      : 'border-black/[0.07] dark:border-white/[0.06]'
  )}>
    <div className={cn(
      'w-10 h-10 rounded-xl flex items-center justify-center mb-3',
      error
        ? 'bg-red-50 dark:bg-red-500/10 border border-red-200/70 dark:border-red-500/20'
        : 'bg-[#d97757]/10 border border-[#d97757]/20'
    )}>
      {error
        ? <AlertCircle className="w-4.5 h-4.5 text-red-400" />
        : <Search className="w-4.5 h-4.5 text-[#d97757]" />
      }
    </div>

    <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1">
      {error ? 'Search failed' : 'Ready to search'}
    </p>
    <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] max-w-xs leading-relaxed">
      {error || `Enter your details above and search for ${tab}.`}
    </p>
  </div>
);

// ─── Saved booking card ────────────────────────────────────────────────────────
const BookingCard = ({ b, onDelete, onUpdate }) => {
  const Icon = typeIcon[b.type] || CreditCard;
  const [editing,  setEditing]  = useState(false);
  const [newPrice, setNewPrice] = useState(b.price || '');

  const handleUpdate = async () => {
    try {
      await onUpdate(b.booking_id, { price: newPrice });
      setEditing(false);
    } catch {}
  };

  return (
    <div className={cn(
      'group rounded-2xl border overflow-hidden transition-all duration-150',
      'bg-white dark:bg-[#1c1b18]',
      'border-black/[0.07] dark:border-white/[0.06]',
      'hover:border-[#d97757]/25 hover:shadow-[0_4px_20px_rgba(217,119,87,0.06)]'
    )}>

      {/* ── Header ── */}
      <div className="flex items-start justify-between gap-3 px-4 py-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className={cn(
            'w-8 h-8 rounded-xl flex items-center justify-center shrink-0',
            'bg-[#faf8f0] dark:bg-[#141312]',
            'border border-black/[0.07] dark:border-white/[0.06]'
          )}>
            <Icon className="w-3.5 h-3.5 text-[#d97757]" />
          </div>
          <div className="min-w-0">
            <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate leading-tight">
              {b.provider}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278] capitalize">
                {b.type}
              </span>
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-emerald-500/10 text-emerald-600 text-[9px] font-semibold uppercase tracking-wide">
                <span className="w-1 h-1 rounded-full bg-emerald-500 inline-block" />
                Confirmed
              </span>
            </div>
          </div>
        </div>

        {/* Delete — reveal on hover */}
        <button
          onClick={onDelete}
          className={cn(
            ' transition-all duration-150',
            'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
            'text-[#7c7269] dark:text-[#8a8278]',
            'hover:bg-red-500/10 hover:text-red-500'
          )}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* ── Body ── */}
      <div className="px-4 pt-3 pb-4 border-t border-black/[0.04] dark:border-white/[0.04] space-y-3">

        {/* Price row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-col gap-0.5">
            <p className="text-[9px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
              Booking price
            </p>
            {editing ? (
              <div className="flex items-center gap-1 mt-0.5">
                <span className="text-[14px] font-bold text-[#d97757]">₹</span>
                <input
                  type="text"
                  autoFocus
                  value={newPrice}
                  onChange={e => setNewPrice(e.target.value)}
                  className={cn(
                    'w-24 h-8 px-2.5 rounded-lg text-[13px] font-semibold',
                    'bg-[#faf8f0] dark:bg-[#141312]',
                    'border border-[#d97757]/40',
                    'text-[#1a1816] dark:text-[#f0ede6]',
                    'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
                    'transition-all duration-150'
                  )}
                />
              </div>
            ) : (
              <span className="text-[17px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-none mt-0.5">
                ₹{b.price}
              </span>
            )}
          </div>

          {/* Edit / confirm */}
          {editing ? (
            <div className="flex gap-1.5 shrink-0">
              <button
                onClick={handleUpdate}
                className="w-7 h-7 rounded-lg bg-emerald-500 text-white flex items-center justify-center shadow-sm shadow-emerald-500/20 hover:bg-emerald-600 active:scale-95 transition-all"
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => { setEditing(false); setNewPrice(b.price); }}
                className={cn(
                  'w-7 h-7 rounded-lg flex items-center justify-center transition-all',
                  'bg-[#faf8f0] dark:bg-[#141312]',
                  'border border-black/[0.07] dark:border-white/[0.06]',
                  'text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                )}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setEditing(true)}
              className={cn(
                'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 transition-all duration-150',
                'bg-[#faf8f0] dark:bg-[#141312]',
                'border border-black/[0.06] dark:border-white/[0.05]',
                'text-[#7c7269] dark:text-[#8a8278]',
                'hover:text-[#d97757] hover:border-[#d97757]/30'
              )}
            >
              <Pencil className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* Web search CTA */}
        <button
          onClick={() => window.open(`https://www.google.com/search?q=${encodeURIComponent(b.provider + ' booking')}`, '_blank')}
          className={cn(
            'w-full flex items-center justify-center gap-1.5 h-8 rounded-xl text-[11px] font-semibold',
            'border border-dashed border-black/[0.07] dark:border-white/[0.06]',
            'text-[#7c7269] dark:text-[#8a8278]',
            'hover:border-[#d97757]/35 hover:text-[#d97757] hover:bg-[#d97757]/[0.03]',
            'transition-all duration-150'
          )}
        >
          Check latest price
          <ExternalLink className="w-3 h-3" />
        </button>
      </div>
    </div>
  );
};

// ─── Main component ────────────────────────────────────────────────────────────
const BookingSearch = () => {
  const { id: tripId } = useParams();
  
  // ─── State ──────────────────────────────────────────────────────────────────
  const [activeTab, setActiveTab]         = useState('flights');
  const [searchResults, setSearchResults] = useState([]);
  const [bookings, setBookings]           = useState([]);
  const [trip, setTrip]                   = useState(null);
  const [loading, setLoading]             = useState(false);
  const [scrapeStatus, setScrapeStatus]   = useState(null);
  const [searchError, setSearchError]     = useState(null);
  const [routeInfo, setRouteInfo]         = useState(null);
  const [visibleCount, setVisibleCount]   = useState(5);
  const [form, setForm] = useState({
    source: '', destination: '', 
    flight_from: '', flight_to: '',
    train_from: '', train_to: '',
    bus_from: '', bus_to: '',
    hotel_city: '',
    departure_date: format(new Date(), 'yyyy-MM-dd'),
    check_in: format(new Date(), 'yyyy-MM-dd'), 
    check_out: format(addDays(new Date(), 1), 'yyyy-MM-dd'), 
    guests: 1,
  });
  const [refreshingHotels, setRefreshingHotels] = useState(new Set());
  const [nearestAirports, setNearestAirports] = useState([]);

  // ─── Handlers ───────────────────────────────────────────────────────────────
  
  /**
   * Refreshes hotel details using live scraping from AI Service
   */
  const handleRefreshHotel = async (hotel, index) => {
    if (refreshingHotels.has(index)) return;
    setRefreshingHotels(prev => new Set(prev).add(index));
    try {
      const { data } = await api.post('/ai/hotel/details', {
        hotel_name: hotel.name,
        city: form.hotel_city || form.destination,
        check_in: form.check_in,
        check_out: form.check_out,
        guests: form.guests
      });

      if (data && !data.error) {
        setSearchResults(prev => {
          const next = [...prev];
          next[index] = { ...next[index], ...data, is_refreshed: true };
          return next;
        });
        toast.success(`Updated ${hotel.name}`);
      } else {
        toast.error(data?.error || "Failed to update hotel.");
      }
    } catch (err) {
      toast.error("AI Service connection error.");
    } finally {
      setRefreshingHotels(prev => {
        const next = new Set(prev);
        next.delete(index);
        return next;
      });
    }
  };

  useEffect(() => { 
    const init = async () => {
      await fetchTrip(); 
      await fetchBookings();
    };
    init();
  }, [tripId]);

  const fetchTrip = async () => {
    try {
      const { data } = await api.get(`/trip/${tripId}`);
      if (data.trip) {
        setTrip(data.trip);
        const todayStr = format(new Date(), 'yyyy-MM-dd');
        const start = data.trip.start_date ? data.trip.start_date.split('T')[0] : todayStr;
        const effectiveStart = parseISO(start) < startOfDay(new Date()) ? todayStr : start;

        const src = data.trip.source_city || '';
        const dst = data.trip.destination || '';

        setForm(p => ({
          ...p,
          source:         src,
          destination:    dst,
          flight_from:    src,
          flight_to:      dst,
          train_from:     src,
          train_to:       dst,
          bus_from:       src,
          bus_to:         dst,
          hotel_city:     dst,
          departure_date: effectiveStart,
          check_in:       effectiveStart,
          check_out:      data.trip.end_date ? data.trip.end_date.split('T')[0] : format(addDays(parseISO(effectiveStart), 1), 'yyyy-MM-dd'),
        }));

        // --- Auto-Resolve Codes (Background) ---
        // Flights
        if (src) api.post('/ai/flight/find-airport', { query: src }).then(res => {
          if (res.data?.[0]?.code) setForm(p => ({ ...p, flight_from: res.data[0].code }));
        }).catch(() => {});
        if (dst) api.post('/ai/flight/find-airport', { query: dst }).then(res => {
          if (res.data?.[0]?.code) setForm(p => ({ ...p, flight_to: res.data[0].code }));
        }).catch(() => {});

        // Trains
        if (src) api.get(`/ai/train/stations?query=${src}`).then(res => {
          if (res.data?.stations?.[0]?.code) setForm(p => ({ ...p, train_from: res.data.stations[0].code }));
        }).catch(() => {});
        if (dst) api.get(`/ai/train/stations?query=${dst}`).then(res => {
          if (res.data?.stations?.[0]?.code) setForm(p => ({ ...p, train_to: res.data.stations[0].code }));
        }).catch(() => {});

        // Geolocation fallback for source if still empty
        if (!src && 'geolocation' in navigator) {
          navigator.geolocation.getCurrentPosition(async (pos) => {
            try {
              const res = await api.post('/ai/flight/nearest', { lat: pos.coords.latitude, lon: pos.coords.longitude, n: 1 });
              if (res.data?.[0]?.code) {
                setForm(p => ({ ...p, flight_from: res.data[0].code, source: res.data[0].city || res.data[0].code }));
              }
            } catch {}
          });
        }
      }
    } catch {}
  };

  const fetchBookings = async () => {
    try {
      const { data } = await api.get(`/booking/${tripId}`);
      setBookings(data.bookings || []);
    } catch {}
  };

  const handleSearch = async (type) => {
    setLoading(true); setSearchResults([]); setScrapeStatus(null);
    setSearchError(null); setRouteInfo(null); setVisibleCount(5);
    try {
      if (type === 'flights') {
        const { data } = await api.post('/booking/search-flights', { source: form.flight_from, destination: form.flight_to, departure_date: form.departure_date });
        setSearchResults(data.flights || []);
        setScrapeStatus({ scraped: data.scrape_scraped, message: data.scrape_message, url: data.scrape_url });
        setRouteInfo(data.route || null);
        if (!(data.flights || []).length) setSearchError('No flights found. Try different dates.');
      } else if (type === 'hotels') {
        const { data } = await api.post('/booking/search-hotels', { destination: form.hotel_city, check_in: form.check_in, check_out: form.check_out, guests: form.guests });
        setSearchResults(data.hotels || []);
        if (!(data.hotels || []).length) setSearchError('No hotels found for these dates.');
      } else if (type === 'trains') {
        const { data } = await api.post('/booking/search-trains', { source: form.train_from, destination: form.train_to, date: form.departure_date });
        setSearchResults(data.trains || []);
        if (!(data.trains || []).length) setSearchError('No trains found for this route.');
      } else if (type === 'buses') {
        const { data } = await api.post('/booking/search-buses', { source: form.bus_from, destination: form.bus_to, date: form.departure_date });
        setSearchResults(data.buses || []);
        if (!(data.buses || []).length) setSearchError('No buses found for this route.');
      }
    } catch (err) {
      setSearchError(err?.response?.data?.error || 'Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const saveBooking = async (item) => {
    const promise = api.post('/booking/add', {
      trip_id: tripId, type: item.type || activeTab.replace(/s$/, ''),
      provider: item.train_name || item.name || item.airline || item.operator || item.provider || 'Unknown',
      price: String(item.price || item.total_price || item.fare_estimate?.min_fare || 0).replace(/[^\d.]/g, '') || 0,
      details: item, booking_date: form.departure_date || form.check_in, status: 'confirmed',
    });

    toast.promise(promise, {
      loading: 'Adding to your trip...',
      success: () => {
        fetchBookings();
        return `${item.airline || item.name || 'Booking'} added to your trip!`;
      },
      error: 'Failed to add booking to trip.',
    });
  };

  const deleteBooking = async (id) => {
    try { await api.delete(`/booking/${id}`); fetchBookings(); } catch {}
  };

  const updateBooking = async (id, data) => {
    try {
      await api.put(`/booking/${id}`, data);
      fetchBookings();
      toast.success("Booking updated!");
    } catch {
      toast.error("Failed to update booking.");
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* Header */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
              <Globe className="w-4 h-4 text-[#d97757]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">Travel Bookings</h1>
          </div>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
            Search flights, hotels, trains and buses for{' '}
            <span className="text-[#d97757] font-medium">{trip?.destination || 'your trip'}</span>.
          </p>
        </div>
        <Link
          to={`/itinerary/${tripId}`}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150 w-fit"
        >
          ← Back to itinerary
        </Link>
      </div>

      {/* Tab switcher */}
      <div className="flex items-center gap-2 p-1 rounded-xl border border-black/[0.07] dark:border-white/[0.06] bg-[#faf8f0] dark:bg-[#141312] w-fit">
        {TABS.map(t => (
          <button
            key={t.id}
            onClick={() => { setActiveTab(t.id); setSearchResults([]); setScrapeStatus(null); setSearchError(null); }}
            className={cn(
              'flex items-center gap-2 px-4 py-2 rounded-lg text-[12px] font-medium transition-all duration-150',
              activeTab === t.id
                ? 'bg-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.30)]'
                : 'text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
            )}
          >
            <t.icon className="w-3.5 h-3.5" />
            {t.label}
          </button>
        ))}
      </div>

      {/* Search form card */}
      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
        <div className="p-5 space-y-5">
          {activeTab === 'flights' && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                <LocationInput label="From" placeholder="MAA, Chennai…" value={form.flight_from} onChange={v => setForm(p => ({ ...p, flight_from: v }))} isAirport icon={Plane} />
                <LocationInput label="To" placeholder="DEL, Delhi…" value={form.flight_to} onChange={v => setForm(p => ({ ...p, flight_to: v }))} isAirport icon={Plane} />
                <DateField label="Departure" field="departure_date" form={form} setForm={setForm} />
                <div className="flex items-end">
                  <button onClick={() => handleSearch('flights')} disabled={loading} className={ctaBtn}>
                    {loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Searching…</> : <><Search className="w-4 h-4" /> Search flights</>}
                  </button>
                </div>
              </div>
              
              {nearestAirports.length > 1 && !form.flight_from && (
                 <div className="flex flex-wrap items-center gap-2 p-3 rounded-xl bg-emerald-500/5 dark:bg-emerald-500/10 border border-emerald-500/10 animate-in fade-in slide-in-from-top-1">
                   <span className="text-[11px] font-black text-emerald-600 dark:text-emerald-400 uppercase tracking-widest mr-2">Nearest Airports:</span>
                   {nearestAirports.map(air => (
                     <button 
                       key={air.code} 
                       onClick={() => setForm(p => ({ ...p, flight_from: air.code }))}
                       className="px-2.5 py-1 rounded-lg bg-white dark:bg-[#1c1b18] border border-emerald-500/20 text-[11px] font-bold text-[#1a1816] dark:text-[#f0ede6] hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-all shadow-sm"
                     >
                       {air.code} · {air.name}
                     </button>
                   ))}
                 </div>
              )}
            </div>
          )}
          {activeTab === 'hotels' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <LocationInput label="City" placeholder="Destination city" value={form.hotel_city} onChange={v => setForm(p => ({ ...p, hotel_city: v }))} icon={Hotel} />
              <DateField label="Check-in" field="check_in" form={form} setForm={setForm} />
              <DateField label="Check-out" field="check_out" form={form} setForm={setForm} />
              <div className="flex items-end"><button onClick={() => handleSearch('hotels')} disabled={loading} className={ctaBtn}>{loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Searching…</> : <><Search className="w-4 h-4" /> Search hotels</>}</button></div>
            </div>
          )}
          {activeTab === 'trains' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <LocationInput label="From station" placeholder="Origin city/station" value={form.train_from} onChange={v => setForm(p => ({ ...p, train_from: v }))} icon={Train} isTrain />
              <LocationInput label="To station" placeholder="Destination city/station" value={form.train_to} onChange={v => setForm(p => ({ ...p, train_to: v }))} icon={Train} isTrain />
              <DateField label="Date" field="departure_date" form={form} setForm={setForm} />
              <div className="flex items-end"><button onClick={() => handleSearch('trains')} disabled={loading} className={ctaBtn}>{loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Searching…</> : <><Search className="w-4 h-4" /> Search trains</>}</button></div>
            </div>
          )}
          {activeTab === 'buses' && (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <LocationInput label="From" placeholder="Origin city" value={form.bus_from} onChange={v => setForm(p => ({ ...p, bus_from: v }))} icon={Bus} />
              <LocationInput label="To" placeholder="Destination city" value={form.bus_to} onChange={v => setForm(p => ({ ...p, bus_to: v }))} icon={Bus} />
              <DateField label="Date" field="departure_date" form={form} setForm={setForm} />
              <div className="flex items-end"><button onClick={() => handleSearch('buses')} disabled={loading} className={ctaBtn}>{loading ? <><Loader2 className="w-4 h-4 animate-spin" /> Searching…</> : <><Search className="w-4 h-4" /> Search buses</>}</button></div>
            </div>
          )}

        </div>
      </div>

      {activeTab === 'flights' && (
        <FlightPathHeader 
          source={form.flight_from} 
          destination={form.flight_to} 
          loading={loading} 
        />
      )}

      {/* Route info strip */}
      {routeInfo && !routeInfo.error && (
        <div className="flex flex-wrap gap-x-6 gap-y-2 px-5 py-3.5 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05] text-[12px] text-[#7c7269] dark:text-[#8a8278]">
          <span className="flex items-center gap-1.5"><MapPin className="w-3.5 h-3.5" />{routeInfo.distance_km?.toLocaleString()} km</span>
          <span className="flex items-center gap-1.5"><Clock className="w-3.5 h-3.5" />{routeInfo.est_flight_time}</span>
          <span className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5" />{routeInfo.origin_tz} → {routeInfo.destination_tz}</span>
        </div>
      )}

      <ScrapeStatus status={scrapeStatus} />

      {/* Results */}
      {loading ? (
        <div className="flex flex-col items-center justify-center py-20 gap-4">
          <div className="relative w-12 h-12">
            <div className="absolute inset-0 rounded-full border-[3px] border-black/[0.05] dark:border-white/[0.05]" />
            <div className="absolute inset-0 rounded-full border-[3px] border-t-[#d97757] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
          </div>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] animate-pulse">Searching for the best options…</p>
        </div>
      ) : searchResults.length > 0 ? (
        <div className="space-y-3">
          {searchResults.slice(0, visibleCount).map((item, i) => (
            <ResultCard 
              key={i} 
              item={item} 
              index={i} 
              activeTab={activeTab} 
              onBook={saveBooking}
              onRefresh={handleRefreshHotel}
              isRefreshing={refreshingHotels.has(i)}
            />
          ))}
          {visibleCount < searchResults.length && (
            <div className="flex justify-center pt-2">
              <button
                onClick={() => setVisibleCount(p => p + 5)}
                className="px-6 py-2 rounded-xl text-[12px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150"
              >
                Load more
              </button>
            </div>
          )}
        </div>
      ) : (
        <EmptyState tab={activeTab} error={searchError} />
      )}

      {/* ── Saved bookings ── */}
      <div className="space-y-4 pt-4 border-t border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-6 h-6 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#d97757]" />
            </div>
            <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">Saved bookings</span>
          </div>
          <span className="px-2.5 py-0.5 rounded-full bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278]">
            {bookings.length} saved
          </span>
        </div>

        {bookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 rounded-2xl border border-dashed border-black/[0.07] dark:border-white/[0.06]">
            <CreditCard className="w-8 h-8 text-[#7c7269]/30 dark:text-[#8a8278]/30 mb-3" />
            <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">No bookings saved yet. Add from search results.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {bookings.map(b => (
              <BookingCard key={b.booking_id} b={b} onDelete={() => deleteBooking(b.booking_id)} onUpdate={updateBooking} />
            ))}
          </div>
        )}
      </div>

      {/* Insight footer banner */}
      <div className="rounded-2xl bg-[#1a1816] dark:bg-[#f0ede6] p-6 flex items-center gap-5 overflow-hidden relative">
        <div className="w-10 h-10 rounded-xl bg-white/10 dark:bg-black/10 flex items-center justify-center shrink-0">
          <Sparkles className="w-5 h-5 text-white dark:text-[#1a1816]" />
        </div>
        <div>
          <p className="text-[13px] font-semibold text-white dark:text-[#1a1816] mb-0.5">Travel tip</p>
          <p className="text-[12px] text-white/60 dark:text-[#1a1816]/60 leading-relaxed">
            Midweek departures (Tue–Wed) are typically 15–20% cheaper for flights to{' '}
            <span className="text-white dark:text-[#1a1816] font-medium">{trip?.destination || 'your destination'}</span>.
          </p>
        </div>
      </div>

    </div>
  );
};

export default BookingSearch;