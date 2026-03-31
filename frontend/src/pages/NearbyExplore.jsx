import React, { useState, useEffect, useRef } from 'react';
import { toast } from 'sonner';
import {
  MapPin, Utensils, Landmark, Hospital, ShoppingBag,
  Search, Navigation, Hotel, Cloud, Sparkles, X, Send,
  Loader2, Target, MessageSquare, Bot, Zap, History,
  CheckCircle2, Circle, LayoutList, ChevronDown, ChevronUp, Eye, Trash2
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import api from '../api';
import { cn } from "@/lib/utils";

const categories = [
  { key: 'restaurant',        label: 'Restaurants',   icon: Utensils },
  { key: 'tourist attraction', label: 'Attractions',   icon: Landmark },
  { key: 'hospital',          label: 'Hospitals',     icon: Hospital },
  { key: 'shopping',          label: 'Shopping',      icon: ShoppingBag },
  { key: 'hotels',            label: 'Hotels',        icon: Hotel },
  { key: 'weather',           label: 'Weather',       icon: Cloud },
];

const checkableCategories = ['restaurant', 'tourist attraction', 'shopping', 'hotels'];

/* ── Shared input class ── */
const inputCls = cn(
  'w-full h-10 px-3.5 rounded-lg text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
  'disabled:opacity-50 disabled:cursor-not-allowed',
  'transition-all duration-150'
);

const NearbyExplore = () => {
  const [location, setLocation]               = useState('');
  const [suggestions, setSuggestions]         = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeCategory, setActiveCategory]   = useState('restaurant');
  const [results, setResults]                 = useState('');
  const [structuredPlaces, setStructuredPlaces] = useState(null);
  const [loading, setLoading]                 = useState(false);

  const [aiPanelOpen, setAiPanelOpen] = useState(false);
  const [aiQuery, setAiQuery]         = useState('');
  const [aiLoading, setAiLoading]     = useState(false);
  const [aiHistory, setAiHistory]     = useState([]);
  
  const [cache, setCache]             = useState({});
  const [recentAnalyses, setRecentAnalyses] = useState([]);
  const [checklists, setChecklists]   = useState([]);
  const [isDeepAnalyzing, setIsDeepAnalyzing] = useState(false);
  const [deepProgress, setDeepProgress] = useState({ current: 0, total: 0, name: '' });
  const [activeTab, setActiveTab]     = useState('search');
  const [expandedRecent, setExpandedRecent] = useState(null);
  const [autoProcess, setAutoProcess]   = useState(false);
  const [isConverting, setIsConverting] = useState(false);
  const suggestionRef = useRef(null);

  // Fetch recent + checklist on mount and location change
  useEffect(() => {
    fetchRecent();
  }, []);

  useEffect(() => {
    fetchChecklist();
    if (location) {
      fetchChatHistory();
    }
  }, [location]);

  const fetchRecent = async () => {
    try {
      const { data } = await api.get('/ai/explore/recent');
      setRecentAnalyses(data || []);
    } catch (e) { console.error(e); }
  };

  const fetchChecklist = async (overrideLoc) => {
    try {
      const targetLoc = overrideLoc !== undefined ? overrideLoc : location;
      const { data } = await api.get(`/ai/explore/checklist?location=${encodeURIComponent(targetLoc || '')}`);
      setChecklists(data || []);
    } catch (e) { console.error(e); }
  };

  const fetchChatHistory = async () => {
    if (!location) return;
    try {
      console.log("[Chat] Fetching history...");
      const { data } = await api.get(`/ai/explore/chat?location=${encodeURIComponent(location)}`);
      if (data && data.length > 0) {
        setAiHistory(data);
      } else {
        setAiHistory([]); 
      }
    } catch (e) { console.error("[ChatHistory] Fetch error:", e); }
  };

  const toggleChecklist = async (place) => {
    const existing = checklists.find(c => c.place_name === (place.title || place.place_name));
    const isChecked = existing ? !existing.is_checked : true;
    
    // Crucial: Use the location the item was saved with, if it exists
    const targetLoc = (existing && existing.location) ? existing.location : (place.location || location);
    const targetName = place.title || place.place_name;

    try {
      await api.post('/ai/explore/checklist/toggle', {
        place_name: targetName,
        location: targetLoc,
        category: (existing && existing.category) ? existing.category : activeCategory,
        is_checked: isChecked
      });
      fetchChecklist();
    } catch (e) { toast.error("Failed to update checklist"); }
  };

  const deleteRecent = async (id) => {
    try {
      await api.delete(`/ai/explore/recent/${id}`);
      setRecentAnalyses(prev => prev.filter(a => a.id !== id));
      toast.success("Analysis removed from history");
    } catch (e) { toast.error("Failed to delete analysis"); }
  };

  const deleteChecklistItem = async (id) => {
    try {
      await api.delete(`/ai/explore/checklist/${id}`);
      setChecklists(prev => prev.filter(c => c.id !== id));
      toast.success("Item removed from checklist");
    } catch (e) { toast.error("Failed to delete checklist item"); }
  };

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (suggestionRef.current && !suggestionRef.current.contains(e.target)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  /* ── Location Suggestions ── */
  const fetchSuggestions = async (val) => {
    if (val.length < 3) { setSuggestions([]); return; }
    try {
      const { data } = await api.get(`/ai/location/search?query=${val}`);
      setSuggestions(data || []);
    } catch (err) { console.error("Suggestions error:", err); }
  };

  const handleLocationChange = (e) => {
    const val = e.target.value;
    setLocation(val);
    setShowSuggestions(true);
    fetchSuggestions(val);
  };

  const selectSuggestion = (s) => {
    setLocation(s.display || s.name);
    setSuggestions([]);
    setShowSuggestions(false);
  };

  /* ── Search with cache ── */
  const searchNearby = async (category, isAuto = false) => {
    if (!location) return;
    setActiveCategory(category);
    setActiveTab('search');
    
    const cacheKey = `${location}_${category}`;
    if (cache[cacheKey] && !isAuto) {
      setStructuredPlaces(cache[cacheKey].structured);
      setResults(cache[cacheKey].results);
      return;
    }

    setLoading(true);
    setStructuredPlaces(null);
    setResults('');
    try {
      let finalPlaces = null;
      let finalText = '';

      if (checkableCategories.includes(category)) {
        const { data } = await api.post('/ai/places', { query: `top ${category}s in ${location}` });
        if (data.places?.length > 0 && !data.places[0].error) {
          finalPlaces = data.places;
          setStructuredPlaces(finalPlaces);
          
          // Trigger deep analyze automatically if autoProcess is on
          if (autoProcess) {
             toast.info(`⚙️ Auto-Processing ${finalPlaces.length} places...`);
             console.log("[Search] 🚀 Auto-Processing triggering...");
             setTimeout(() => deepAnalyzeAll(finalPlaces, category), 1000);
          }
        } else {
          const { data: chatData } = await api.post('/ai/chat', {
            message: `Find the best ${category} in ${location}. List 5 specific places with short descriptions.`,
            location,
          });
          finalText = chatData.response || 'No results found.';
          setResults(finalText);
          
          // Save general summary to recent if results found
          if (finalText && finalText.length > 50) {
            await api.post('/ai/explore-details', {
              question: `General ${category} summary for ${location}`,
              location,
              place_name: `${category.toUpperCase()} Summary`,
              category,
              save_to_db: true,
              override_response: finalText // We'll need backend to handle this or just pass as question
            }).catch(() => {});
            fetchRecent();
          }
        }
      } else {
        const { data } = await api.post('/ai/chat', {
          message: `Find the best ${category} in ${location}. List 5 specific places with short descriptions.`,
          location,
        });
        finalText = data.response || 'No results found.';
        setResults(finalText);

        // Save general summary to recent if results found
        if (finalText && finalText.length > 50) {
          api.post('/ai/explore-details', {
            question: `General ${category} summary for ${location}`,
            location,
            place_name: `${category.toUpperCase()} Summary`,
            category,
            save_to_db: true,
            override_response: finalText
          }).catch(() => {});
          fetchRecent();
        }
      }

      setCache(prev => ({ ...prev, [cacheKey]: { structured: finalPlaces, results: finalText } }));
    } catch {
      setResults('Search failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  /* ── Deep Analyze with progress ── */
  const deepAnalyzeAll = async (targetPlaces, targetCategory) => {
    if (isDeepAnalyzing) {
      console.warn("[DeepAnalyze] ⚠️ Still processing previous batch.");
      return;
    }

    const placesToProcess = targetPlaces || structuredPlaces;
    const activeCat = targetCategory || activeCategory;
    const fixedLocation = location; // Capture current location state
    
    if (!placesToProcess || placesToProcess.length === 0) {
      console.warn("[DeepAnalyze] ⚠️ No places to process. structuredPlaces was:", structuredPlaces);
      toast.error("No places found to analyze.");
      return;
    }

    if (!fixedLocation) {
      toast.error("Location is missing. Cannot analyze.");
      return;
    }
    
    setActiveTab('recent'); 
    setIsDeepAnalyzing(true);
    const total = Math.min(placesToProcess.length, 12); 
    setDeepProgress({ current: 0, total, name: '' });
    toast.info(`🔬 Starting Deep Analysis of ${total} locations in ${fixedLocation}...`);
    
    console.log(`[DeepAnalyze] 🚀 Batch Start: ${total} items for ${fixedLocation} (${activeCat})`);
    console.table(placesToProcess.slice(0, total).map(p => ({ title: p.title })));
    
    try {
      for (let i = 0; i < total; i++) {
        if (!placesToProcess[i]) continue;
        const place = placesToProcess[i];
        
        try {
          setDeepProgress({ current: i + 1, total, name: place.title });
          console.log(`[DeepAnalyze] ⚙️ Batch Progress: ${i + 1}/${total} | Processing: ${place.title}`);
          
          let success = false;
          let retries = 1;

          while (!success && retries >= 0) {
            try {
              const { data: analysisData } = await api.post('/ai/explore-details', {
                question: `Provide a professional deep-dive analysis of ${place.title}`,
                location: fixedLocation,
                place_name: place.title,
                category: activeCat,
                save_to_db: true
              });
              console.log(`[DeepAnalyze] ✅ Finished: ${place.title}`, analysisData.source);
              success = true;
            } catch (err) {
              if (retries > 0) {
                console.warn(`[DeepAnalyze] 🔄 Retrying ${place.title}...`);
                await new Promise(r => setTimeout(r, 2000));
              } else {
                throw err;
              }
              retries--;
            }
          }
          
          await new Promise(r => setTimeout(r, 1500));
          await fetchRecent(); 
        } catch (itemErr) {
          console.error(`[DeepAnalyze] ❌ Critical Error for ${place.title}:`, itemErr.message);
          toast.error(`Failed to analyze: ${place.title}`);
          await new Promise(r => setTimeout(r, 2000));
        }
      }
      console.log("[DeepAnalyze] 🏁 Batch complete.");
      toast.success("✅ Deep analysis batch finished!");
    } finally {
      setIsDeepAnalyzing(false);
      setDeepProgress({ current: 0, total: 0, name: '' });
    }
  };

  /* ── Detect location ── */
  const detectLocation = () => {
    if (!navigator.geolocation) return;
    setLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const resp = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${pos.coords.latitude}&lon=${pos.coords.longitude}`);
          const data = await resp.json();
          const addr = data.address || {};
          const city = addr.city || addr.town || addr.village || addr.suburb || addr.county || addr.state || 'Unknown';
          const finalCity = city === 'Tamil Nadu' ? 'Chennai' : city;
          setLocation(finalCity);
          
          // Auto-start search after detection
          setTimeout(() => {
            searchNearby(activeCategory, true);
          }, 500);
        } catch {
          setLocation('');
        } finally {
          setLoading(false);
        }
      },
      () => setLoading(false)
    );
  };

  /* ── Convert analysis to checklist ── */
  const convertToChecklist = async (analysis) => {
    setIsConverting(true);
    try {
      // 1. Ask AI to extract concise items from the long analysis text
      const { data: extractData } = await api.post('/ai/explore/checklist/extract', {
        text: analysis.analysis_text,
        place_name: analysis.place_name,
        category: analysis.category
      });

      const items = extractData.items || [];

      if (items.length === 0) {
        toast.error("Couldn't find checklist items in the analysis.");
        return;
      }

      // 2. Save these items to the checklist table
      await api.post('/ai/explore/checklist/batch', {
        items,
        location: analysis.location,
        category: analysis.category
      });

      toast.success(`✅ Added ${items.length} items to your ${analysis.location} checklist!`);
      
      // Crucial: Switch to the analysis location so the user actually sees the new items
      setLocation(analysis.location);
      setActiveCategory(analysis.category);
      setActiveTab('checklist');
      
      // Fetch specifically for the new location to avoid state lag
      fetchChecklist(analysis.location);
    } catch (e) {
      console.error("[Checklist] Extraction error:", e);
      toast.error("Failed to convert to checklist.");
    } finally {
      setIsConverting(false);
    }
  };

  /* ── AI panel ── */
  const handleAiAsk = async (overrideQuery) => {
    const q = (overrideQuery || aiQuery).trim();
    if (!q || !location) return;
    
    setAiLoading(true);
    const userMsg = { role: 'user', text: q };
    setAiHistory(prev => [...prev, userMsg]);
    setAiQuery('');
    
    try {
      // 1. Save user message first
      await api.post('/ai/explore/chat', { location, role: 'user', message: q });

      // 2. Get AI Response
      const { data } = await api.post('/ai/explore-details', {
        question: q,
        location,
        category: activeCategory
      });
      
      const aiText = data.response || 'No details available.';
      const suggestions = [
        `Best places in ${location}`,
        'Is it safe to visit?',
        'Hidden gems nearby',
        'Getting around'
      ];
      
      const aiMsg = { role: 'ai', text: aiText, suggestions };
      setAiHistory(prev => [...prev, aiMsg]);
      
      // 3. Save AI message
      await api.post('/ai/explore/chat', { 
        location, 
        role: 'ai', 
        message: aiText, 
        suggestions 
      });
      
    } catch (err) {
      console.error("[Search] Chat error:", err);
      setAiHistory(prev => [...prev, { role: 'ai', text: 'Failed to get details. Please try again.' }]);
    } finally {
      setAiLoading(false);
    }
  };

  const handleAskAboutPlace = (placeName) => {
    setAiPanelOpen(true);
    const q = `Tell me more about ${placeName} in ${location}`;
    setAiQuery(q);
    setTimeout(() => handleAiAsk(q), 100);
  };

  const quickQueries = [
    `Best places in ${location || 'my area'}`,
    'Is it safe to visit?',
    'Hidden gems nearby',
    'Getting around',
  ];

  const checkedCount = checklists.filter(c => c.is_checked).length;
  const totalChecklist = checklists.length;

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-2 duration-500 pb-20">

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
              <Target className="w-4 h-4 text-[#d97757]" />
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
              Explore Nearby
            </h1>
          </div>
          <p className="text-[12px] sm:text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
            Discover restaurants, attractions, hotels and more.
          </p>
        </div>
        
        {location && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] self-start sm:self-auto">
            <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
            <span className="text-[11px] font-bold text-[#1a1816] dark:text-[#f0ede6] truncate max-w-[150px]">{location}</span>
          </div>
        )}
      </div>

      {/* ── Search card ── */}
      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
        <div className="p-6 space-y-6">

          {/* Location input */}
          <div className="space-y-2">
            <div className="flex items-center gap-3 mb-3">
              <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Location</span>
              <div className="h-px flex-1 bg-black/[0.05] dark:bg-white/[0.05]" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div className="md:col-span-3 relative" ref={suggestionRef}>
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                <input
                  placeholder="e.g. Tokyo, Japan"
                  value={location}
                  onChange={handleLocationChange}
                  onFocus={() => location.length >= 3 && setShowSuggestions(true)}
                  className={cn(inputCls, 'pl-9 pr-8 h-10')}
                />
                {location && (
                  <button
                    onClick={() => { setLocation(''); setSuggestions([]); }}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7c7269] hover:text-[#1a1816] dark:hover:text-[#f0ede6]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
                
                {showSuggestions && suggestions.length > 0 && (
                  <div className="absolute top-full left-0 right-0 z-[100] mt-1 bg-white dark:bg-[#1c1b18] border border-black/[0.08] dark:border-white/[0.08] rounded-xl shadow-[0_10px_40px_rgba(0,0,0,0.12)] overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                    {suggestions.map((s, idx) => (
                      <button
                        key={idx}
                        onClick={() => selectSuggestion(s)}
                        className="w-full flex items-start gap-3 px-4 py-2.5 text-left hover:bg-[#faf8f0] dark:hover:bg-[#141312] transition-colors border-b last:border-0 border-black/[0.03] dark:border-white/[0.03]"
                      >
                        <MapPin className="w-3.5 h-3.5 text-[#d97757] mt-0.5 shrink-0" />
                        <div>
                          <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-tight">{s.name}</p>
                          <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] line-clamp-1 mt-0.5">{s.display}</p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
                {showSuggestions && location.length >= 3 && suggestions.length === 0 && (
                   <div className="absolute top-full left-0 right-0 z-[100] mt-1 bg-white dark:bg-[#1c1b18] border border-black/[0.08] dark:border-white/[0.08] rounded-xl p-4 text-center">
                      <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">No locations found...</p>
                   </div>
                )}
              </div>
              <button
                onClick={detectLocation}
                disabled={loading}
                className="h-10 flex items-center justify-center gap-2 px-4 rounded-lg text-[12px] font-medium border border-black/[0.08] dark:border-white/[0.07] text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] hover:text-[#1a1816] dark:hover:text-[#f0ede6] disabled:opacity-50 transition-all duration-150"
              >
                <Navigation className="w-3.5 h-3.5" />
                Detect
              </button>
            </div>
          </div>

          {/* Category buttons */}
          <div className="space-y-3">
            <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Category</span>
            <div className="grid grid-cols-2 xs:grid-cols-3 md:grid-cols-6 gap-2">
              {categories.map(cat => (
                <button
                  key={cat.key}
                  onClick={() => searchNearby(cat.key)}
                  disabled={loading || !location}
                  className={cn(
                    'flex flex-col items-center gap-2 py-3 px-2 rounded-xl border transition-all duration-150',
                    'disabled:opacity-40 disabled:pointer-events-none',
                    activeCategory === cat.key
                      ? 'bg-[#1a1816] dark:bg-[#f0ede6] border-[#1a1816] dark:border-[#f0ede6] text-white dark:text-[#1a1816]'
                      : 'bg-[#faf8f0] dark:bg-[#141312] border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                  )}
                >
                  <cat.icon className="w-4 h-4" />
                  <span className="text-[10px] font-medium text-center leading-tight">{cat.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-col gap-3">
            <button
              onClick={() => searchNearby(activeCategory)}
              disabled={loading || !location}
              className={cn(
                'w-full h-[52px] sm:h-11 rounded-xl text-[15px] font-bold transition-all duration-200',
                'flex items-center justify-center gap-2',
                'bg-[#d97757] text-white shadow-lg shadow-[#d97757]/20 hover:shadow-[#d97757]/30 hover:translate-y-[-1px]',
                'disabled:opacity-50 disabled:pointer-events-none'
              )}
            >
              {loading
                ? <><Loader2 className="w-5 h-5 animate-spin" /> <span>Searching…</span></>
                : <><Sparkles className="w-5 h-5" /> <span>Search nearby</span></>
              }
            </button>
            
            <div className="flex flex-col sm:flex-row gap-2.5 sm:gap-3">
              <label 
                htmlFor="autoProcess"
                className="flex-1 h-[52px] flex items-center gap-3 px-4 bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.08] dark:border-white/[0.08] rounded-xl transition-all cursor-pointer hover:border-[#d97757]/40 active:bg-black/[0.02] dark:active:bg-white/[0.02]"
              >
                <div className="relative flex items-center justify-center">
                  <input 
                    type="checkbox" 
                    id="autoProcess" 
                    checked={autoProcess}
                    onChange={(e) => setAutoProcess(e.target.checked)}
                    className="w-5 h-5 rounded-md border-2 border-black/[0.1] dark:border-white/[0.1] bg-white dark:bg-[#1a1816] checked:bg-[#d97757] checked:border-[#d97757] appearance-none transition-all cursor-pointer"
                  />
                  {autoProcess && <CheckCircle2 className="absolute w-3.5 h-3.5 text-white pointer-events-none" />}
                </div>
                <span className="text-[13px] font-bold text-[#7c7269] dark:text-[#f0ede6] leading-none">Auto AI-Analyze Results</span>
              </label>

              {structuredPlaces && (
                <button
                  onClick={() => deepAnalyzeAll()}
                  disabled={isDeepAnalyzing}
                  className="flex-1 h-[52px] sm:h-11 px-5 rounded-xl text-[13px] font-bold bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816] hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  {isDeepAnalyzing 
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> {deepProgress.current}/{deepProgress.total}</>
                    : <><Zap className="w-4 h-4 text-yellow-500" /> Deep Analyze</>
                  }
                </button>
              )}
            </div>
          </div>

          {/* Deep analysis progress bar */}
          {isDeepAnalyzing && (
            <div className="space-y-2 animate-in fade-in duration-300">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#d97757] font-bold">Analyzing: {deepProgress.name}</span>
                <span className="text-[#7c7269]">{deepProgress.current}/{deepProgress.total}</span>
              </div>
              <div className="w-full h-2 rounded-full bg-black/[0.05] dark:bg-white/[0.05] overflow-hidden">
                <div 
                  className="h-full bg-gradient-to-r from-[#d97757] to-yellow-400 transition-all duration-700 rounded-full" 
                  style={{ width: `${(deepProgress.current / deepProgress.total) * 100}%` }}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Tabs ── */}
      <div className="flex gap-1 border-b border-black/[0.05] dark:border-white/[0.05]">
        {[
          { id: 'search', label: 'Explore', icon: Search, badge: null },
          { id: 'recent', label: 'Recent', icon: History, badge: recentAnalyses.length || null },
          { id: 'checklist', label: 'Checklist', icon: LayoutList, badge: totalChecklist || null },
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              'flex items-center gap-2 px-4 py-3 text-[13px] font-semibold transition-all relative',
              activeTab === tab.id
                ? 'text-[#d97757]'
                : 'text-[#7c7269] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
            )}
          >
            <tab.icon className="w-4 h-4" />
            {tab.label}
            {tab.badge && (
              <span className="ml-1 px-1.5 py-0.5 rounded-full bg-[#d97757]/10 text-[#d97757] text-[9px] font-bold">{tab.badge}</span>
            )}
            {activeTab === tab.id && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#d97757]" />
            )}
          </button>
        ))}
      </div>

      {/* ── Content Area ── */}
      <div className={cn('grid gap-6', aiPanelOpen ? 'grid-cols-1 lg:grid-cols-12' : 'grid-cols-1')}>

        <div className={aiPanelOpen ? 'lg:col-span-8' : ''}>

          {/* Loading */}
          {loading && (
            <div className="flex flex-col items-center justify-center py-24 gap-5">
              <div className="relative w-14 h-14">
                <div className="absolute inset-0 rounded-full border-[3px] border-black/[0.05] dark:border-white/[0.05]" />
                <div className="absolute inset-0 rounded-full border-[3px] border-t-[#d97757] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <Search className="w-5 h-5 text-[#d97757]" />
                </div>
              </div>
              <div className="text-center space-y-1">
                <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] animate-pulse">Searching nearby places…</p>
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">Fetching local data for {location}</p>
              </div>
            </div>
          )}

          {/* ═══ EXPLORE TAB ═══ */}
          {activeTab === 'search' && !loading && structuredPlaces && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {structuredPlaces.map((place, idx) => {
                const isChecked = checklists.find(c => c.place_name === place.title)?.is_checked;
                const canCheck = checkableCategories.includes(activeCategory);
                
                return (
                  <div
                    key={idx}
                    className={cn(
                      "group rounded-2xl border bg-white dark:bg-[#1c1b18] overflow-hidden transition-all duration-300",
                      isChecked 
                        ? "border-emerald-500/30 shadow-[0_2px_12px_rgba(16,185,129,0.10)]"
                        : "border-black/[0.07] dark:border-white/[0.06] hover:border-[#d97757]/25 hover:shadow-[0_4px_24px_rgba(217,119,87,0.09)]"
                    )}
                  >
                    <div className="h-48 overflow-hidden relative bg-black/[0.04] dark:bg-white/[0.04]">
                      <img
                        src={place.image_url}
                        alt={place.title}
                        className="w-full h-full object-cover opacity-90 group-hover:opacity-100 group-hover:scale-[1.03] transition-all duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
                      
                      {canCheck && (
                        <button 
                          onClick={() => toggleChecklist(place)}
                          className={cn(
                            "absolute top-3 left-3 w-8 h-8 rounded-full flex items-center justify-center backdrop-blur-md transition-all",
                            isChecked 
                              ? "bg-emerald-500 text-white shadow-lg" 
                              : "bg-white/40 text-white hover:bg-white/60"
                          )}
                        >
                          {isChecked ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                        </button>
                      )}

                      {place.rating && (
                        <div className="absolute top-3 right-3 px-2 py-0.5 rounded-lg bg-black/60 text-white text-[11px] font-semibold backdrop-blur-sm">
                          ★ {place.rating}
                        </div>
                      )}

                      {isChecked && (
                        <div className="absolute bottom-3 left-3 px-2.5 py-1 rounded-lg bg-emerald-500/90 text-white text-[10px] font-bold backdrop-blur-sm flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> Covered
                        </div>
                      )}
                    </div>

                    <div className="p-4 space-y-4">
                      <div className="flex flex-col gap-1">
                        <h3 className={cn(
                          "text-[15px] font-bold leading-tight transition-colors",
                          isChecked ? "text-emerald-600 line-through opacity-70" : "text-[#1a1816] dark:text-[#f0ede6] group-hover:text-[#d97757]"
                        )}>
                          {place.title}
                        </h3>
                        <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] line-clamp-2 leading-relaxed opacity-80">
                          {place.description || `Highly recommended spot in ${location}.`}
                        </p>
                      </div>

                      <div className="flex items-center justify-between py-2 border-y border-black/[0.04] dark:border-white/[0.04]">
                        <span className={cn(
                          'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase',
                          place.status?.toLowerCase().includes('open')
                            ? 'bg-emerald-500/10 text-emerald-600'
                            : 'bg-black/[0.05] dark:bg-white/[0.05] text-[#7c7269] dark:text-[#8a8278]'
                        )}>
                          {place.status?.toLowerCase().includes('open') && (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse" />
                          )}
                          {place.status || 'Check Hours'}
                        </span>
                        {place.cost && (
                          <span className="text-[12px] font-black text-[#d97757]">{place.cost}</span>
                        )}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() => handleAskAboutPlace(place.title)}
                          className="flex-1 flex items-center justify-center gap-2 h-9 rounded-xl text-[11px] font-bold border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.04] dark:hover:bg-white/[0.04] transition-all"
                        >
                          <Bot className="w-3.5 h-3.5" /> Details
                        </button>
                        <button
                          onClick={() => toast.success(`Added ${place.title} to your clipboard!`)}
                          className="flex-1 flex items-center justify-center gap-2 h-9 rounded-xl text-[11px] font-bold bg-[#d97757] text-white shadow-sm hover:translate-y-[-1px] active:translate-y-0 transition-all"
                        >
                          <Navigation className="w-3 h-3" /> Visit
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Text results */}
          {activeTab === 'search' && !loading && !structuredPlaces && results && (
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
              <div className="px-5 py-4 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
                  <Search className="w-3.5 h-3.5 text-[#d97757]" />
                </div>
                <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">
                  {categories.find(c => c.key === activeCategory)?.label} in {location}
                </span>
              </div>
              <div className="p-5">
                <div className="markdown-content prose dark:prose-invert prose-sm max-w-none">
                  <ReactMarkdown>{results}</ReactMarkdown>
                </div>
              </div>
            </div>
          )}

          {/* Empty state */}
          {activeTab === 'search' && !loading && !structuredPlaces && !results && (
            <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.07]">
              <div className="w-12 h-12 rounded-2xl bg-[#d97757]/10 flex items-center justify-center mb-4">
                <MapPin className="w-6 h-6 text-[#d97757]" />
              </div>
              <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1.5">Enter a location to begin</p>
              <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">
                Search for restaurants, attractions, hotels and more.
              </p>
            </div>
          )}

          {/* ═══ RECENT TAB ═══ */}
          {activeTab === 'recent' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between mb-2">
                <span className="text-[11px] font-bold text-[#7c7269] uppercase tracking-widest">Saved AI Reports</span>
                <button 
                  onClick={fetchRecent}
                  className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-black/[0.04] dark:bg-white/[0.04] text-[10px] font-bold text-[#d97757] hover:bg-black/[0.08]"
                >
                  <History className="w-3 h-3" /> Refresh
                </button>
              </div>
              {recentAnalyses.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 text-center rounded-2xl border border-dashed border-black/[0.08] dark:border-white/[0.07]">
                  <History className="w-10 h-10 text-[#7c7269]/30 dark:text-[#8a8278]/30 mb-4" />
                  <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">No analyses yet</p>
                  <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Click 'Deep Analyze' after searching to generate reports.</p>
                </div>
              ) : recentAnalyses.map((analysis) => {
                const isExpanded = expandedRecent === analysis.id;
                return (
                  <div key={analysis.id} className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
                    <div className="px-5 py-4 border-b border-black/[0.05] dark:border-white/[0.04] flex flex-col lg:flex-row lg:items-center justify-between gap-4 group">
                      <div className="flex items-center gap-3">
                        <div className="w-8 min-w-[32px] h-8 rounded-lg bg-yellow-500/10 flex items-center justify-center">
                          <Zap className="w-4 h-4 text-yellow-500" />
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-[14px] font-bold text-[#1a1816] dark:text-[#f0ede6] truncate">{analysis.place_name}</h4>
                          <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate">{analysis.location} · {new Date(analysis.created_at).toLocaleDateString()}</p>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {analysis.category !== 'weather' && (
                          <button 
                            onClick={() => convertToChecklist(analysis)}
                            disabled={isConverting}
                            className="h-8 px-2.5 sm:px-3 rounded-lg bg-emerald-500 text-white text-[10px] sm:text-[11px] font-bold hover:bg-emerald-600 transition-all flex items-center gap-1.5 disabled:opacity-50"
                          >
                            <LayoutList className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                            <span className="hidden xs:inline">To Checklist</span>
                            <span className="xs:hidden">Add</span>
                          </button>
                        )}
                        <button 
                          onClick={() => setExpandedRecent(isExpanded ? null : analysis.id)}
                          className="h-8 px-2.5 sm:px-3 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] text-[10px] sm:text-[11px] font-bold hover:border-[#d97757] transition-all flex items-center gap-1.5"
                        >
                          <Eye className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                          <span>{isExpanded ? 'Hide' : 'View'}</span>
                          {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                        </button>
                        <button 
                          onClick={() => deleteRecent(analysis.id)}
                          className="h-8 w-8 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-red-500/10 hover:text-red-500 transition-all border border-black/[0.07] dark:border-white/[0.06] "
                          title="Delete"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <button 
                          onClick={() => {
                            setAiPanelOpen(true);
                            setAiHistory([{ role: 'ai', text: analysis.analysis_text }]);
                          }}
                          className="h-8 px-2.5 sm:px-3 rounded-lg bg-[#d97757]/10 text-[#d97757] text-[10px] sm:text-[11px] font-bold hover:bg-[#d97757]/20 transition-all flex items-center gap-1.5"
                        >
                          <Bot className="w-3 h-3 sm:w-3.5 sm:h-3.5" /> <span>Ask AI</span>
                        </button>
                      </div>
                    </div>
                    
                    {isExpanded ? (
                      <div className="p-5 animate-in fade-in slide-in-from-top-2 duration-200">
                        <div className="markdown-content prose dark:prose-invert prose-sm max-w-none">
                          <ReactMarkdown>{analysis.analysis_text}</ReactMarkdown>
                        </div>
                      </div>
                    ) : (
                      <div className="px-5 py-4">
                        <div className="markdown-content prose dark:prose-invert prose-xs line-clamp-2 text-[#7c7269] dark:text-[#8a8278]">
                          <ReactMarkdown>{analysis.snippet}</ReactMarkdown>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ═══ CHECKLIST TAB ═══ */}
          {activeTab === 'checklist' && (
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
              <div className="px-5 py-4 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  </div>
                  <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6]">Visit Checklist {location && `— ${location}`}</span>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-[11px] font-bold text-[#d97757]">
                    {checkedCount}/{totalChecklist} Visited
                  </span>
                  <div className="w-28 h-2 rounded-full bg-black/[0.05] dark:bg-white/[0.05] overflow-hidden">
                    <div 
                      className="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 transition-all duration-500 rounded-full" 
                      style={{ width: `${totalChecklist ? (checkedCount / totalChecklist) * 100 : 0}%` }}
                    />
                  </div>
                </div>
              </div>
              <div className="p-4 space-y-2">
                {totalChecklist === 0 ? (
                  <div className="text-center py-12">
                    <LayoutList className="w-10 h-10 text-[#7c7269]/20 mx-auto mb-3" />
                    <p className="text-[13px] text-[#7c7269]">Your checklist is empty.</p>
                    <p className="text-[11px] text-[#7c7269]/60 mt-1">Tag places while exploring to track your visits!</p>
                  </div>
                ) : checklists.map(item => {
                  const catData = categories.find(c => c.key === item.category);
                  const CatIcon = catData?.icon || MapPin;
                  return (
                    <div 
                      key={item.id} 
                      className={cn(
                        "flex items-center gap-4 p-3.5 rounded-xl border transition-all group",
                        item.is_checked 
                          ? "bg-emerald-500/5 border-emerald-500/20" 
                          : "bg-[#faf8f0] dark:bg-[#141312] border-black/[0.05] dark:border-white/[0.05] hover:border-[#d97757]/20"
                      )}
                    >
                      <button 
                        onClick={() => toggleChecklist(item)}
                        className={cn(
                          "w-7 h-7 rounded-full flex items-center justify-center transition-all shrink-0",
                          item.is_checked ? "bg-emerald-500 text-white shadow-sm" : "border-2 border-black/[0.12] dark:border-white/[0.12] text-transparent hover:border-emerald-400"
                        )}
                      >
                        <CheckCircle2 className="w-4 h-4" />
                      </button>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-[13px] font-bold truncate", item.is_checked ? "line-through text-[#7c7269]/60" : "text-[#1a1816] dark:text-[#f0ede6]")}>
                          {item.place_name}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <CatIcon className="w-3 h-3 text-[#7c7269]/50" />
                          <p className="text-[10px] text-[#7c7269] capitalize">{catData?.label || item.category} · {item.location}</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => deleteChecklistItem(item.id)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-red-500/10 hover:text-red-500 transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                      <button 
                        onClick={() => handleAskAboutPlace(item.place_name)}
                        className="w-8 h-8 rounded-lg flex items-center justify-center text-[#7c7269] hover:bg-black/[0.05] dark:hover:bg-white/[0.05] transition-all opacity-100 md:opacity-0 md:group-hover:opacity-100"
                      >
                        <Bot className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* ── AI Side Panel ── */}
        {aiPanelOpen && (
          <div className="lg:col-span-4 lg:sticky lg:top-20 h-fit animate-in slide-in-from-right-4 duration-300">
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden flex flex-col">
              <div className="flex items-center justify-between px-4 py-3.5 border-b border-black/[0.06] dark:border-white/[0.05]">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
                    <Bot className="w-3.5 h-3.5 text-[#d97757]" />
                  </div>
                  <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">AI Concierge</span>
                </div>
                <button
                  onClick={() => setAiPanelOpen(false)}
                  className="w-7 h-7 rounded-lg text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] flex items-center justify-center transition-all duration-150"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="max-h-[500px] overflow-y-auto p-4 space-y-3">
                {aiHistory.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center gap-3">
                    <MessageSquare className="w-8 h-8 text-[#7c7269]/30 dark:text-[#8a8278]/30" />
                    <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed max-w-[180px]">
                      Ask anything about {location || 'nearby places'}
                    </p>
                  </div>
                ) : aiHistory.map((msg, i) => (
                  <div key={i} className="space-y-2">
                    <div
                      className={cn(
                        'px-3.5 py-2.5 rounded-xl text-[12px] leading-relaxed',
                        msg.role === 'user'
                          ? 'bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816] ml-6 rounded-br-sm'
                          : 'bg-[#faf8f0] dark:bg-[#141312] text-[#1a1816] dark:text-[#f0ede6] border border-black/[0.06] dark:border-white/[0.05] mr-6 rounded-bl-sm shadow-sm'
                      )}
                    >
                      <div className="markdown-content prose dark:prose-invert prose-sm max-w-none">
                        <ReactMarkdown>{msg.text}</ReactMarkdown>
                      </div>
                    </div>
                    {msg.role === 'ai' && msg.suggestions && i === aiHistory.length - 1 && (
                      <div className="flex flex-wrap gap-1.5 ml-2 mr-6 pb-2">
                        {msg.suggestions.map((s, si) => (
                          <button
                            key={si}
                            onClick={() => handleAiAsk(s)}
                            className="px-2.5 py-1 rounded-lg text-[10px] font-medium text-[#7c7269] dark:text-[#8a8278] bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150"
                          >
                            {s}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {aiLoading && (
                  <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.06] dark:border-white/[0.05] mr-6">
                    {[0, 150, 300].map(d => (
                      <span key={d} className="w-2 h-2 rounded-full bg-[#d97757]/60 animate-bounce" style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                )}
              </div>

              {aiHistory.length === 0 && (
                <div className="px-4 pb-3 flex flex-wrap gap-1.5">
                  {quickQueries.map((q, i) => (
                    <button
                      key={i}
                      onClick={() => { setAiQuery(q); }}
                      className="px-2.5 py-1 rounded-lg text-[10px] font-medium text-[#7c7269] dark:text-[#8a8278] bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.07] dark:border-white/[0.06] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}

              <div className="px-4 pb-4 border-t border-black/[0.06] dark:border-white/[0.05] pt-3 flex gap-2">
                <input
                  placeholder="Ask about a place…"
                  value={aiQuery}
                  onChange={e => setAiQuery(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && handleAiAsk()}
                  className={cn(inputCls, 'flex-1')}
                />
                <button
                  onClick={() => handleAiAsk()}
                  disabled={aiLoading || !aiQuery.trim()}
                  className={cn(
                    'w-10 h-10 rounded-lg flex items-center justify-center shrink-0',
                    'bg-[#d97757] text-white',
                    'shadow-[0_2px_8px_rgba(217,119,87,0.30)]',
                    'hover:shadow-[0_4px_14px_rgba(217,119,87,0.40)] hover:-translate-y-px',
                    'disabled:opacity-40 disabled:pointer-events-none',
                    'transition-all duration-150'
                  )}
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default NearbyExplore;