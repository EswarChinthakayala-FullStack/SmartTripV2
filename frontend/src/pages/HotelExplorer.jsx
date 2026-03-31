import React, { useState } from 'react';
import {
  Building2, Search, MapPin, Star, Hotel,
  Loader2, Sparkles, BedDouble, Filter,
  ArrowRight, Database, Calendar, ExternalLink,
  Info, ChevronDown, RefreshCw
} from 'lucide-react';
import { Calendar as CalendarUI } from "@/components/ui/calendar";
import { format, parseISO, startOfDay, differenceInDays, addDays } from "date-fns";
import api from '../api';
import { cn } from "@/lib/utils";

/* ── Shared token classes (mirrors AiPlanner) ── */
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

/* ── Star renderer ── */
const Stars = ({ rating }) => {
  const n = Math.round(parseFloat(rating) || 4);
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star
          key={i}
          className={cn(
            'w-3 h-3',
            i < n ? 'fill-[#d97757] text-[#d97757]' : 'fill-black/[0.06] dark:fill-white/[0.06] text-transparent'
          )}
        />
      ))}
    </div>
  );
};

/* ── Location Autocomplete ── */
const LocationAutocomplete = ({ value, onChange, placeholder, label }) => {
  const [suggestions, setSuggestions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [show, setShow] = useState(false);
  const timer = React.useRef(null);

  const fetchSuggestions = async (q) => {
    if (!q || q.length < 2) { setSuggestions([]); return; }
    setLoading(true);
    try {
      const { data } = await api.get(`/ai/location/search?query=${encodeURIComponent(q)}`);
      setSuggestions(Array.isArray(data) ? data : []);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (v) => {
    onChange(v);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => fetchSuggestions(v), 300);
    setShow(true);
  };

  return (
    <div className="relative group/autocomplete">
      <label className={labelCls}>{label}</label>
      <div className="relative">
        <MapPin className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] group-focus-within/autocomplete:text-[#d97757] transition-colors" />
        <input
          placeholder={placeholder}
          className={cn(inputCls, 'pl-10')}
          value={value}
          onChange={(e) => handleInputChange(e.target.value)}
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
        <div className="absolute top-full left-0 right-0 mt-2 z-[1001] rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white/95 dark:bg-[#1c1b18]/95 backdrop-blur-xl shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-300">
          <div className="max-h-64 overflow-y-auto">
            {suggestions.map((s, i) => (
              <button
                key={i}
                type="button"
                onMouseDown={(e) => {
                  e.preventDefault();
                  onChange(s.display || s.name);
                  setShow(false);
                }}
                className="w-full px-4 py-3 text-left hover:bg-[#d97757]/5 dark:hover:bg-[#d97757]/10 border-b last:border-0 border-black/[0.03] dark:border-white/[0.03] transition-all flex items-center gap-3 group/item"
              >
                <div className="w-8 h-8 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] flex items-center justify-center shrink-0 group-hover/item:border-[#d97757]/30 transition-colors">
                  <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6] group-hover/item:text-[#d97757] transition-colors truncate">
                    {s.display?.split(',')[0] || s.name}
                  </p>
                  <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate opacity-70">
                    {s.display?.split(',').slice(1).join(',').trim() || s.country}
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

/* ════════════════════════════════════════════
   HOTEL EXPLORER
════════════════════════════════════════════ */
const HotelExplorer = () => {
  const [form, setForm] = useState({ 
    destination: '', 
    check_in: format(new Date(), 'yyyy-MM-dd'), 
    check_out: format(addDays(new Date(), 1), 'yyyy-MM-dd'),
    guests: 2
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [visibleCount, setVisibleCount] = useState(6);
  const [showInCal, setShowInCal] = useState(false);
  const [showOutCal, setShowOutCal] = useState(false);
  const [history, setHistory] = useState([]);
  const [refreshing, setRefreshing] = useState(new Set());

  const fetchHistory = async () => {
    try {
      const { data } = await api.get('/ai/hotel/history');
      setHistory(data);
    } catch (err) {
      console.error('Failed to fetch hotel history:', err);
    }
  };

  React.useEffect(() => {
    fetchHistory();
  }, []);

  const set = (key, val) => setForm(p => ({ ...p, [key]: val }));

  const handleSearch = async () => {
    if (!form.destination) return;
    setLoading(true);
    setResult(null);
    setVisibleCount(6);
    try {
      const { data } = await api.post('/ai/hotel/search', form);
      setResult(data);
      fetchHistory();
    } catch {
      setResult({ error: 'Something went wrong. Please try again.' });
    } finally {
      setLoading(false);
    }
  };

  const handleRecentSearch = (h) => {
    setForm({
      destination: h.destination,
      check_in: format(parseISO(h.check_in), 'yyyy-MM-dd'),
      check_out: format(parseISO(h.check_out), 'yyyy-MM-dd'),
      guests: h.guests || 2
    });
    setResult(null);
  };

  const handleRefreshHotel = async (idx, h) => {
    if (refreshing.has(idx)) return;
    
    setRefreshing(prev => new Set(prev).add(idx));
    try {
      // Use /ai/hotel/details to get specific info for this hotel
      const { data } = await api.post('/ai/hotel/details', {
        hotel_name: h.name,
        city: form.destination.split(',')[0], // Extract city name
        check_in: form.check_in,
        check_out: form.check_out,
        guests: form.guests
      });

      if (data && !data.error) {
        setResult(prev => {
          const newHotels = [...prev.hotels];
          newHotels[idx] = { ...newHotels[idx], ...data, refreshed: true };
          return { ...prev, hotels: newHotels };
        });
      }
    } catch (err) {
      console.error('Failed to refresh hotel details:', err);
    } finally {
      setRefreshing(prev => {
        const next = new Set(prev);
        next.delete(idx);
        return next;
      });
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
            <Building2 className="w-4 h-4 text-[#d97757]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Hotel Explorer
          </h1>
        </div>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
          Find and compare the best stays at your destination with AI-powered insights.
        </p>
      </div>

      {/* ── Search card ── */}
      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
        <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[#d97757]" />
          <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
            Search Parameters
          </span>
        </div>

        <div className="p-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-5">

            {/* Destination */}
            <LocationAutocomplete
              label="Destination"
              placeholder="e.g. Chennai, India"
              value={form.destination}
              onChange={v => set('destination', v)}
            />

            {/* Check-in */}
            <div>
              <label className={labelCls}>Check-in</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => { setShowInCal(!showInCal); setShowOutCal(false); }}
                  className={cn(
                    inputCls,
                    'flex items-center justify-start text-left font-normal',
                    !form.check_in && 'text-[#7c7269]/60 dark:text-[#8a8278]/60'
                  )}
                >
                  <Calendar className="mr-2 h-4 w-4 opacity-50 shrink-0" />
                  {form.check_in ? format(parseISO(form.check_in), 'PPP') : 'Pick a date'}
                </button>
                {showInCal && (
                  <div className="absolute top-full left-0 mt-2 z-[110] p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                    <CalendarUI
                      mode="single"
                      selected={form.check_in ? parseISO(form.check_in) : null}
                      onSelect={date => {
                        if (date) {
                          const formatted = format(date, 'yyyy-MM-dd');
                          set('check_in', formatted);
                          if (form.check_out && date >= parseISO(form.check_out)) {
                            set('check_out', format(addDays(date, 1), 'yyyy-MM-dd'));
                          }
                        }
                        setShowInCal(false);
                      }}
                      disabled={(date) => date < startOfDay(new Date())}
                      initialFocus
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Check-out */}
            <div>
              <label className={labelCls}>Check-out</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => { setShowOutCal(!showOutCal); setShowInCal(false); }}
                  className={cn(
                    inputCls,
                    'flex items-center justify-start text-left font-normal',
                    !form.check_out && 'text-[#7c7269]/60 dark:text-[#8a8278]/60'
                  )}
                >
                  <Calendar className="mr-2 h-4 w-4 opacity-50 shrink-0" />
                  {form.check_out ? format(parseISO(form.check_out), 'PPP') : 'Pick a date'}
                </button>
                {showOutCal && (
                  <div className="absolute top-full right-0 mt-2 z-[110] p-1 rounded-xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-2xl animate-in fade-in zoom-in-95">
                    <CalendarUI
                      mode="single"
                      selected={form.check_out ? parseISO(form.check_out) : null}
                      onSelect={date => {
                        if (date) {
                          const formatted = format(date, 'yyyy-MM-dd');
                          set('check_out', formatted);
                          if (form.check_in) {
                            const nights = differenceInDays(date, parseISO(form.check_in));
                            if (nights > 0) {
                              toast.info(`Staying for ${nights} night${nights > 1 ? 's' : ''}.`);
                            }
                          }
                        }
                        setShowOutCal(false);
                      }}
                      disabled={(date) => date < startOfDay(new Date()) || (form.check_in && date < startOfDay(parseISO(form.check_in)))}
                      initialFocus
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          <button
            onClick={handleSearch}
            disabled={loading || !form.destination}
            className="w-full h-11 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none transition-all duration-150 flex items-center justify-center gap-2"
          >
            {loading
              ? <><Loader2 className="w-4 h-4 animate-spin" /> Searching hotels…</>
              : <><Search className="w-4 h-4" /> Search Hotels</>
            }
          </button>

          {/* Recent Searches */}
          {history && history.length > 0 && (
            <div className="mt-6 pt-5 border-t border-black/[0.05] dark:border-white/[0.05]">
              <div className="flex items-center gap-2 mb-3">
                <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
                <p className="text-[10px] font-black uppercase tracking-widest text-[#7c7269]">Recent Searches</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {history.map((h, i) => (
                  <button
                    key={i}
                    onClick={() => handleRecentSearch(h)}
                    className="px-3 py-1.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] hover:border-[#d97757]/40 transition-all flex items-center gap-2 group"
                  >
                    <div className="flex flex-col items-start">
                      <span className="text-[11px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
                        {h.destination}
                      </span>
                      <span className="text-[9px] text-[#7c7269] dark:text-[#8a8278] opacity-60">
                        {format(parseISO(h.check_in), 'MMM d')} - {format(parseISO(h.check_out), 'MMM d')}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Results ── */}
      {result && (
        <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-400">

          {result.error ? (
            <div className="flex items-center gap-2.5 p-4 rounded-xl bg-red-50 dark:bg-red-500/[0.08] border border-red-200/70 dark:border-red-500/20">
              <Info className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-[12px] text-red-600 dark:text-red-400">{result.error}</p>
            </div>
          ) : (
            <>
              {/* Results header */}
              <div className="flex items-center justify-between pb-4 border-b border-black/[0.05] dark:border-white/[0.04]">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
                  <span className="text-[12px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                    Hotels Found
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#d97757]/10 text-[#d97757] text-[11px] font-semibold">
                    {result.hotels?.length || 0}
                  </span>
                </div>
              </div>

              {/* Hotel grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
   {result.hotels?.slice(0, visibleCount).map((hotel, idx) => (
                <div
                  key={idx}
                  className={cn(
                    'group flex flex-col rounded-2xl border overflow-hidden',
                    'bg-white dark:bg-[#1c1b18]',
                    'border-black/[0.07] dark:border-white/[0.06]',
                    'hover:border-black/[0.12] dark:hover:border-white/[0.10]',
                    'hover:shadow-[0_8px_32px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_8px_32px_rgba(0,0,0,0.35)]',
                    'hover:-translate-y-0.5 transition-all duration-200'
                  )}
                >
                  {/* ── Image ── */}
                  <div className="h-44 relative bg-[#faf8f0] dark:bg-[#141312] overflow-hidden shrink-0">
                    {(hotel.image_url || hotel.image || hotel.images?.primary) ? (
                      <img
                        src={hotel.image_url || hotel.image || hotel.images?.primary}
                        alt={hotel.name}
                        className="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-500"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Hotel className="w-8 h-8 text-[#7c7269]/20" />
                      </div>
                    )}

                    {/* Refresh / Update Button */}
                    <div className="absolute top-3 right-3 flex gap-2">
                       {(!hotel.price || hotel.source === 'openstreetmap') && (
                         <button
                           onClick={(e) => { e.preventDefault(); handleRefreshHotel(idx, hotel); }}
                           className={cn(
                             "w-8 h-8 rounded-lg flex items-center justify-center transition-all",
                             "bg-white/90 dark:bg-[#1c1b18]/90 backdrop-blur-sm shadow-sm",
                             "border border-black/[0.07] dark:border-white/[0.08]",
                             refreshing.has(idx) ? "animate-spin text-[#d97757]" : "text-[#7c7269] hover:text-[#d97757] hover:scale-105"
                           )}
                           title="Refresh live pricing & details"
                         >
                           <RefreshCw className="w-3.5 h-3.5" />
                         </button>
                       )}
                    </div>

                    {/* Type badge */}
                    <div className="absolute top-3 left-3">
                      <span className={cn(
                        'px-2.5 py-1 rounded-lg text-[10px] font-semibold uppercase tracking-wide',
                        'bg-white/90 dark:bg-[#1c1b18]/90 backdrop-blur-sm',
                        'border border-black/[0.07] dark:border-white/[0.08]',
                        'text-[#d97757]'
                      )}>
                        {hotel.type || 'Hotel'}
                      </span>
                    </div>

                    {/* Price pill */}
                    {(hotel.price || hotel.price_band) && (
                      <div className="absolute bottom-3 right-3">
                        <div className={cn(
                          'px-3 py-1.5 rounded-xl',
                          'bg-[#1a1816]/75 dark:bg-black/65 backdrop-blur-md',
                          'border border-white/[0.12]'
                        )}>
                          <p className="text-[13px] font-bold text-white leading-none">
                            {hotel.price ? `₹${hotel.price}` : hotel.price_band}
                          </p>
                          {hotel.price && (
                            <p className="text-[9px] text-white/50 font-medium mt-0.5 uppercase tracking-wider">
                              per night
                            </p>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Bottom gradient */}
                    <div className="absolute bottom-0 left-0 right-0 h-12 bg-gradient-to-t from-black/20 to-transparent pointer-events-none" />
                  </div>

                  {/* ── Body ── */}
                  <div className="flex flex-col flex-1 p-4 space-y-3">

                    {/* Name + rating */}
                    <div className="space-y-1.5">
                      <h3 className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-snug line-clamp-2">
                        {hotel.name}
                      </h3>

                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-col gap-1">
                          <Stars rating={hotel.stars} />
                          {hotel.rating && (
                            <div className="flex items-center gap-1.5">
                              <span className="px-1.5 py-0.5 rounded-md bg-[#d97757] text-white text-[10px] font-bold leading-none">
                                {hotel.rating}
                              </span>
                              <span className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">
                                {hotel.rating_label || 'Rating'}
                              </span>
                            </div>
                          )}
                        </div>
                        {hotel.review_count && (
                          <span className="text-[10px] text-[#7c7269]/60 dark:text-[#8a8278]/60 shrink-0">
                            {hotel.review_count} reviews
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Divider */}
                    <div className="h-px bg-black/[0.04] dark:bg-white/[0.04]" />

                    {/* Location */}
                    <div className="flex items-start gap-1.5">
                      <MapPin className="w-3 h-3 text-[#d97757] mt-0.5 shrink-0" />
                      <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed line-clamp-2">
                        {hotel.location || hotel.address || result.location}
                      </span>
                    </div>

                    {/* Distance */}
                    {hotel.distance && (
                      <div className="flex items-center gap-1.5">
                        <div className="w-1 h-1 rounded-full bg-[#d97757] shrink-0" />
                        <span className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">
                          {hotel.distance}
                        </span>
                      </div>
                    )}

                    {/* Amenity / landmark chips */}
                    {(hotel.landmarks?.length > 0 || hotel.amenities?.length > 0) && (
                      <div className="flex flex-wrap gap-1.5">
                        {(hotel.landmarks || hotel.amenities || []).slice(0, 3).map((tag, i) => (
                          <span
                            key={i}
                            className={cn(
                              'px-2 py-0.5 rounded-lg text-[10px] font-medium',
                              'bg-[#faf8f0] dark:bg-[#141312]',
                              'border border-black/[0.06] dark:border-white/[0.05]',
                              'text-[#7c7269] dark:text-[#8a8278]'
                            )}
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Spacer pushes CTA to bottom */}
                    <div className="flex-1" />

                    {/* CTA */}
                    <a
                      href={hotel.booking_url || hotel.booking_links?.booking_com}
                      target="_blank"
                      rel="noreferrer"
                      className={cn(
                        'flex items-center justify-center gap-2 w-full h-9 rounded-xl mt-1',
                        'text-[12px] font-semibold',
                        'bg-[#faf8f0] dark:bg-[#141312]',
                        'border border-black/[0.07] dark:border-white/[0.06]',
                        'text-[#1a1816] dark:text-[#f0ede6]',
                        'hover:bg-[#d97757] hover:text-white hover:border-[#d97757]',
                        'hover:shadow-[0_2px_12px_rgba(217,119,87,0.28)]',
                        'transition-all duration-150'
                      )}
                    >
                      Check availability
                      <ArrowRight className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              ))}
              </div>

              {/* ── Load more ── */}
              {result.hotels?.length > visibleCount && (
                <div className="flex justify-center pt-4">
                  <button
                    onClick={() => setVisibleCount(p => p + 6)}
                    className={cn(
                      'flex items-center gap-2 px-5 py-2.5 rounded-xl',
                      'text-[12px] font-medium',
                      'text-[#7c7269] dark:text-[#8a8278]',
                      'border border-dashed border-black/[0.07] dark:border-white/[0.06]',
                      'hover:border-[#d97757]/40 hover:text-[#d97757]',
                      'hover:bg-[#d97757]/[0.04]',
                      'transition-all duration-150'
                    )}
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                    Show more hotels
                    <span className="ml-0.5 px-1.5 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.05] text-[10px] font-semibold">
                      {result.hotels.length - visibleCount} left
                    </span>
                  </button>
                </div>
              )}

              {/* Raw data collapsible */}
              <div className="pt-4 border-t border-black/[0.05] dark:border-white/[0.04]">
                <details className="group">
                  <summary className="flex items-center gap-2 text-[11px] font-medium text-[#7c7269]/50 dark:text-[#8a8278]/50 hover:text-[#7c7269] dark:hover:text-[#8a8278] cursor-pointer list-none transition-colors duration-150 select-none">
                    <Database className="w-3.5 h-3.5" />
                    Raw response data
                    <ChevronDown className="w-3 h-3 group-open:rotate-180 transition-transform duration-150" />
                  </summary>
                  <pre className="mt-3 p-4 rounded-xl bg-[#faf8f0] dark:bg-[#141312] text-[11px] font-mono text-[#7c7269] dark:text-[#8a8278] overflow-auto max-h-[400px] border border-black/[0.05] dark:border-white/[0.05]">
                    {JSON.stringify(result, null, 2)}
                  </pre>
                </details>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default HotelExplorer;