import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  Cloud, Sun, Droplets, Wind, Thermometer,
  AlertTriangle, CloudRain, Eye, Calendar,
  CloudLightning, Snowflake, Search, MapPin, Loader2
} from 'lucide-react';
import api from '../api';
import { cn } from "@/lib/utils";

/* ── Shared tokens ── */
const inputCls = cn(
  'w-full h-10 px-3.5 rounded-lg text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
  'transition-all duration-150'
);

const SectionHeader = ({ icon: Icon, label }) => (
  <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
    <Icon className="w-3.5 h-3.5 text-[#d97757]" />
    <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
      {label}
    </span>
  </div>
);

/* ── Weather icon helpers ── */
const getWeatherIcon = (desc, size = 'lg') => {
  const cls = size === 'lg' ? 'w-12 h-12' : 'w-7 h-7';
  if (!desc) return <Sun className={cn(cls, 'text-[#d97757]')} />;
  const d = desc.toLowerCase();
  if (d.includes('thunder')) return <CloudLightning className={cn(cls, 'text-amber-400')} />;
  if (d.includes('snow'))    return <Snowflake      className={cn(cls, 'text-blue-300')}  />;
  if (d.includes('rain') || d.includes('drizzle')) return <CloudRain className={cn(cls, 'text-blue-400')} />;
  if (d.includes('cloud'))   return <Cloud          className={cn(cls, 'text-[#7c7269]')} />;
  return <Sun className={cn(cls, 'text-[#d97757]')} />;
};

const getWeatherBg = (desc) => {
  if (!desc) return 'bg-[#d97757]/5 border-[#d97757]/15';
  const d = desc.toLowerCase();
  if (d.includes('thunder')) return 'bg-amber-500/5   border-amber-500/15';
  if (d.includes('snow'))    return 'bg-blue-300/5    border-blue-300/15';
  if (d.includes('rain') || d.includes('drizzle')) return 'bg-blue-500/5 border-blue-500/15';
  if (d.includes('cloud'))   return 'bg-[#7c7269]/5   border-[#7c7269]/15';
  return 'bg-[#d97757]/5 border-[#d97757]/15';
};

/* ── Stat pill ── */
const StatPill = ({ icon: Icon, label, value, iconColor }) => (
  <div className="flex flex-col items-center gap-1.5 px-4 py-3 rounded-xl bg-white/60 dark:bg-[#1c1b18]/60 border border-black/[0.06] dark:border-white/[0.05] backdrop-blur-sm min-w-[80px]">
    <Icon className={cn('w-4 h-4', iconColor)} />
    <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">{label}</p>
    <p className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{value}</p>
  </div>
);

/* ════════════════════════════════════════════
   WEATHER DASHBOARD
════════════════════════════════════════════ */
const WeatherDashboard = () => {
  const { id: tripId } = useParams();
  const [location, setLocation] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [weather, setWeather]   = useState(null);
  const [forecast, setForecast] = useState([]);
  const [alerts, setAlerts]     = useState([]);
  const [loading, setLoading]   = useState(false);
  const [sessionLoading, setSessionLoading] = useState(false);

  useEffect(() => {
    if (tripId) {
      fetchTripAndWeather();
      fetchAlerts();
    }
  }, [tripId]);

  // Handle location suggestions
  useEffect(() => {
    if (location.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.post('/ai/location/search', { query: location });
        setSuggestions(data || []);
      } catch (err) {
        console.error('Suggestion error:', err);
      }
    }, 400);
    return () => clearTimeout(timer);
  }, [location]);

  const fetchTripAndWeather = async () => {
    setSessionLoading(true);
    try {
      const { data } = await api.get(`/trip/${tripId}`);
      if (data.trip && data.trip.destination) {
        const cityOnly = data.trip.destination.split(',')[0].trim();
        setLocation(cityOnly);
        
        // Pass lat/lon if available in the trip record for pinpoint accuracy
        performWeatherFetch(cityOnly, data.trip.lat, data.trip.lon);
      }
    } catch (err) {
      console.error('Trip fetch error:', err);
    } finally {
      setSessionLoading(false);
    }
  };

  const fetchWeather = async () => {
    if (!location) return;
    performWeatherFetch(location);
  };

  const performWeatherFetch = async (loc, lat = null, lon = null) => {
    setLoading(true);
    setShowSuggestions(false);
    try {
      const queryParams = (lat && lon) ? `?lat=${lat}&lon=${lon}` : '';
      const [weatherRes, forecastRes] = await Promise.all([
        api.get(`/weather/${encodeURIComponent(loc)}${queryParams}`),
        api.get(`/weather/forecast/${encodeURIComponent(loc)}${queryParams}`),
      ]);
      setWeather(weatherRes.data);
      setForecast(forecastRes.data.forecast || []);
    } catch (err) {
      console.error('Weather error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchAlerts = async () => {
    try {
      const { data } = await api.get(`/weather/alerts/${tripId}`);
      setAlerts(data.alerts || []);
    } catch {}
  };

  const severityConfig = {
    low:      { border: 'border-blue-500/25',   bg: 'bg-blue-500/[0.04]',   badge: 'bg-blue-500/10 text-blue-500',   icon: 'text-blue-400'   },
    medium:   { border: 'border-amber-500/25',  bg: 'bg-amber-500/[0.04]',  badge: 'bg-amber-500/10 text-amber-500', icon: 'text-amber-400'  },
    high:     { border: 'border-orange-500/25', bg: 'bg-orange-500/[0.04]', badge: 'bg-orange-500/10 text-orange-500', icon: 'text-orange-400' },
    critical: { border: 'border-red-500/25',    bg: 'bg-red-500/[0.04]',    badge: 'bg-red-500/10 text-red-500',     icon: 'text-red-500'    },
  };

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
      {sessionLoading && (
        <div className="fixed inset-0 z-[100] bg-[#fffdf5]/80 dark:bg-[#121110]/80 backdrop-blur-sm flex flex-col items-center justify-center">
          <Loader2 className="w-10 h-10 text-[#d97757] animate-spin mb-4" />
          <p className="text-[14px] font-medium text-[#7c7269] dark:text-[#8a8278]">Setting up your weather view...</p>
        </div>
      )}

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
            <Cloud className="w-4 h-4 text-[#d97757]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Weather & Alerts
          </h1>
        </div>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
          Real-time weather updates and travel advisories for your trip.
        </p>
      </div>

      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
        <SectionHeader icon={Search} label="Search location" />
        <div className="p-5 flex gap-3 flex-col sm:flex-row">
          <div className="relative flex-1">
            <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
            <input
              placeholder="e.g. Goa, Mumbai, Paris…"
              className={cn(inputCls, 'pl-9')}
              value={location}
              onChange={e => {
                setLocation(e.target.value);
                setShowSuggestions(true);
              }}
              onFocus={() => setShowSuggestions(true)}
              onKeyDown={e => e.key === 'Enter' && fetchWeather()}
            />

            {/* Suggestions dropdown */}
            {showSuggestions && suggestions.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 z-[60] rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#1a1916] shadow-2xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200">
                <div className="py-1">
                  {suggestions.map((s, i) => (
                    <button
                      key={i}
                      onClick={() => {
                        const name = typeof s === 'string' ? s : (s.name || s.display_name);
                        setLocation(name);
                        setShowSuggestions(false);
                        performWeatherFetch(name, s.lat, s.lon);
                      }}
                      className="w-full px-4 py-2.5 text-left text-[13px] hover:bg-black/[0.03] dark:hover:bg-white/[0.03] transition-colors flex items-center gap-3 border-b border-black/[0.03] dark:border-white/[0.03] last:border-0"
                    >
                      <MapPin className="w-3.5 h-3.5 text-[#d97757]" />
                      <span className="truncate text-[#1a1816] dark:text-[#f0ede6] font-medium">{typeof s === 'string' ? s : (s.display_name || s.name)}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <button
            onClick={fetchWeather}
            disabled={loading || !location}
            className="px-6 h-10 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.28)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.38)] hover:-translate-y-px active:translate-y-0 disabled:opacity-50 disabled:pointer-events-none transition-all duration-150 flex items-center justify-center gap-2 shrink-0"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Cloud className="w-4 h-4" />}
            {loading ? 'Fetching…' : 'Get Weather'}
          </button>
        </div>
      </div>

      {/* ── Current weather ── */}
      {weather && (
        <div className={cn(
          'rounded-2xl border overflow-hidden',
          getWeatherBg(weather.description)
        )}>
          <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
            <Cloud className="w-3.5 h-3.5 text-[#d97757]" />
            <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
              Current conditions
            </span>
          </div>

          <div className="p-6">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              {/* Temp + icon */}
              <div className="flex items-center gap-5">
                <div className="w-20 h-20 rounded-2xl bg-white/60 dark:bg-[#1c1b18]/60 border border-black/[0.06] dark:border-white/[0.05] flex items-center justify-center backdrop-blur-sm shrink-0">
                  {getWeatherIcon(weather.description)}
                </div>
                <div>
                  <p className="text-[42px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-none tracking-tight">
                    {weather.temperature}°C
                  </p>
                  <p className="text-[14px] text-[#7c7269] dark:text-[#8a8278] capitalize mt-1">{weather.description}</p>
                  <div className="flex items-center gap-1.5 mt-1">
                    <MapPin className="w-3 h-3 text-[#d97757]" />
                    <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">
                      {weather.location}{weather.country ? `, ${weather.country}` : ''}
                    </p>
                  </div>
                </div>
              </div>

              {/* Stat pills */}
              <div className="flex flex-wrap gap-2">
                <StatPill icon={Thermometer} label="Feels like"  value={`${weather.feels_like}°C`}  iconColor="text-[#d97757]"       />
                <StatPill icon={Droplets}    label="Humidity"    value={`${weather.humidity}%`}      iconColor="text-blue-400"         />
                <StatPill icon={Wind}        label="Wind"        value={`${weather.wind_speed} m/s`} iconColor="text-cyan-400"         />
                <StatPill
                  icon={Eye}
                  label="Visibility"
                  value={weather.visibility ? `${(weather.visibility / 1000).toFixed(1)} km` : 'Good'}
                  iconColor="text-[#7c7269] dark:text-[#8a8278]"
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── 5-day forecast ── */}
      {forecast.length > 0 && (
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
          <SectionHeader icon={Calendar} label="5-day forecast" />
          <div className="p-4 grid grid-cols-2 md:grid-cols-5 gap-3">
            {forecast.map((day, i) => (
              <div
                key={i}
                className="flex flex-col items-center gap-2.5 p-4 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] hover:border-[#d97757]/25 hover:shadow-[0_2px_12px_rgba(217,119,87,0.07)] transition-all duration-150"
              >
                <p className="text-[11px] font-semibold text-[#1a1816] dark:text-[#f0ede6] text-center">
                  {new Date(day.date).toLocaleDateString('en-US', { weekday: 'short' })}
                </p>
                <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">
                  {new Date(day.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                </p>

                <div className="py-1">
                  {getWeatherIcon(day.description, 'sm')}
                </div>

                <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] capitalize text-center leading-tight">
                  {day.description}
                </p>

                <div className="flex items-center gap-1.5 text-[12px] font-semibold">
                  <span className="text-blue-400">{day.temp_min}°</span>
                  <span className="text-[#7c7269]/40 dark:text-[#8a8278]/40">/</span>
                  <span className="text-[#d97757]">{day.temp_max}°</span>
                </div>

                <div className="flex items-center gap-2.5 text-[10px] text-[#7c7269] dark:text-[#8a8278]">
                  <span className="flex items-center gap-0.5">
                    <Droplets className="w-2.5 h-2.5 text-blue-400" />
                    {day.humidity}%
                  </span>
                  <span className="flex items-center gap-0.5">
                    <Wind className="w-2.5 h-2.5 text-cyan-400" />
                    {day.wind_speed}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── Travel alerts ── */}
      {alerts.length > 0 && (
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
          <SectionHeader icon={AlertTriangle} label="Travel alerts" />
          <div className="p-4 space-y-2.5">
            {alerts.map(a => {
              const cfg = severityConfig[a.severity] || severityConfig.medium;
              return (
                <div
                  key={a.alert_id}
                  className={cn(
                    'flex items-start gap-3.5 p-4 rounded-xl border',
                    cfg.border, cfg.bg
                  )}
                >
                  <AlertTriangle className={cn('w-4 h-4 mt-0.5 shrink-0', cfg.icon)} />
                  <div className="flex-1 min-w-0">
                    <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-0.5">
                      {a.title}
                    </p>
                    <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                      {a.description}
                    </p>
                  </div>
                  <span className={cn(
                    'text-[10px] font-semibold px-2.5 py-1 rounded-lg capitalize shrink-0',
                    cfg.badge
                  )}>
                    {a.severity}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default WeatherDashboard;