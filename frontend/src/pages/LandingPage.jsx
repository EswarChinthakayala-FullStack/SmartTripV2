import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles, Wallet, Bot, Map, Plane, Train,
  Building2, ShoppingBag, Shield, CloudRain,
  Package, Users, Wifi, BarChart3, ArrowRight,
  MapPin, Zap, Star, ChevronRight, User,ChevronLeft
} from 'lucide-react';
import { cn } from "@/lib/utils";
import Logo from '../components/Logo';
import api from '../api';

/* ── Tiny hook for intersection-based reveal ── */
function useReveal() {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const obs = new IntersectionObserver(
      ([e]) => { if (e.isIntersecting) { setVisible(true); obs.disconnect(); } },
      { threshold: 0.12 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, []);
  return [ref, visible];
}

/* ── Animated counter ── */
function Counter({ to, suffix = '' }) {
  const [val, setVal] = useState(0);
  const [ref, visible] = useReveal();
  useEffect(() => {
    if (!visible) return;
    let start = 0;
    const step = Math.ceil(to / 60);
    const t = setInterval(() => {
      start += step;
      if (start >= to) { setVal(to); clearInterval(t); }
      else setVal(start);
    }, 16);
    return () => clearInterval(t);
  }, [visible, to]);
  return <span ref={ref}>{val.toLocaleString()}{suffix}</span>;
}

/* ── Feature card data ── */
const modules = [
  { icon: Map, label: 'AI Trip Planning', desc: 'Destination selection, budget-based planning, day-wise itinerary with route maps and cost estimates.' },
  { icon: Plane, label: 'Booking & Reservations', desc: 'Flights, trains, hotels and local transport. AI picks cheapest options and best-rated stays.' },
  { icon: Sparkles, label: 'Smart Itinerary', desc: 'Dynamic reschedules based on weather, delays, traffic and attraction closures — automatically.' },
  { icon: MapPin, label: 'Location Assistance', desc: 'Nearby restaurants, tourist spots, hospitals, shopping and facilities surfaced in real time.' },
  { icon: Shield, label: 'Safety & Emergency', desc: 'SOS button, local emergency numbers, nearby hospitals and live safety alerts.' },
  { icon: Wallet, label: 'Expense Manager', desc: 'Daily spending tracker, category breakdown, currency conversion and expense reports.' },
  { icon: Bot, label: 'AI Assistant', desc: '"What should I visit next?" Voice-enabled conversational AI for on-trip guidance.' },
  { icon: CloudRain, label: 'Weather & Alerts', desc: 'Warns about bad weather, travel disruptions, natural disasters and local advisories.' },
  { icon: Package, label: 'Packing Checklist', desc: 'Smart lists based on destination, weather, trip type and planned activities.' },
  { icon: Users, label: 'Group Trips', desc: 'Shared itinerary, expense splitting, activity voting and real-time location sharing.' },
  { icon: Wifi, label: 'Offline Mode', desc: 'Saved maps, itinerary, booking details and emergency contacts — no internet needed.' },
  { icon: BarChart3, label: 'Travel Analytics', desc: 'History, favourite destinations, spending trends and personalised AI suggestions.' },
];

const stats = [
  { value: 120, suffix: 'K+', label: 'Trips Planned' },
  { value: 98, suffix: '%', label: 'Satisfaction Rate' },
  { value: 50, suffix: '+', label: 'Countries Covered' },
  { value: 12, suffix: '', label: 'AI Modules' },
];

/* ── Pill badge ── */
function Pill({ children }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-[#d97757]/10 dark:bg-[#d97757]/15 text-[#d97757] border border-[#d97757]/20">
      {children}
    </span>
  );
}

/* ── Section heading ── */
function SectionHead({ eyebrow, title, sub, center = true }) {
  const [ref, vis] = useReveal();
  return (
    <div ref={ref} className={cn("space-y-3 max-w-2xl", center && "mx-auto text-center",
      "transition-all duration-700", vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6")}>
      {eyebrow && <Pill>{eyebrow}</Pill>}
      <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-tight">
        {title}
      </h2>
      {sub && <p className="text-[15px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">{sub}</p>}
    </div>
  );
}

/* ── Module card ── */
function ModuleCard({ icon: Icon, label, desc, index }) {
  const [ref, vis] = useReveal();
  return (
    <div
      ref={ref}
      className={cn(
        "group p-5 rounded-2xl border border-black/[0.07] dark:border-white/[0.06]",
        "bg-white dark:bg-[#1c1b18]",
        "hover:border-[#d97757]/30 dark:hover:border-[#d97757]/25",
        "hover:shadow-[0_4px_24px_rgba(217,119,87,0.10)] dark:hover:shadow-[0_4px_24px_rgba(217,119,87,0.08)]",
        "transition-all duration-300",
        vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8",
        "duration-500"
      )}
      style={{ transitionDelay: `${(index % 4) * 60}ms` }}
    >
      <div className="w-9 h-9 rounded-xl bg-[#d97757]/10 dark:bg-[#d97757]/15 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform duration-200">
        <Icon className="w-4 h-4 text-[#d97757]" />
      </div>
      <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1.5">{label}</p>
      <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">{desc}</p>
    </div>
  );
}

/* ══════════════════════════════════════════════
   LANDING PAGE
══════════════════════════════════════════════ */
const LandingPage = () => {
  const [heroRef, heroVis] = useReveal();

  return (
    <div className="min-h-screen bg-[#fffdf5] dark:bg-[#121110] text-[#1a1816] dark:text-[#f0ede6]">

      {/* ══ HERO ══ */}
      <section className="relative overflow-hidden">
        {/* Background glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-[-10%] left-1/2 -translate-x-1/2 w-[700px] h-[500px] bg-[#d97757]/8 dark:bg-[#d97757]/6 rounded-full blur-[100px]" />
          <div className="absolute top-1/2 left-[10%] w-[300px] h-[300px] bg-[#d97757]/5 dark:bg-[#d97757]/4 rounded-full blur-[80px]" />
        </div>

        {/* Dot grid texture */}
        <div
          className="absolute inset-0 pointer-events-none opacity-[0.025] dark:opacity-[0.04]"
          style={{
            backgroundImage: 'radial-gradient(circle, #1a1816 1px, transparent 1px)',
            backgroundSize: '28px 28px'
          }}
        />

        <div className="relative max-w-screen-xl mx-auto px-5 pt-24 pb-28 md:pt-32 md:pb-36">
          <div
            ref={heroRef}
            className={cn(
              "max-w-3xl mx-auto text-center space-y-8 transition-all duration-700",
              heroVis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
            )}
          >
            {/* Eyebrow */}
            <div className="flex items-center justify-center">
              <span className="flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#d97757]/10 dark:bg-[#d97757]/15 border border-[#d97757]/20 text-[#d97757] text-[12px] font-semibold">
                <Zap className="w-3 h-3" />
                AI-Powered Travel Intelligence
              </span>
            </div>

            {/* Headline */}
            <div className="space-y-2">
              <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-[1.05]">
                Your intelligent
                <br />
                <span className="text-[#d97757]">travel companion</span>
              </h1>
              <p className="text-[17px] md:text-lg text-[#7c7269] dark:text-[#8a8278] leading-relaxed max-w-xl mx-auto pt-2">
                From first search to final return — SmartTrip AI plans, books, guides and protects your entire journey in one place.
              </p>
            </div>

            {/* CTAs */}
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center pt-2">
              <Link
                to="/register"
                className="flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.35)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.45)] hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150"
              >
                <Sparkles className="w-4 h-4" />
                Start planning for free
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/login"
                className="flex items-center gap-2 px-6 py-3 rounded-xl text-[14px] font-medium border border-black/[0.10] dark:border-white/[0.08] text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.04] dark:hover:bg-white/[0.05] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all duration-150"
              >
                Sign in to your account
              </Link>
            </div>

            {/* Social proof */}
            <div className="flex items-center justify-center gap-1.5 pt-1">
              {[...Array(5)].map((_, i) => (
                <Star key={i} className="w-3.5 h-3.5 fill-[#d97757] text-[#d97757]" />
              ))}
              <span className="text-[12px] text-[#7c7269] dark:text-[#8a8278] ml-1.5">
                Trusted by <span className="font-semibold text-[#1a1816] dark:text-[#f0ede6]">120,000+</span> travelers worldwide
              </span>
            </div>
          </div>

          {/* Hero visual — mock app card */}
          <HeroVisual />
        </div>
      </section>

      {/* ══ STATS ══ */}
      <StatsRow />

      {/* ══ JOURNEY STEPS ══ */}
      <section className="max-w-screen-xl mx-auto px-5 py-24 md:py-32 space-y-16">
        <SectionHead
          eyebrow="How it works"
          title="Your complete travel lifecycle"
          sub="One app that handles every phase of your trip, powered by AI that learns your preferences."
        />
        <JourneySteps />
      </section>

      {/* ══ MODULES GRID ══ */}
      <section className="border-t border-black/[0.06] dark:border-white/[0.05] bg-[#faf8f0] dark:bg-[#0e0d0b]">
        <div className="max-w-screen-xl mx-auto px-5 py-24 md:py-32 space-y-14">
          <SectionHead
            eyebrow="12 AI Modules"
            title="Everything you need, nothing you don't"
            sub="Each module is purpose-built and deeply connected — so your trip data flows seamlessly across planning, booking, and travel."
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
            {modules.map((m, i) => (
              <ModuleCard key={i} {...m} index={i} />
            ))}
          </div>
        </div>
      </section>

      {/* ══ AI HIGHLIGHT ══ */}
      <AIHighlight />

      {/* ══ REVIEWS ══ */}
      <ReviewsCarousel />

      {/* ══ CTA BANNER ══ */}
      <CTABanner />

      {/* ══ FOOTER ══ */}
      <footer className="border-t border-black/[0.06] dark:border-white/[0.05] py-10">
        <div className="max-w-screen-xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center">
            <Logo showText size={24} textSize="sm" />
            <span className="text-[16px] ml-2 font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] whitespace-nowrap leading-none">
              SmartTrip<span className="text-[#d97757]">AI</span>
            </span>
          </div>
          <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">
            © 2026 SmartTrip AI · Your Intelligent Travel Companion
          </p>
          <div className="flex items-center gap-4">
            <Link to="/privacy" className="text-[12px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors duration-150">Privacy</Link>
            <Link to="/terms" className="text-[12px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors duration-150">Terms</Link>
            <a href="mailto:support@smarttripai.com" className="text-[12px] text-[#7c7269] dark:text-[#8a8278] hover:text-[#d97757] transition-colors duration-150">Contact</a>
          </div>
        </div>
      </footer>
    </div>
  );
};

/* ── Hero visual ── */
function HeroVisual() {
  const [ref, vis] = useReveal();
  const items = [
    { icon: Plane, label: 'BLR → DXB', sub: 'Tomorrow · ₹12,400', color: 'bg-blue-500/10 text-blue-500' },
    { icon: Building2, label: 'Atlantis Hotel', sub: '3 nights · ★ 4.8', color: 'bg-emerald-500/10 text-emerald-600' },
    { icon: MapPin, label: 'Dubai Frame', sub: '10:00 AM · 2h', color: 'bg-[#d97757]/10 text-[#d97757]' },
  ];
  return (
    <div
      ref={ref}
      className={cn(
        "mt-14 max-w-lg mx-auto transition-all duration-700 delay-300",
        vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-10"
      )}
    >
      <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-[0_8px_48px_rgba(0,0,0,0.08)] dark:shadow-[0_8px_48px_rgba(0,0,0,0.45)] overflow-hidden">
        {/* Top bar */}
        <div className="px-5 py-3.5 border-b border-black/[0.06] dark:border-white/[0.05] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
            <span className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">Dubai · 4 Days</span>
          </div>
          <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278] px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-600 font-medium">AI Generated</span>
        </div>
        {/* Items */}
        <div className="p-4 space-y-2.5">
          {items.map(({ icon: Icon, label, sub, color }, i) => (
            <div key={i} className="flex items-center gap-3 p-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.04] dark:border-white/[0.04] hover:border-[#d97757]/20 transition-colors duration-150">
              <div className={cn("w-8 h-8 rounded-lg flex items-center justify-center shrink-0", color)}>
                <Icon className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[13px] font-medium text-[#1a1816] dark:text-[#f0ede6] truncate">{label}</p>
                <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">{sub}</p>
              </div>
              <ChevronRight className="w-3.5 h-3.5 text-[#7c7269] dark:text-[#8a8278] ml-auto shrink-0" />
            </div>
          ))}
        </div>
        {/* Budget bar */}
        <div className="px-5 py-3.5 border-t border-black/[0.06] dark:border-white/[0.05]">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">Budget used</span>
            <span className="text-[11px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">₹68,400 / ₹1,00,000</span>
          </div>
          <div className="h-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.05] overflow-hidden">
            <div className="h-full w-[68%] rounded-full bg-[#d97757]" style={{ transition: 'width 1s ease' }} />
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Stats row ── */
function StatsRow() {
  const [ref, vis] = useReveal();
  return (
    <div
      ref={ref}
      className={cn(
        "border-y border-black/[0.06] dark:border-white/[0.05]",
        "bg-white dark:bg-[#1a1916]",
        "transition-all duration-700",
        vis ? "opacity-100" : "opacity-0"
      )}
    >
      <div className="max-w-screen-xl mx-auto px-5 py-10 grid grid-cols-2 md:grid-cols-4 gap-8">
        {stats.map(({ value, suffix, label }, i) => (
          <div key={i} className="text-center space-y-1">
            <p className="text-3xl md:text-4xl font-bold text-[#1a1816] dark:text-[#f0ede6]">
              <Counter to={value} suffix={suffix} />
            </p>
            <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">{label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Journey steps ── */
function JourneySteps() {
  const steps = [
    { num: '01', icon: Map, title: 'Tell us your dream', desc: 'Share destination, dates, budget and interests. Our AI builds a full itinerary in seconds.' },
    { num: '02', icon: Plane, title: 'We handle the bookings', desc: 'Flights, hotels, trains and transport — AI-selected for best price, rating and fit.' },
    { num: '03', icon: Bot, title: 'Travel with confidence', desc: 'Real-time guidance, safety alerts, weather updates and a conversational AI by your side.' },
    { num: '04', icon: BarChart3, title: 'Return smarter', desc: 'Full expense report, trip analytics and personalised suggestions for your next adventure.' },
  ];
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      {steps.map(({ num, icon: Icon, title, desc }, i) => {
        const [ref, vis] = useReveal(); // eslint-disable-line
        return (
          <div
            key={i}
            ref={ref}
            className={cn(
              "relative p-6 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]",
              "hover:border-[#d97757]/25 hover:shadow-[0_4px_24px_rgba(217,119,87,0.08)]",
              "transition-all duration-300",
              vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
            )}
            style={{ transitionDelay: `${i * 80}ms` }}
          >
            <span className="text-[11px] font-bold text-[#d97757]/60 tracking-widest">{num}</span>
            <div className="my-4 w-10 h-10 rounded-xl bg-[#d97757]/10 flex items-center justify-center">
              <Icon className="w-5 h-5 text-[#d97757]" />
            </div>
            <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1.5">{title}</p>
            <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">{desc}</p>
          </div>
        );
      })}
    </div>
  );
}

/* ── AI highlight section ── */
function AIHighlight() {
  const [ref, vis] = useReveal();
  const features = [
    { icon: Zap, title: 'Predictive Optimization', desc: 'AI predicts crowd levels, price changes and best visiting times before you arrive.' },
    { icon: Star, title: 'Mood-Based Recommendations', desc: 'Feeling adventurous? Relaxed? Tell the AI and get perfectly matched activities.' },
    { icon: Wifi, title: 'Works Offline', desc: 'Full access to maps, itinerary and emergency info — even without internet.' },
    { icon: Shield, title: 'Safety First', desc: 'SOS button, live alerts and local emergency contacts always one tap away.' },
  ];
  return (
    <section className="max-w-screen-xl mx-auto px-5 py-24 md:py-32">
      <div
        ref={ref}
        className={cn(
          "rounded-3xl border border-black/[0.07] dark:border-white/[0.06] overflow-hidden",
          "bg-white dark:bg-[#1c1b18]",
          "transition-all duration-700",
          vis ? "opacity-100 translate-y-0" : "opacity-0 translate-y-8"
        )}
      >
        <div className="grid lg:grid-cols-2">
          {/* Left */}
          <div className="p-10 md:p-14 space-y-6 border-b lg:border-b-0 lg:border-r border-black/[0.06] dark:border-white/[0.05]">
            <Pill><Zap className="w-3 h-3" /> Advanced AI</Pill>
            <h2 className="text-3xl md:text-4xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-tight">
              AI that thinks<br />ahead of your trip
            </h2>
            <p className="text-[15px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
              SmartTrip AI doesn't just respond — it anticipates. From predicting airport crowds to suggesting mood-matched activities, every recommendation is uniquely yours.
            </p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-0.5 transition-all duration-150"
            >
              Try it free <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {/* Right grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2">
            {features.map(({ icon: Icon, title, desc }, i) => (
              <div
                key={i}
                className={cn(
                  "p-8 space-y-3",
                  i % 2 === 0 && i < 2 && "border-b border-black/[0.06] dark:border-white/[0.05]",
                  i < 2 && "sm:border-b border-black/[0.06] dark:border-white/[0.05]",
                  i % 2 === 0 && "sm:border-r border-black/[0.06] dark:border-white/[0.05]"
                )}
              >
                <div className="w-9 h-9 rounded-xl bg-[#d97757]/10 flex items-center justify-center">
                  <Icon className="w-4 h-4 text-[#d97757]" />
                </div>
                <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">{title}</p>
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── CTA banner ── */
function CTABanner() {
  const [ref, vis] = useReveal();
  return (
    <section className="px-5 pb-24">
      <div
        ref={ref}
        className={cn(
          "max-w-screen-xl mx-auto rounded-3xl overflow-hidden relative",
          "bg-[#1a1816] dark:bg-[#f0ede6]",
          "transition-all duration-700",
          vis ? "opacity-100 scale-100" : "opacity-0 scale-[0.98]"
        )}
      >
        {/* Glow */}
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[500px] h-[300px] bg-[#d97757]/15 rounded-full blur-[80px]" />
        </div>
        <div className="relative px-8 md:px-14 py-16 md:py-20 text-center space-y-7">
          <h2 className="text-3xl md:text-5xl font-bold tracking-tight text-white dark:text-[#1a1816] leading-tight">
            Ready for your<br />
            <span className="text-[#d97757]">smartest trip yet?</span>
          </h2>
          <p className="text-[15px] text-white/60 dark:text-[#1a1816]/60 max-w-xl mx-auto leading-relaxed">
            Join 120,000+ travelers who plan better, spend smarter and explore more with SmartTrip AI.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <Link
              to="/register"
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl text-[14px] font-semibold bg-[#d97757] text-white shadow-[0_2px_16px_rgba(217,119,87,0.40)] hover:shadow-[0_4px_24px_rgba(217,119,87,0.50)] hover:-translate-y-0.5 transition-all duration-150"
            >
              <Sparkles className="w-4 h-4" /> Get started free
            </Link>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl text-[14px] font-medium text-white/70 dark:text-[#1a1816]/70 border border-white/10 dark:border-[#1a1816]/15 hover:bg-white/[0.06] dark:hover:bg-[#1a1816]/[0.06] transition-all duration-150"
            >
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ── Reviews Carousel ── */
function ReviewsCarousel() {
  const [reviews, setReviews] = useState([
    { user_name: "Sarah Jenkins",    satisfaction_rate: 5, review_text: "The AI agent planned my entire 10-day Europe trip perfectly. Saved me hours of research!" },
    { user_name: "Michael Chen",     satisfaction_rate: 5, review_text: "Incredible accuracy with budget estimation. The real-time weather alerts were a lifesaver in Tokyo." },
    { user_name: "Emma Rodriguez",   satisfaction_rate: 4, review_text: "Love the group trip features. Splitting expenses with friends has never been so seamless." },
  ]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [dir,          setDir]          = useState(1); // 1 = forward, -1 = back
  const [ref, visible] = useReveal();

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const { data } = await api.get('/review');
        if (data.reviews?.length > 0) setReviews(data.reviews);
      } catch (err) { console.error('Reviews fetch failed', err); }
    };
    fetchReviews();
  }, []);

  useEffect(() => {
    if (reviews.length <= 1) return;
    const iv = setInterval(() => {
      setDir(1);
      setCurrentIndex(prev => (prev + 1) % reviews.length);
    }, 5000);
    return () => clearInterval(iv);
  }, [reviews]);

  const goTo = (i) => {
    setDir(i > currentIndex ? 1 : -1);
    setCurrentIndex(i);
  };

  const prev = () => {
    setDir(-1);
    setCurrentIndex(p => (p - 1 + reviews.length) % reviews.length);
  };

  const next = () => {
    setDir(1);
    setCurrentIndex(p => (p + 1) % reviews.length);
  };

  const rev = reviews[currentIndex];

  return (
    <section
      ref={ref}
      className={cn(
        'max-w-screen-xl mx-auto px-5 py-20 md:py-28 transition-all duration-700',
        visible ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-10'
      )}
    >
      {/* ── Section label ── */}
      <div className="text-center mb-12 space-y-3">
        <Pill>What they say</Pill>
        <h2 className="text-[32px] md:text-[44px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] leading-tight">
          Loved by thousands
        </h2>
        <p className="text-[14px] text-[#7c7269] dark:text-[#8a8278] max-w-md mx-auto leading-relaxed">
          See why SmartTrip AI is the preferred choice for modern travelers worldwide.
        </p>
      </div>

      {/* ── Card ── */}
      <div className="relative max-w-3xl mx-auto">

        {/* Warm glow behind card */}
        <div className="absolute inset-0 -z-10 rounded-3xl blur-3xl bg-[#d97757]/[0.07] scale-95" />

        <div className={cn(
          'rounded-2xl border overflow-hidden',
          'bg-white dark:bg-[#1c1b18]',
          'border-black/[0.07] dark:border-white/[0.06]',
          'shadow-[0_8px_48px_rgba(0,0,0,0.07)] dark:shadow-[0_8px_48px_rgba(0,0,0,0.35)]'
        )}>

          {/* Top accent strip */}
          <div className="h-1 w-full bg-gradient-to-r from-[#d97757]/40 via-[#d97757] to-[#d97757]/40" />

          <div className="px-8 md:px-14 py-10 md:py-14">

            {/* Stars */}
            <div className="flex items-center gap-1 mb-6">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  className={cn(
                    'w-4 h-4',
                    i < rev.satisfaction_rate
                      ? 'fill-[#d97757] text-[#d97757]'
                      : 'fill-black/[0.06] dark:fill-white/[0.06] text-transparent'
                  )}
                />
              ))}
              <span className="ml-2 text-[11px] font-semibold text-[#d97757]">
                {rev.satisfaction_rate}.0
              </span>
            </div>

            {/* Review text — animated slide */}
            <div className="relative overflow-hidden min-h-[80px] mb-8">
              {reviews.map((r, idx) => (
                <p
                  key={idx}
                  className={cn(
                    'absolute inset-0 text-[18px] md:text-[22px] font-medium leading-relaxed transition-all duration-500 ease-in-out',
                    'text-[#1a1816] dark:text-[#f0ede6]',
                    idx === currentIndex
                      ? 'opacity-100 translate-x-0'
                      : idx < currentIndex
                      ? 'opacity-0 -translate-x-8 pointer-events-none'
                      : 'opacity-0 translate-x-8 pointer-events-none'
                  )}
                >
                  "{r.review_text}"
                </p>
              ))}
            </div>

            {/* Author + nav row */}
            <div className="flex items-center justify-between gap-4 flex-wrap">

              {/* Author */}
              <div className="flex items-center gap-3">
                <div className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  'bg-[#d97757]/10 border border-[#d97757]/20'
                )}>
                  <User className="w-4 h-4 text-[#d97757]" />
                </div>
                <div>
                  <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">
                    {rev.user_name}
                  </p>
                  <p className="text-[10px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                    Verified traveller
                  </p>
                </div>
              </div>

              {/* Dots + arrows */}
              {reviews.length > 1 && (
                <div className="flex items-center gap-3">
                  {/* Prev */}
                  <button
                    onClick={prev}
                    className={cn(
                      'w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-150',
                      'bg-[#faf8f0] dark:bg-[#141312]',
                      'border border-black/[0.07] dark:border-white/[0.06]',
                      'text-[#7c7269] hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
                      'hover:border-[#d97757]/30'
                    )}
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                  </button>

                  {/* Dot indicators */}
                  <div className="flex items-center gap-1.5">
                    {reviews.map((_, i) => (
                      <button
                        key={i}
                        onClick={() => goTo(i)}
                        className={cn(
                          'h-1.5 rounded-full transition-all duration-400',
                          i === currentIndex
                            ? 'bg-[#d97757] w-6'
                            : 'bg-black/[0.10] dark:bg-white/[0.12] hover:bg-[#d97757]/40 w-1.5'
                        )}
                      />
                    ))}
                  </div>

                  {/* Next */}
                  <button
                    onClick={next}
                    className={cn(
                      'w-8 h-8 rounded-xl flex items-center justify-center transition-all duration-150',
                      'bg-[#faf8f0] dark:bg-[#141312]',
                      'border border-black/[0.07] dark:border-white/[0.06]',
                      'text-[#7c7269] hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
                      'hover:border-[#d97757]/30'
                    )}
                  >
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Bottom stat strip */}
          <div className={cn(
            'px-8 md:px-14 py-4 border-t flex items-center gap-6 flex-wrap',
            'border-black/[0.05] dark:border-white/[0.04]',
            'bg-[#faf8f0]/60 dark:bg-[#141312]/60'
          )}>
            {[
              { label: 'Happy travelers',    value: '12,000+' },
              { label: 'Average rating',     value: '4.9 / 5' },
              { label: 'Trips planned',      value: '38,000+' },
            ].map((s, i) => (
              <div key={i} className="flex items-center gap-2">
                {i > 0 && <div className="w-px h-4 bg-black/[0.07] dark:bg-white/[0.07]" />}
                <div className={i > 0 ? 'pl-2' : ''}>
                  <p className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{s.value}</p>
                  <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">{s.label}</p>
                </div>
              </div>
            ))}
          </div>

        </div>
      </div>
    </section>
  );
}

export default LandingPage;