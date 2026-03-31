import React, { useState } from 'react';
import {
  ShoppingBag, Search, Tag, Filter, ExternalLink,
  Loader2, Sparkles, ShoppingCart, TrendingUp,
  Star, Info, Package, Database, ChevronDown,
  Percent, ArrowRight, MapPin, Gift
} from 'lucide-react';
import api from '../api';
import {
  Select, SelectContent, SelectItem,
  SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

/* ── Shared tokens (mirrors AiPlanner) ── */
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

const PLATFORMS = [
  { id: 'all',      label: 'All Platforms' },
  { id: 'amazon',   label: 'Amazon' },
  { id: 'flipkart', label: 'Flipkart' },
  { id: 'ebay',     label: 'eBay' },
];

/* ── Star renderer ── */
const Stars = ({ rating }) => {
  const n = Math.round(parseFloat(rating) || 4);
  return (
    <div className="flex items-center gap-0.5">
      {Array.from({ length: 5 }).map((_, i) => (
        <Star key={i} className={cn('w-3 h-3', i < n
          ? 'fill-[#d97757] text-[#d97757]'
          : 'fill-black/[0.06] dark:fill-white/[0.06] text-transparent'
        )} />
      ))}
      <span className="ml-1 text-[10px] text-[#7c7269] dark:text-[#8a8278]">{rating || '4.0'}</span>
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
      // Backend defines this as POST
      const { data } = await api.post('/ai/location/search', { query: q });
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
    <div className="relative group/autocomplete z-[70]">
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
                  onChange(s.display_name || s.name);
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
                    {s.display_name || "Select this city"}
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

/* ── Product Details Modal ── */
const ProductDetailsModal = ({ isOpen, onClose, url }) => {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeImg, setActiveImg] = useState(0);

  React.useEffect(() => {
    if (!isOpen || !url) return;
    const fetchDetails = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data } = await api.post('/ai/shopping/detail', { url });
        if (data.error) throw new Error(data.error);
        setDetails(data);
      } catch (err) {
        setError(err.message || 'Failed to load deep details.');
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [isOpen, url]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1000] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/60 backdrop-blur-sm animate-in fade-in duration-300" onClick={onClose} />
      <div className="relative w-full max-w-4xl bg-white dark:bg-[#1c1b18] rounded-3xl shadow-2xl border border-black/[0.08] dark:border-white/[0.07] overflow-hidden animate-in zoom-in-95 duration-300 max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-black/[0.05] dark:border-white/[0.05]">
          <div className="flex items-center gap-3">
            <Package className="w-5 h-5 text-[#d97757]" />
            <h2 className="text-[16px] font-bold text-[#1a1816] dark:text-[#f0ede6]">Deep Product Analysis</h2>
          </div>
          <button onClick={onClose} className="p-2 rounded-xl hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors">
            <ChevronDown className="w-5 h-5 rotate-180" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 md:p-8">
          {loading ? (
            <div className="h-64 flex flex-col items-center justify-center gap-4 text-[#7c7269] dark:text-[#8a8278]">
              <Loader2 className="w-8 h-8 animate-spin text-[#d97757]" />
              <p className="text-[13px] font-medium animate-pulse">Analyzing product page & extracting visuals...</p>
            </div>
          ) : error ? (
            <div className="p-8 text-center space-y-4">
              <Info className="w-12 h-12 text-red-500 mx-auto" />
              <p className="text-red-600 dark:text-red-400 font-medium">{error}</p>
              <button onClick={onClose} className="px-6 py-2 bg-[#d97757] text-white rounded-xl text-[13px] font-bold">Close</button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 lg:gap-12">
              {/* Left: Gallery */}
              <div className="space-y-4">
                <div className="aspect-square bg-[#faf8f0] dark:bg-[#141312] rounded-3xl border border-black/[0.05] dark:border-white/[0.05] overflow-hidden flex items-center justify-center p-8">
                  {details.images && details.images.length > 0 ? (
                    <img src={details.images[activeImg]} className="max-w-full max-h-full object-contain mix-blend-multiply dark:mix-blend-normal" />
                  ) : <Package className="w-12 h-12 opacity-20" />}
                </div>
                {details.images && details.images.length > 1 && (
                  <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-hide">
                    {details.images.map((img, i) => (
                      <button 
                        key={i} 
                        onClick={() => setActiveImg(i)}
                        className={cn(
                          "w-16 h-16 rounded-xl border-2 shrink-0 overflow-hidden bg-white flex items-center justify-center p-2 transition-all",
                          activeImg === i ? "border-[#d97757]" : "border-black/[0.05] dark:border-white/[0.05] grayscale opacity-60"
                        )}
                      >
                        <img src={img} className="max-w-full max-h-full object-contain" />
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Right: Info */}
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-md bg-[#d97757]/10 text-[#d97757] text-[10px] font-black uppercase tracking-widest">Real-time Data</span>
                    <span className="text-[12px] font-bold text-[#1a1816]/40 dark:text-[#f0ede6]/40">·</span>
                    <span className="text-[12px] font-bold text-[#d97757] uppercase tracking-widest">{details.price || 'N/A'}</span>
                  </div>
                  <h3 className="text-[20px] font-black text-[#1a1816] dark:text-[#f0ede6] leading-[1.25]">
                    Deep Detail Report
                  </h3>
                </div>

                {details.special_features && details.special_features.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[11px] font-black uppercase tracking-[0.15em] text-[#7c7269] dark:text-[#8a8278]">Key Highlights</h4>
                    <div className="space-y-2">
                      {details.special_features.slice(0, 5).map((f, i) => (
                        <div key={i} className="flex gap-2 text-[12px] text-[#1a1816] dark:text-[#f0ede6] leading-relaxed">
                          <div className="w-1.5 h-1.5 rounded-full bg-[#d97757] mt-1.5 shrink-0" />
                          {f}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {details.specifications && Object.keys(details.specifications).length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-[11px] font-black uppercase tracking-[0.15em] text-[#7c7269] dark:text-[#8a8278]">Technical Specs</h4>
                    <div className="grid grid-cols-1 gap-2">
                      {Object.entries(details.specifications).slice(0, 8).map(([k, v], i) => (
                        <div key={i} className="flex justify-between items-center py-2 border-b border-black/[0.03] dark:border-white/[0.03]">
                          <span className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-wide">{k}</span>
                          <span className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6] text-right ml-4">{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                
                <a 
                  href={url} target="_blank" rel="noreferrer"
                  className="w-full h-11 bg-[#d97757] text-white rounded-2xl flex items-center justify-center gap-2 font-bold text-[13px] shadow-[0_8px_24px_rgba(217,119,87,0.25)] hover:shadow-[0_12px_32px_rgba(217,119,87,0.35)] hover:-translate-y-0.5 transition-all"
                >
                  Confirm & Purchase on Store <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

const ProductCard = ({ product, onOpenDetails }) => (
  <div className="group rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden hover:shadow-[0_4px_24px_rgba(0,0,0,0.08)] dark:hover:shadow-[0_4px_24px_rgba(0,0,0,0.4)] hover:-translate-y-0.5 transition-all duration-200">
    {/* Image */}
    <div className="aspect-square relative bg-[#faf8f0] dark:bg-[#141312] flex items-center justify-center p-6 border-b border-black/[0.05] dark:border-white/[0.04] overflow-hidden">
      {product.image ? (
        <img
          src={product.image}
          alt={product.title}
          className="max-h-full max-w-full object-contain group-hover:scale-105 transition-transform duration-500"
        />
      ) : (
        <Package className="w-10 h-10 text-[#7c7269]/20 dark:text-[#8a8278]/20" />
      )}

      {/* Platform badge */}
      {product.platform && (
        <div className="absolute top-3 left-3">
          <span className="px-2 py-0.5 rounded-md bg-white/90 dark:bg-[#1c1b18]/90 backdrop-blur text-[10px] font-semibold text-[#7c7269] dark:text-[#8a8278] border border-black/[0.07] dark:border-white/[0.07]">
            {product.platform}
          </span>
        </div>
      )}

      {/* Discount badge */}
      {product.original_price && (
        <div className="absolute top-3 right-3">
          <span className="flex items-center gap-0.5 px-2 py-0.5 rounded-md bg-[#d97757]/10 border border-[#d97757]/20 text-[#d97757] text-[10px] font-semibold">
            <Percent className="w-2.5 h-2.5" />
            {Math.round((1 - product.price / product.original_price) * 100)}% off
          </span>
        </div>
      )}
    </div>

    {/* Body */}
    <div className="p-4 space-y-3">
      <h3 className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] line-clamp-2 leading-tight">
        {product.title}
      </h3>
      <Stars rating={product.rating} />
      <div className="flex items-end justify-between">
        <div>
          {product.original_price && (
            <p className="text-[11px] text-[#7c7269]/60 dark:text-[#8a8278]/60 line-through">
              ₹{product.original_price}
            </p>
          )}
          <p className="text-[16px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
            ₹{product.price}
          </p>
        </div>
        <button 
          onClick={onOpenDetails}
          className="p-2 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all group/info"
        >
          <Info className="w-4 h-4" />
        </button>
      </div>
    </div>

    {/* Footer */}
    <div className="px-4 pb-4">
      <a
        href={product.url}
        target="_blank"
        rel="noreferrer"
        className="flex items-center justify-center gap-2 w-full h-9 rounded-lg text-[12px] font-semibold bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816] hover:bg-[#d97757] dark:hover:bg-[#d97757] dark:hover:text-white transition-all duration-150"
      >
        View product
        <ArrowRight className="w-3.5 h-3.5" />
      </a>
    </div>
  </div>
);

/* ════════════════════════════════════════════
   SHOPPING EXPLORER
════════════════════════════════════════════ */
const ShoppingExplorer = () => {
  const [activeFeature, setActiveFeature] = React.useState('search');
  const [form, setForm] = React.useState({
    query: '', budget: '', category: 'electronics', platform: 'all',
    product_name: '', city: ''
  });
  const [result, setResult] = React.useState(null);
  const [loading, setLoading] = React.useState(false);
  const [visibleCount, setVisibleCount] = React.useState(6);
  
  // Modal state
  const [modal, setModal] = React.useState({ open: false, url: '' });

  const set = (key, val) => setForm(p => ({ ...p, [key]: val }));

  const handleSearch = async () => {
    if (activeFeature === 'search' && !form.query) return;
    if (activeFeature === 'deals' && !form.product_name) return;
    if (activeFeature === 'city' && !form.city) return;

    setLoading(true);
    setResult(null);
    setVisibleCount(6);
    
    try {
      if (activeFeature === 'city') {
        const { data: cityData } = await api.post('/ai/shopping/city-items', { city: form.city });
        
        if (cityData.error && !cityData.items) {
          throw new Error(cityData.error);
        }

        const cityName = cityData.city || form.city;
        const specialties = cityData.items || [];
        
        setResult({ specialties, city: cityName });
        setLoading(false); 

      } else {
        const endpoint = activeFeature === 'search'
          ? '/ai/shopping/search'
          : '/ai/shopping/recommendations';
        const { data } = await api.post(endpoint, form);
        setResult(data);
        setLoading(false);
      }
    } catch (err) {
      setResult({ error: err.response?.data?.error || 'Something went wrong.' });
      setLoading(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      <ProductDetailsModal 
        isOpen={modal.open} 
        onClose={() => setModal({ open: false, url: '' })} 
        url={modal.url} 
      />

      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
            <ShoppingBag className="w-4 h-4 text-[#d97757]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Shopping Explorer
          </h1>
        </div>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
          Compare prices across platforms and get AI-powered product recommendations.
        </p>
      </div>

      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-visible">
        <div className="flex border-b border-black/[0.05] dark:border-white/[0.04]">
          {[
            { id: 'search',  label: 'Market Search',      icon: Search },
            { id: 'city',    label: 'City Specialties',   icon: MapPin },
            { id: 'deals',   label: 'AI Recommendations', icon: Sparkles },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveFeature(tab.id)}
              className={cn(
                'flex-1 flex items-center justify-center gap-2 py-3 text-[12px] font-semibold transition-all duration-150',
                activeFeature === tab.id
                  ? 'bg-[#faf8f0] dark:bg-[#141312] text-[#1a1816] dark:text-[#f0ede6] border-b-2 border-[#d97757]'
                  : 'text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
              )}
            >
              <tab.icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          ))}
        </div>

        <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-[#d97757]" />
          <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
            {activeFeature === 'search' ? 'Search Parameters' : activeFeature === 'city' ? 'City Discovery' : 'Recommendation Parameters'}
          </span>
        </div>

        <div className="p-5">
          {activeFeature === 'search' ? (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-5">
              <div className="md:col-span-2">
                <label className={labelCls}>Product query</label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                  <input
                    placeholder="e.g. wireless earbuds"
                    className={cn(inputCls, 'pl-9')}
                    value={form.query}
                    onChange={e => set('query', e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSearch()}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Max price (₹)</label>
                <input
                  type="number"
                  placeholder="e.g. 5000"
                  className={inputCls}
                  value={form.budget}
                  onChange={e => set('budget', e.target.value)}
                />
              </div>
              <div>
                <label className={labelCls}>Platform</label>
                <Select value={form.platform} onValueChange={v => set('platform', v)}>
                  <SelectTrigger className={inputCls}>
                    <SelectValue placeholder="All platforms" />
                  </SelectTrigger>
                  <SelectContent>
                    {PLATFORMS.map(p => (
                      <SelectItem key={p.id} value={p.id}>{p.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          ) : activeFeature === 'city' ? (
            <div className="mb-5">
              <LocationAutocomplete
                label="Explore shopping in city"
                placeholder="e.g. Jaipur, Dubai, Paris..."
                value={form.city}
                onChange={(v) => set('city', v)}
              />
            </div>
          ) : (
            <div className="mb-5">
              <label className={labelCls}>Find alternatives for</label>
              <div className="relative">
                <TrendingUp className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                <input
                  placeholder="e.g. iPhone 15 Pro, Sony WH-1000XM5…"
                  className={cn(inputCls, 'pl-9')}
                  value={form.product_name}
                  onChange={e => set('product_name', e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleSearch()}
                />
              </div>
            </div>
          )}

          <button
            onClick={handleSearch}
            disabled={loading || (activeFeature === 'search' ? !form.query : activeFeature === 'city' ? !form.city : !form.product_name)}
            className="w-full h-11 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none transition-all duration-150 flex items-center justify-center gap-2"
          >
            {loading
              ? <><Loader2 className="w-4 h-4 animate-spin" /> {activeFeature === 'city' ? 'Analyzing local markets...' : 'Scanning markets...'}</>
              : activeFeature === 'search'
                ? <><ShoppingCart className="w-4 h-4" /> Search Products</>
                : activeFeature === 'city'
                  ? <><Gift className="w-4 h-4" /> Discover City Specialties</>
                  : <><Sparkles className="w-4 h-4" /> Get Recommendations</>
            }
          </button>
        </div>
      </div>

      {result && (
        <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-400">
          {result.error ? (
            <div className="flex items-center gap-2.5 p-4 rounded-xl bg-red-50 dark:bg-red-500/[0.08] border border-red-200/70 dark:border-red-500/20">
              <Info className="w-4 h-4 text-red-500 shrink-0" />
              <p className="text-[12px] text-red-600 dark:text-red-400">{result.error}</p>
            </div>
          ) : result.products ? (
            <>
              <div className="flex items-center gap-2 pb-4 border-b border-black/[0.05] dark:border-white/[0.04]">
                <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
                <span className="text-[12px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                  Products found
                </span>
                {result.total_found && (
                  <span className="px-2 py-0.5 rounded-md bg-[#d97757]/10 text-[#d97757] text-[11px] font-semibold">
                    {result.total_found}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {result.products.slice(0, visibleCount).map((product, idx) => (
                  <ProductCard 
                    key={idx} 
                    product={product} 
                    onOpenDetails={() => setModal({ open: true, url: product.url })}
                  />
                ))}
              </div>
              {visibleCount < result.products.length && (
                <div className="flex justify-center pt-2">
                  <button
                    onClick={() => setVisibleCount(p => p + 6)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[12px] font-medium text-[#7c7269] dark:text-[#8a8278] border border-dashed border-black/[0.07] dark:border-white/[0.06] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150"
                  >
                    <ChevronDown className="w-3.5 h-3.5" />
                    Load more products
                  </button>
                </div>
              )}
            </>
          ) : result.specialties ? (
            <div className="space-y-8">
              <div className="flex items-center gap-2 pb-4 border-b border-black/[0.05] dark:border-white/[0.04]">
                <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
                <span className="text-[12px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                  Discover Shopping in {result.city}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-[#d97757]/10 text-[#d97757] text-[11px] font-semibold ml-auto">
                  Local Specialities
                </span>
              </div>
              <div className="space-y-12">
                {result.specialties.map((spec, sIdx) => (
                  <div key={sIdx} className="space-y-5">
                    <div className="flex gap-4 p-5 rounded-2xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] shadow-sm">
                      <div className="w-12 h-12 rounded-xl bg-white dark:bg-[#1c1b18] flex items-center justify-center border border-[#d97757]/10 shrink-0">
                        <Gift className="w-6 h-6 text-[#d97757]" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-4 mb-0.5">
                          <h3 className="text-[16px] font-bold text-[#1a1816] dark:text-[#f0ede6] truncate">
                            {spec.name}
                          </h3>
                          <span className="px-2 py-0.5 rounded-md bg-[#d97757]/10 border border-[#d97757]/10 text-[#d97757] text-[10px] font-bold uppercase tracking-wider shrink-0">
                            {spec.price_range}
                          </span>
                        </div>
                        <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed line-clamp-2">
                          {spec.description}
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 pl-4 border-l-2 border-[#d97757]/10 ml-6">
                      {spec.products && spec.products.length > 0 ? (
                        spec.products.map((product, pIdx) => (
                          <ProductCard 
                            key={pIdx} 
                            product={product} 
                            onOpenDetails={() => setModal({ open: true, url: product.url })}
                          />
                        ))
                      ) : (
                        <div className="col-span-full py-4 text-center rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-dashed border-black/[0.05] dark:border-white/[0.05]">
                          <p className="text-[11px] text-[#7c7269]/60 dark:text-[#8a8278]/60 italic">
                            Scanning stores for "{spec.name}"...
                          </p>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ) : result.recommendations ? (
            <>
              <div className="flex items-center gap-2 pb-4 border-b border-black/[0.05] dark:border-white/[0.04]">
                <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
                <span className="text-[12px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                  AI Picks
                </span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Array.isArray(result.recommendations) && result.recommendations.map((rec, idx) => (
                  <div key={idx} className="flex gap-4 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] hover:border-[#d97757]/30 hover:shadow-[0_2px_12px_rgba(217,119,87,0.07)] transition-all duration-150">
                    <div className="w-11 h-11 rounded-xl bg-[#d97757]/10 flex items-center justify-center shrink-0">
                      <TrendingUp className="w-5 h-5 text-[#d97757]" />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1.5">
                      {rec.tier && (
                        <span className="inline-block px-2 py-0.5 rounded-md bg-[#d97757]/10 text-[#d97757] text-[10px] font-semibold border border-[#d97757]/20">
                          {rec.tier}
                        </span>
                      )}
                      <h3 className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">
                        {rec.name}
                      </h3>
                      <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                        {rec.reason || 'Recommended based on market analysis.'}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-16 text-center rounded-2xl border border-dashed border-black/[0.07] dark:border-white/[0.06]">
              <Package className="w-8 h-8 text-[#7c7269]/20 dark:text-[#8a8278]/20 mx-auto mb-3" />
              <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">No products found.</p>
            </div>
          )}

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
        </div>
      )}
    </div>
  );
};

export default ShoppingExplorer;