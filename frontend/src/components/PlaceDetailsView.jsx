import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X, Navigation, MapPin, Globe, Timer, Activity,
  Loader2, Sparkles, Navigation2, Route,
  ChevronRight, Star, AlertCircle,
  Car, Footprints, Bike, PanelLeftClose, PanelLeftOpen,
  Mountain, RotateCcw,
} from 'lucide-react';
import {
  Map, MapMarker, MarkerContent, MapControls,
  MapRoute, MarkerLabel, useMap,
} from '@/components/ui/map';
import { cn } from '@/lib/utils';
import api from '../api';
import Logo from './Logo';

// ─── Helpers ───────────────────────────────────────────────────────────────────
const fmtDuration = (s) => {
  if (!s || s <= 0) return '—';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
};
const fmtDistance = (m) => {
  if (!m || m <= 0) return '—';
  return m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(1)} km`;
};

const TRAVEL_MODES = [
  { id: 'driving', label: 'Drive', icon: Car,        osrm: 'driving' },
  { id: 'walking', label: 'Walk',  icon: Footprints,  osrm: 'foot'   },
  { id: 'cycling', label: 'Cycle', icon: Bike,        osrm: 'cycling' },
];

// ─── 3-D map controller ────────────────────────────────────────────────────────
const MapController = () => {
  const { map, isLoaded } = useMap();
  const [pitch,   setPitch]   = useState(0);
  const [bearing, setBearing] = useState(0);
  const [is3D,    setIs3D]    = useState(false);

  useEffect(() => {
    if (!map || !isLoaded) return;
    const onMove = () => {
      const p = Math.round(map.getPitch());
      const b = Math.round(map.getBearing());
      setPitch(p);
      setBearing(b);
      setIs3D(p > 5);
    };
    map.on('move', onMove);
    return () => map.off('move', onMove);
  }, [map, isLoaded]);

  const handle3D = () =>
    map?.easeTo({ pitch: 60, bearing: -20, duration: 1000 });

  const handleReset = () =>
    map?.easeTo({ pitch: 0, bearing: 0, duration: 1000 });

  if (!isLoaded) return null;

  return (
    <div className="absolute top-16 right-3 z-20 flex flex-col gap-2 items-end">
      {/* 3D / Reset toggle buttons */}
      <div className="flex gap-1.5">
        <button
          onClick={handle3D}
          title="Switch to 3D view"
          className={cn(
            'flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-medium transition-all duration-150',
            'border shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
            is3D
              ? 'bg-[#d97757] text-white border-[#d97757]/50'
              : 'bg-white dark:bg-[#1c1b18] border-black/[0.07] dark:border-white/[0.06] text-[#1a1816] dark:text-[#f0ede6] hover:border-[#d97757]/25 hover:text-[#d97757]'
          )}
        >
          <Mountain className="w-3.5 h-3.5" />
          3D
        </button>

        {is3D && (
          <button
            onClick={handleReset}
            title="Reset to top-down"
            className={cn(
              'flex items-center gap-1.5 h-8 px-3 rounded-lg text-[12px] font-medium transition-all duration-150',
              'bg-white dark:bg-[#1c1b18]',
              'border border-black/[0.07] dark:border-white/[0.06]',
              'text-[#7c7269] dark:text-[#8a8278]',
              'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
              'shadow-[0_2px_8px_rgba(0,0,0,0.08)]'
            )}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>
        )}
      </div>

      {/* Pitch / bearing readout — only shown when not flat */}
      {is3D && (
        <div className={cn(
          'px-3 py-2 rounded-xl text-[11px] font-mono leading-relaxed',
          'bg-white dark:bg-[#1c1b18]',
          'border border-black/[0.07] dark:border-white/[0.06]',
          'shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
          'text-[#7c7269] dark:text-[#8a8278]'
        )}>
          <div>Pitch&nbsp;&nbsp; {pitch}°</div>
          <div>Bearing {bearing}°</div>
        </div>
      )}
    </div>
  );
};

// ─── Tokens ────────────────────────────────────────────────────────────────────
const T = {
  bg:     'bg-[#fffdf5] dark:bg-[#121110]',
  card:   'bg-white dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06]',
  input:  'bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.09] dark:border-white/[0.08]',
  pri:    'text-[#1a1816] dark:text-[#f0ede6]',
  mut:    'text-[#7c7269] dark:text-[#8a8278]',
  div:    'border-black/[0.06] dark:border-white/[0.05]',
  accent: '#d97757',
};

// ─── Sub-components ────────────────────────────────────────────────────────────
const SectionLabel = ({ icon: Icon, children }) => (
  <div className="flex items-center gap-2 mb-3">
    <div className="w-5 h-5 rounded-md bg-[#d97757]/10 flex items-center justify-center shrink-0">
      <Icon className="w-3 h-3 text-[#d97757]" />
    </div>
    <span className={cn('text-[11px] font-semibold uppercase tracking-widest', T.mut)}>
      {children}
    </span>
  </div>
);

const StatCard = ({ icon: Icon, label, value }) => (
  <div className={cn('flex items-center gap-3 p-3.5 rounded-xl', T.card)}>
    <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
      <Icon className="w-4 h-4 text-[#d97757]" />
    </div>
    <div className="min-w-0">
      <p className={cn('text-[10px] font-medium leading-none mb-0.5', T.mut)}>{label}</p>
      <p className={cn('text-[13px] font-semibold truncate', T.pri)}>{value}</p>
    </div>
  </div>
);

const RouteOption = ({ route, index, isActive, isFastest, onClick }) => (
  <button
    onClick={onClick}
    className={cn(
      'w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-left transition-all duration-150',
      isActive
        ? 'bg-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.30)]'
        : cn(T.card, 'hover:border-[#d97757]/25', T.pri)
    )}
  >
    <div className={cn(
      'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-[11px] font-bold',
      isActive ? 'bg-white/20 text-white' : 'bg-[#d97757]/10 text-[#d97757]'
    )}>
      {index + 1}
    </div>
    <div className="flex-1 min-w-0">
      <span className="text-[13px] font-semibold">{fmtDuration(route.duration)}</span>
      <span className={cn('text-[11px] ml-2', isActive ? 'text-white/70' : T.mut)}>
        {fmtDistance(route.distance)}
      </span>
    </div>
    {isFastest && (
      <span className={cn(
        'text-[10px] font-semibold px-2 py-0.5 rounded-full shrink-0',
        isActive ? 'bg-white/20 text-white' : 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
      )}>
        Fastest
      </span>
    )}
  </button>
);

// ══════════════════════════════════════════════════════════════════════════════
// MAIN COMPONENT
// ══════════════════════════════════════════════════════════════════════════════
const PlaceDetailsView = ({ place, onClose, tripDestination }) => {
  const [details,            setDetails]            = useState(null);
  const [loading,            setLoading]            = useState(true);
  const [userLocation,       setUserLocation]       = useState(null);
  const [routes,             setRoutes]             = useState([]);
  const [selectedRouteIndex, setSelectedRouteIndex] = useState(0);
  const [routeCoords,        setRouteCoords]        = useState([]);
  const [showRoute,          setShowRoute]          = useState(false);
  const [isFetchingRoute,    setIsFetchingRoute]    = useState(false);
  const [routeError,         setRouteError]         = useState(null);
  const [travelMode,         setTravelMode]         = useState('driving');
  // sidebarOpen: desktop = panel visible; mobile = drawer visible
  const [sidebarOpen,        setSidebarOpen]        = useState(true);
  const mapRef = useRef(null);

  // ── Fetch place details ──────────────────────────────────────────────────
  useEffect(() => {
    if (!place?.name) return;
    setLoading(true);
    setDetails(null);
    (async () => {
      try {
        const res  = await api.post('/trip/place-details', { place_name: place.name });
        const data = res.data ?? {};
        data.lat   = parseFloat(data.lat)   || parseFloat(place.lat)   || 0;
        data.lon   = parseFloat(data.lon)   || parseFloat(place.lon)   || 0;
        setDetails(data);
      } catch {
        setDetails({
          name:      place.name,
          lat:       parseFloat(place.lat) || 0,
          lon:       parseFloat(place.lon) || 0,
          summary:   'Details currently unavailable for this location.',
          image_url: place.image || '',
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [place?.name]);

  // ── Geolocation ──────────────────────────────────────────────────────────
  useEffect(() => {
    if (!('geolocation' in navigator)) return;
    navigator.geolocation.getCurrentPosition(
      p => setUserLocation([p.coords.longitude, p.coords.latitude]),
      ()  => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }, []);

  // ── Fit map to active route ───────────────────────────────────────────────
  useEffect(() => {
    if (!showRoute || !routes[selectedRouteIndex] || !mapRef.current) return;
    const coords = routes[selectedRouteIndex].coordinates;
    if (coords.length < 2) return;
    const b = coords.reduce(
      (a, [lng, lat]) => [
        [Math.min(a[0][0], lng), Math.min(a[0][1], lat)],
        [Math.max(a[1][0], lng), Math.max(a[1][1], lat)],
      ],
      [[coords[0][0], coords[0][1]], [coords[0][0], coords[0][1]]]
    );
    mapRef.current.fitBounds(b, { padding: 80, duration: 1000 });
  }, [showRoute, routes, selectedRouteIndex]);

  // ── Core route fetcher ────────────────────────────────────────────────────
  // Accepts explicit mode so it can be called immediately on tab switch
  const fetchRoute = useCallback(async (mode) => {
    if (!details) return;
    const origin = userLocation ?? (Array.isArray(tripDestination) ? tripDestination : null);
    const dest   = [details.lon, details.lat];
    if (!origin || !dest[0]) {
      setRouteError('Could not determine a starting point. Allow location access and try again.');
      return;
    }

    // Reset state before fetch
    setRouteError(null);
    setShowRoute(false);
    setRoutes([]);
    setRouteCoords([]);
    setIsFetchingRoute(true);

    const profile = TRAVEL_MODES.find(m => m.id === mode)?.osrm ?? 'driving';
    try {
      const res  = await fetch(
        `https://router.project-osrm.org/route/v1/${profile}` +
        `/${origin[0]},${origin[1]};${dest[0]},${dest[1]}` +
        `?overview=full&geometries=geojson&alternatives=true`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();

      if (data.code === 'Ok' && data.routes?.length > 0) {
        setRoutes(data.routes.map(r => ({
          coordinates: r.geometry.coordinates,
          duration:    r.duration,   // seconds — fmtDuration handles this
          distance:    r.distance,   // metres
        })));
        setSelectedRouteIndex(0);
        setShowRoute(true);
      } else {
        setRouteCoords([origin, dest]);
        setShowRoute(true);
        setRouteError('No road route found — showing straight-line estimate.');
      }
    } catch {
      setRouteCoords([origin, dest]);
      setShowRoute(true);
      setRouteError('Routing service unavailable — showing straight-line estimate.');
    } finally {
      setIsFetchingRoute(false);
    }
  }, [details, userLocation, tripDestination]);

  // ── Mode change: if route already shown → immediately recalculate ─────────
  const handleModeChange = (newMode) => {
    setTravelMode(newMode);
    if (showRoute || isFetchingRoute) {
      fetchRoute(newMode);
    }
    // If user hasn't pressed Directions yet, just stage the mode
  };

  const hasOrigin = !!(userLocation || Array.isArray(tripDestination));

  // Selected route draws last (on top)
  const sortedRoutes = [...routes]
    .map((r, i) => ({ route: r, idx: i }))
    .sort((a, b) => (a.idx === selectedRouteIndex ? 1 : b.idx === selectedRouteIndex ? -1 : 0));

  if (!place) return null;

  // ── Sidebar content (shared desktop + mobile drawer) ─────────────────────
  const SidebarContent = () => (
    <div className={cn('flex flex-col h-full overflow-hidden', T.bg)}>

      {/* Hero image */}
      <div className="relative h-48 sm:h-52 shrink-0 overflow-hidden">
        {details?.image_url || place.image ? (
          <img
            src={details?.image_url || place.image}
            alt={place.name}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className={cn('w-full h-full flex items-center justify-center', T.input)}>
            <MapPin className="w-14 h-14 text-[#d97757]/15" />
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
        <div className="absolute bottom-0 left-0 right-0 p-4">
          <h2 className="text-[19px] font-bold text-white leading-snug tracking-tight line-clamp-2">
            {place.name || place.place_name || 'Location Details'}
          </h2>
          {(place.location || place.address) && (
            <p className="text-white/65 text-[11px] mt-1 flex items-center gap-1.5">
              <MapPin className="w-3 h-3 shrink-0" />
              <span className="line-clamp-1">{place.location || place.address}</span>
            </p>
          )}
        </div>
      </div>

      {/* Scrollable body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {loading ? (
          <div className="flex flex-col items-center gap-4 py-14">
            <div className="w-9 h-9 rounded-full border-[3px] border-[#d97757]/20 border-t-[#d97757] animate-spin" />
            <p className={cn('text-[13px] animate-pulse', T.mut)}>Loading details…</p>
            <div className="w-full space-y-2.5">
              {[100, 80, 92].map((w, i) => (
                <div key={i}
                  className="h-3 rounded-lg bg-black/[0.05] dark:bg-white/[0.05] animate-pulse"
                  style={{ width: `${w}%` }}
                />
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* ── Directions button ── */}
            <button
              onClick={() => fetchRoute(travelMode)}
              disabled={isFetchingRoute || !hasOrigin}
              className={cn(
                'w-full flex items-center justify-center gap-2 h-11 rounded-xl',
                'text-[13px] font-semibold text-white bg-[#d97757]',
                'shadow-[0_2px_12px_rgba(217,119,87,0.30)]',
                'hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0',
                'disabled:opacity-50 disabled:pointer-events-none transition-all duration-150'
              )}
            >
              {isFetchingRoute
                ? <><Loader2 className="w-4 h-4 animate-spin" />Calculating…</>
                : <><Navigation className="w-4 h-4" />{showRoute ? 'Recalculate route' : 'Get directions'}</>
              }
            </button>

            {/* ── Travel mode selector ── */}
            <div className={cn('flex items-center gap-1 p-1 rounded-xl', T.input)}>
              {TRAVEL_MODES.map(m => (
                <button
                  key={m.id}
                  onClick={() => handleModeChange(m.id)}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-1.5 py-2 rounded-lg',
                    'text-[12px] font-medium transition-all duration-150',
                    travelMode === m.id
                      ? 'bg-[#d97757] text-white shadow-[0_1px_4px_rgba(217,119,87,0.30)]'
                      : cn(T.mut, 'hover:text-[#1a1816] dark:hover:text-[#f0ede6]')
                  )}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              ))}
            </div>

            {/* Route error */}
            {routeError && (
              <div className="flex items-start gap-2.5 px-3.5 py-3 rounded-xl bg-amber-500/10 border border-amber-500/20">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <p className="text-[12px] text-amber-600 dark:text-amber-400 leading-snug">
                  {routeError}
                </p>
              </div>
            )}

            {/* Route options */}
            {showRoute && routes.length > 0 && (
              <div>
                <SectionLabel icon={Route}>Route options</SectionLabel>
                <div className="space-y-2">
                  {routes.map((r, i) => (
                    <RouteOption
                      key={i}
                      route={r}
                      index={i}
                      isActive={i === selectedRouteIndex}
                      isFastest={i === 0}
                      onClick={() => setSelectedRouteIndex(i)}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* AI summary */}
            {details?.summary && (
              <div>
                <SectionLabel icon={Sparkles}>About this place</SectionLabel>
                <div className={cn('p-3.5 rounded-xl', T.input)}>
                  <p className={cn('text-[13px] leading-relaxed', T.mut)}>
                    {details.summary}
                  </p>
                </div>
              </div>
            )}

            {/* Stats */}
            {(place.duration || place.category || place.cost > 0 || details?.rating) && (
              <div>
                <SectionLabel icon={Activity}>Details</SectionLabel>
                <div className="grid grid-cols-2 gap-2">
                  {place.duration  && <StatCard icon={Timer}         label="Duration"  value={place.duration} />}
                  {place.category  && <StatCard icon={Activity}      label="Category"  value={place.category} />}
                  {place.cost > 0  && <StatCard icon={ChevronRight}  label="Est. cost" value={`₹${place.cost}`} />}
                  {details?.rating && <StatCard icon={Star}          label="Rating"    value={`${details.rating}/5`} />}
                </div>
              </div>
            )}

            {/* Location */}
            {place.location && (
              <div>
                <SectionLabel icon={Navigation2}>Location</SectionLabel>
                <div className={cn('flex items-start gap-3 p-3.5 rounded-xl', T.card)}>
                  <MapPin className="w-4 h-4 text-[#d97757] mt-0.5 shrink-0" />
                  <p className={cn('text-[13px] leading-snug', T.pri)}>{place.location}</p>
                </div>
              </div>
            )}

            {/* Wiki */}
            {details?.wiki_url && (
              <button
                onClick={() => window.open(details.wiki_url, '_blank')}
                className={cn(
                  'w-full flex items-center justify-between px-4 py-3 rounded-xl',
                  'text-[13px] font-medium group transition-all duration-150',
                  T.card, 'hover:border-[#d97757]/25'
                )}
              >
                <div className="flex items-center gap-2.5">
                  <Globe className="w-4 h-4 text-[#d97757]" />
                  <span className={T.pri}>Wikipedia</span>
                </div>
                <ChevronRight className={cn('w-4 h-4 group-hover:translate-x-0.5 transition-transform', T.mut)} />
              </button>
            )}

            {/* Coords */}
            {(details?.lat || details?.lon) && (
              <p className={cn('text-[11px] font-mono pb-1', T.mut)}>
                {details.lat?.toFixed(5)}, {details.lon?.toFixed(5)}
              </p>
            )}
          </>
        )}
      </div>
    </div>
  );

  // ─────────────────────────────────────────────────────────────────────────
  // RENDER
  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className={cn('fixed inset-0 z-[200] flex overflow-hidden', T.bg)}>

      {/* ════════════════════════════════════════════════════
          DESKTOP SIDEBAR  (md+)
          Slides in/out — does NOT close the page
      ════════════════════════════════════════════════════ */}
      <div className={cn(
        'hidden md:flex flex-col shrink-0 h-full',
        `border-r border-${T.div}`,
        T.bg,
        'transition-[width] duration-300 ease-in-out overflow-hidden',
        sidebarOpen ? 'w-[360px] lg:w-[400px]' : 'w-0'
      )}>
        {/* Sidebar header */}
        <div className={cn(
          'h-14 flex items-center justify-between px-4 shrink-0',
          'border-b', T.bg,
          `border-${T.div}`
        )}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
              <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
            </div>
            <span className={cn('text-[14px] font-semibold truncate whitespace-nowrap', T.pri)}>
              Place details
            </span>
          </div>
          {/* COLLAPSE sidebar only — not close page */}
          <button
            onClick={() => setSidebarOpen(false)}
            title="Collapse panel"
            className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center shrink-0',
              T.mut,
              'hover:bg-black/[0.05] dark:hover:bg-white/[0.05]',
              'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
              'transition-all duration-150'
            )}
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <SidebarContent />
        </div>
      </div>

      {/* ════════════════════════════════════════════════════
          MAP AREA  (always full height, fills remaining space)
      ════════════════════════════════════════════════════ */}
      <div className="flex-1 relative h-full overflow-hidden">

        {/* ── Floating top bar ── */}
        <div className="absolute top-0 left-0 right-0 h-14 z-30 flex items-center gap-2 px-3 pointer-events-none">

          {/* Desktop: re-open collapsed sidebar */}
          {!sidebarOpen && (
            <button
              onClick={() => setSidebarOpen(true)}
              title="Show details"
              className={cn(
                'hidden md:flex items-center gap-2 h-9 px-3.5 rounded-xl pointer-events-auto',
                'bg-white dark:bg-[#1c1b18]',
                'border border-black/[0.07] dark:border-white/[0.06]',
                'text-[13px] font-medium',
                T.pri,
                'shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
                'hover:border-[#d97757]/25 hover:text-[#d97757]',
                'transition-all duration-150'
              )}
            >
              <PanelLeftOpen className="w-4 h-4 text-[#d97757]" />
              Details
            </button>
          )}

          {/* Mobile: open drawer pill */}
          <button
            onClick={() => setSidebarOpen(true)}
            className={cn(
              'md:hidden flex items-center gap-2 h-9 px-3.5 rounded-xl pointer-events-auto',
              'bg-white dark:bg-[#1c1b18]',
              'border border-black/[0.07] dark:border-white/[0.06]',
              'text-[13px] font-medium',
              T.pri,
              'shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
              'transition-all duration-150',
              sidebarOpen && 'opacity-0 pointer-events-none'
            )}
          >
            <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
            <span className="max-w-[140px] truncate">{place.name}</span>
            <ChevronRight className="w-3.5 h-3.5 text-[#d97757]" />
          </button>

          {/* ── Close ENTIRE PAGE — always right ── */}
          <button
            onClick={onClose}
            title="Close"
            className={cn(
              'ml-auto w-9 h-9 rounded-xl flex items-center justify-center pointer-events-auto',
              'bg-white dark:bg-[#1c1b18]',
              'border border-black/[0.07] dark:border-white/[0.06]',
              T.mut,
              'hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-500 hover:border-red-500/20',
              'shadow-[0_2px_8px_rgba(0,0,0,0.08)]',
              'group transition-all duration-150'
            )}
          >
            <X className="w-4 h-4 group-hover:rotate-90 transition-transform duration-200" />
          </button>
        </div>

        {/* ── Map ── */}
        <div className="absolute inset-0 z-10">
          {details ? (
            <Map
              ref={mapRef}
              key={`${details.lon}-${details.lat}`}
              viewport={{ center: [details.lon, details.lat], zoom: 14, pitch: 28 }}
            >
              <MapControls showLocate showZoom showFullscreen position="bottom-right" className="mb-8 mr-4" />

              {/* 3D view controller */}
              <MapController />

              {/* Destination marker */}
              <MapMarker longitude={details.lon} latitude={details.lat}>
                <MarkerContent>
                  <div className="flex flex-col items-center gap-1">
                    <div className="w-11 h-11 bg-[#d97757] rounded-[18px] flex items-center justify-center border-[3px] border-white dark:border-[#1c1b18] shadow-[0_6px_20px_rgba(217,119,87,0.40)]">
                      <MapPin className="w-5 h-5 text-white" />
                    </div>
                    <MarkerLabel
                      position="bottom"
                      className={cn(
                        'text-[11px] font-semibold bg-white dark:bg-[#1c1b18] px-2 py-0.5',
                        'rounded-lg mt-1 max-w-[130px] text-center leading-tight',
                        'border border-black/[0.07] dark:border-white/[0.06] shadow-sm',
                        T.pri
                      )}
                    >
                      {place.name}
                    </MarkerLabel>
                  </div>
                </MarkerContent>
              </MapMarker>

              {/* Origin marker */}
              {showRoute && (() => {
                const origin = userLocation ?? (Array.isArray(tripDestination) ? tripDestination : null);
                if (!origin) return null;
                return (
                  <MapMarker longitude={origin[0]} latitude={origin[1]}>
                    <MarkerContent>
                      <div className="flex flex-col items-center gap-1">
                        <div className="relative">
                          <div className="absolute inset-0 w-5 h-5 bg-emerald-500/25 rounded-full animate-ping" />
                          <div className="relative w-5 h-5 bg-emerald-500 rounded-full border-[3px] border-white shadow-[0_4px_12px_rgba(16,185,129,0.35)]" />
                        </div>
                        <MarkerLabel
                          position="top"
                          className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-400 bg-white dark:bg-[#1c1b18] px-1.5 py-0.5 rounded-md border border-black/[0.07] shadow-sm mb-1"
                        >
                          {userLocation ? 'You' : 'Start'}
                        </MarkerLabel>
                      </div>
                    </MarkerContent>
                  </MapMarker>
                );
              })()}

              {/* Route lines */}
              {showRoute && routes.length > 0
                ? sortedRoutes.map(({ route, idx }) => {
                    const active = idx === selectedRouteIndex;
                    return (
                      <MapRoute
                        key={`route-${idx}-${active}`}
                        id={`route-layer-${idx}`}
                        coordinates={route.coordinates}
                        color={active ? '#d97757' : '#b0a99e'}
                        width={active ? 5 : 3}
                        opacity={active ? 1 : 0.5}
                        onClick={() => setSelectedRouteIndex(idx)}
                      />
                    );
                  })
                : showRoute && routeCoords.length >= 2 && (
                  <MapRoute id="fallback" coordinates={routeCoords} color="#d97757" width={5} opacity={1} />
                )}
            </Map>
          ) : (
            <div className={cn('w-full h-full flex items-center justify-center', T.input)}>
              <div className="flex flex-col items-center gap-3">
                <div className="w-9 h-9 rounded-full border-[3px] border-[#d97757]/20 border-t-[#d97757] animate-spin" />
                <p className={cn('text-[13px]', T.mut)}>Loading map…</p>
              </div>
            </div>
          )}

          {/* Route summary chip */}
          {showRoute && routes[selectedRouteIndex] && !isFetchingRoute && (
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 z-20 pointer-events-none animate-in fade-in slide-in-from-bottom-2 duration-300">
              <div className="flex items-center gap-3 px-4 py-2.5 rounded-full bg-white dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06] shadow-[0_4px_16px_rgba(0,0,0,0.10)] whitespace-nowrap">
                {(() => {
                  const MIcon = TRAVEL_MODES.find(m => m.id === travelMode)?.icon;
                  return MIcon ? <MIcon className="w-3.5 h-3.5 text-[#d97757]" /> : null;
                })()}
                <span className={cn('text-[13px] font-semibold', T.pri)}>
                  {fmtDuration(routes[selectedRouteIndex].duration)}
                </span>
                <span className="w-1 h-1 rounded-full bg-[#7c7269]/40" />
                <span className={cn('text-[13px]', T.mut)}>
                  {fmtDistance(routes[selectedRouteIndex].distance)}
                </span>
              </div>
            </div>
          )}

          {/* Route loading overlay */}
          {isFetchingRoute && (
            <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#fffdf5]/50 dark:bg-[#121110]/50 backdrop-blur-[2px]">
              <div className={cn('flex flex-col items-center gap-3 px-6 py-5 rounded-2xl shadow-sm', T.card, T.bg)}>
                <div className="w-8 h-8 rounded-full border-[3px] border-[#d97757]/20 border-t-[#d97757] animate-spin" />
                <p className={cn('text-[13px] font-medium', T.mut)}>Calculating route…</p>
              </div>
            </div>
          )}

          {/* No-origin notice */}
          {!hasOrigin && !showRoute && !loading && (
            <div className="absolute top-16 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
              <div className="flex items-center gap-2 px-3.5 py-2 rounded-full bg-white dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06] shadow-sm text-[12px] whitespace-nowrap">
                <AlertCircle className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                <span className={T.mut}>Allow location to enable directions</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════
          MOBILE DRAWER  (slide-over from left, map stays visible)
          Uses native CSS transform — no shadcn Sheet dependency
      ════════════════════════════════════════════════════ */}
      {/* Scrim — tapping closes drawer, NOT the page */}
      <div
        className={cn(
          'md:hidden fixed inset-0 z-[40] bg-black/25 backdrop-blur-[2px]',
          'transition-opacity duration-250',
          sidebarOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        )}
        onClick={() => setSidebarOpen(false)}
      />

      {/* Drawer panel */}
      <div
        className={cn(
          'md:hidden fixed left-0 top-0 bottom-0 z-[50]',
          'w-[84vw] max-w-[360px] flex flex-col',
          T.bg,
          'border-r border-black/[0.07] dark:border-white/[0.06]',
          'shadow-[4px_0_32px_rgba(0,0,0,0.14)]',
          'transition-transform duration-300 ease-in-out',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Drawer header — close button ONLY closes drawer */}
        <div className={cn(
          'h-14 flex items-center justify-between px-4 shrink-0',
          'border-b border-black/[0.06] dark:border-white/[0.05]'
        )}>
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
              <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
            </div>
            <span className={cn('text-[14px] font-semibold', T.pri)}>Place details</span>
          </div>
          {/* Close DRAWER only */}
          <button
            onClick={() => setSidebarOpen(false)}
            className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center',
              T.mut,
              'hover:bg-black/[0.05] dark:hover:bg-white/[0.05]',
              'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
              'transition-all duration-150'
            )}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          <SidebarContent />
        </div>
      </div>

    </div>
  );
};

export default PlaceDetailsView;