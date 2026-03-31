import React, { useState, useEffect } from 'react';
import {
  BarChart3, TrendingUp, MapPin, Lightbulb, DollarSign,
  Calendar, Globe, Plane, Package, Sparkles, RefreshCw
} from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  PieChart, Pie, Cell
} from 'recharts';
import api from '../api';
import { cn } from "@/lib/utils";

/* ── Brand palette ── */
const ACCENT   = '#d97757';
const CHART_COLORS = [
  '#d97757', '#c46140', '#e8a98e', '#1a1816', '#7c7269', '#b5aea6'
];

/* ── Custom tooltip ── */
const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="px-3 py-2 rounded-lg bg-[#1a1816] dark:bg-[#f0ede6] border border-white/10 dark:border-black/10 shadow-xl">
      {label && <p className="text-[10px] font-semibold text-white/60 dark:text-[#1a1816]/60 mb-1">{label}</p>}
      {payload.map((p, i) => (
        <p key={i} className="text-[12px] font-bold text-white dark:text-[#1a1816]">
          {p.name && <span className="text-white/50 dark:text-[#1a1816]/50 mr-1.5">{p.name}</span>}
          ₹{Number(p.value).toLocaleString()}
        </p>
      ))}
    </div>
  );
};

/* ── Stat card ── */
const StatCard = ({ label, value, icon: Icon }) => (
  <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] p-5 flex items-start justify-between gap-3">
    <div>
      <p className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] mb-2">{label}</p>
      <p className="text-[26px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-none">{value}</p>
    </div>
    <div className="w-9 h-9 rounded-xl bg-[#d97757]/10 flex items-center justify-center shrink-0">
      <Icon className="w-4 h-4 text-[#d97757]" />
    </div>
  </div>
);

/* ── Section header ── */
const SectionHeader = ({ icon: Icon, label }) => (
  <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
    <Icon className="w-3.5 h-3.5 text-[#d97757]" />
    <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
      {label}
    </span>
  </div>
);

/* ════════════════════════════════════════════
   ANALYTICS
════════════════════════════════════════════ */
const Analytics = () => {
  const [overview, setOverview]         = useState(null);
  const [spending, setSpending]         = useState(null);
  const [destinations, setDestinations] = useState([]);
  const [suggestions, setSuggestions]   = useState(null);
  const [loading, setLoading]           = useState(true);

  useEffect(() => { fetchAll(); }, []);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [ovRes, spRes, destRes, sugRes] = await Promise.all([
        api.get('/analytics/overview'),
        api.get('/analytics/spending'),
        api.get('/analytics/destinations'),
        api.get('/analytics/suggestions'),
      ]);
      setOverview(ovRes.data);
      setSpending(spRes.data);
      setDestinations(destRes.data.destinations || []);
      setSuggestions(sugRes.data);
    } catch (err) {
      console.error('Analytics error:', err);
    } finally {
      setLoading(false);
    }
  };

  /* ── Loading state ── */
  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-5">
      <div className="relative w-14 h-14">
        <div className="absolute inset-0 rounded-full border-[3px] border-black/[0.05] dark:border-white/[0.05]" />
        <div className="absolute inset-0 rounded-full border-[3px] border-t-[#d97757] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center">
          <BarChart3 className="w-5 h-5 text-[#d97757]" />
        </div>
      </div>
      <div className="text-center space-y-1">
        <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">Loading analytics…</p>
        <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">Fetching your travel data</p>
      </div>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05] flex items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
              <BarChart3 className="w-4 h-4 text-[#d97757]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
              Analytics
            </h1>
          </div>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
            Insights into your travel history, spending, and patterns.
          </p>
        </div>
        <button
          onClick={fetchAll}
          className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-medium text-[#7c7269] dark:text-[#8a8278] border border-black/[0.07] dark:border-white/[0.06] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150 shrink-0"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {/* ── Stat cards ── */}
      {overview && (
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard label="Total Trips"    value={overview.total_trips}               icon={Plane}      />
          <StatCard label="Destinations"   value={overview.unique_destinations}        icon={Globe}      />
          <StatCard label="Days Travelled" value={overview.total_days_traveled}        icon={Calendar}   />
          <StatCard label="Total Actual Spent" value={`₹${Number(overview.total_spent || 0).toLocaleString()}`} icon={DollarSign} />
          <StatCard label="Total Trip Cost"    value={`₹${Number(overview.total_cost || 0).toLocaleString()}`} icon={DollarSign} />
        </div>
      )}

      {/* ── Charts row ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        {/* Pie — spending by category */}
        {spending?.by_category?.length > 0 && (
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
            <SectionHeader icon={DollarSign} label="Spending by category" />
            <div className="p-5">
              <ResponsiveContainer width="100%" height={240}>
                <PieChart>
                  <Pie
                    data={spending.by_category.map(c => ({ name: c.category, value: parseFloat(c.total) }))}
                    cx="50%" cy="50%"
                    innerRadius={58} outerRadius={88}
                    paddingAngle={3}
                    dataKey="value"
                    stroke="none"
                  >
                    {spending.by_category.map((_, i) => (
                      <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip content={<ChartTooltip />} />
                </PieChart>
              </ResponsiveContainer>

              <div className="grid grid-cols-2 gap-x-6 gap-y-2 pt-4 border-t border-black/[0.05] dark:border-white/[0.04]">
                {spending.by_category.slice(0, 6).map((c, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                      <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate">{c.category}</span>
                    </div>
                    <span className="text-[11px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">
                      ₹{Number(c.total).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Bar — monthly spending */}
        {spending?.by_month?.length > 0 && (
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
            <SectionHeader icon={Calendar} label="Monthly spending" />
            <div className="p-5">
              <ResponsiveContainer width="100%" height={300}>
                <BarChart data={[...spending.by_month].reverse().map(m => ({ month: m.month, total: parseFloat(m.total) }))}>
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 10, fill: '#7c7269' }}
                    axisLine={false} tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: '#7c7269' }}
                    axisLine={false} tickLine={false}
                    width={50}
                  />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: `${ACCENT}10` }} />
                  <Bar dataKey="total" fill={ACCENT} radius={[4, 4, 0, 0]} barSize={28} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}

        {/* Bar — trip spending */}
        {spending?.by_trip?.length > 0 && (
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
            <SectionHeader icon={TrendingUp} label="Spending by trip" />
            <div className="p-5">
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={spending.by_trip.map(t => ({
                  name: (t.destination || 'Trip').substring(0, 10),
                  Actual: parseFloat(t.actual_spent || 0),
                }))}>
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#7c7269' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#7c7269' }} axisLine={false} tickLine={false} width={50} />
                  <Tooltip content={<ChartTooltip />} cursor={{ fill: `${ACCENT}10` }} />
                  <Bar dataKey="Actual"  fill={ACCENT}   radius={[3, 3, 0, 0]} barSize={26} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        )}


        {/* Destinations list */}
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
          <SectionHeader icon={MapPin} label="Top destinations" />
          <div className="p-5 space-y-2.5">
            {destinations.length === 0 ? (
              <p className="text-center py-12 text-[12px] text-[#7c7269] dark:text-[#8a8278]">No destinations logged yet.</p>
            ) : destinations.map((d, i) => (
              <div
                key={i}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-black/[0.05] dark:border-white/[0.05] bg-[#faf8f0] dark:bg-[#141312] hover:border-[#d97757]/25 transition-all duration-150"
              >
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center text-[12px] font-bold text-[#d97757]">
                    {i + 1}
                  </div>
                  <div>
                    <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{d.destination}</p>
                    <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                      {d.visit_count} visit{d.visit_count !== 1 ? 's' : ''} · avg ₹{Number(d.total_budget || 0).toLocaleString()}
                    </p>
                  </div>
                </div>
                <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278] shrink-0">
                  {d.last_visit ? new Date(d.last_visit).toLocaleDateString('en-GB') : '—'}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── AI Suggestions ── */}
      {suggestions?.suggestions?.length > 0 && (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
            <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
              AI Insights
            </span>
            <div className="h-px flex-1 bg-black/[0.05] dark:bg-white/[0.05]" />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {suggestions.suggestions.map((s, i) => {
              const Icon = s.title.toLowerCase().includes('budget') ? DollarSign
                : s.title.toLowerCase().includes('gear') ? Package
                : Sparkles;
              return (
                <div
                  key={i}
                  className="flex gap-4 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] hover:border-[#d97757]/30 hover:shadow-[0_2px_12px_rgba(217,119,87,0.07)] transition-all duration-150"
                >
                  <div className="w-10 h-10 rounded-xl bg-[#d97757]/10 flex items-center justify-center shrink-0">
                    <Icon className="w-4.5 h-4.5 text-[#d97757]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1">{s.title}</h3>
                    <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">{s.description}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Travel profile summary ── */}
      {suggestions?.travel_profile && (
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
          <SectionHeader icon={Globe} label="Travel profile" />
          <div className="p-6">
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: 'Places visited',   value: suggestions.travel_profile.visited_count },
                { label: 'Avg budget',        value: `₹${Number(suggestions.travel_profile.avg_budget || 0).toLocaleString()}` },
                { label: 'Top category',      value: suggestions.travel_profile.top_spending },
              ].map((item, i) => (
                <div
                  key={i}
                  className={cn(
                    'p-4 rounded-xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] text-center',
                    i === 0 && 'border-l-2 border-l-[#d97757]'
                  )}
                >
                  <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mb-1.5">{item.label}</p>
                  <p className="text-[18px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-none">{item.value}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Analytics;