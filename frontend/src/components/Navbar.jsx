import React, { useContext, useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Map, Compass, Bot, LogOut, Menu, X,
  Plane, Train, Building2, ShoppingBag,
  MapPin, Sparkles, LayoutDashboard, BarChart3,
  ChevronDown
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { ModeToggle } from './mode-toggle';
import { cn } from "@/lib/utils";
import Logo from './Logo';

const Navbar = () => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  return (
    <header
      className={cn(
        'sticky top-0 z-50 w-full',
        'bg-[#fffdf5]/90 dark:bg-[#121110]/90',
        'backdrop-blur-xl',
        'border-b border-black/[0.07] dark:border-white/[0.06]',
        'transition-all duration-300',
        scrolled ? 'h-12 shadow-sm dark:shadow-[0_1px_16px_rgba(0,0,0,0.35)]' : 'h-14'
      )}
    >
      <div className="max-w-screen-xl mx-auto px-4 md:px-6 h-full flex items-center justify-between gap-4">

        {/* ── Logo ── */}
        <Link
          to={user ? '/dashboard' : '/'}
          className="flex items-center"
        >
          <Logo showText size={28} textSize="sm" />
          <span className="text-[16px] ml-2 font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] whitespace-nowrap leading-none">
              SmartTrip<span className="text-[#d97757]">AI</span>
            </span>
        </Link>

        {/* ── Right Side ── */}
        <div className="flex items-center gap-2">
          <ModeToggle />

          {user ? (
            <div className="flex items-center gap-2 ml-1">
              {/* Avatar */}
              <div className="flex items-center gap-2.5 pl-3 border-l border-black/[0.07] dark:border-white/[0.06]">
                <div className="w-[30px] h-[30px] rounded-full bg-[#1a1816] dark:bg-[#f0ede6] flex items-center justify-center border border-black/10 dark:border-white/10 shrink-0">
                  <span className="text-[11px] font-bold text-white dark:text-[#1a1816]">
                    {(user?.name || 'U')[0].toUpperCase()}
                  </span>
                </div>
                <span className="hidden sm:block text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] max-w-[120px] truncate">
                  {user?.name}
                </span>
              </div>

              {/* Sign out */}
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[13px] font-medium text-[#7c7269] dark:text-[#8a8278] hover:bg-red-50 dark:hover:bg-red-950/20 hover:text-red-600 dark:hover:text-red-400 transition-all duration-150"
                title="Sign out"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden md:inline">Logout</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <Link
                to="/login"
                className="px-4 py-2 rounded-lg text-[13px] font-medium text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-all"
              >
                Sign in
              </Link>
              <Link
                to="/register"
                className="px-5 py-2 rounded-full text-[13px] font-bold bg-[#d97757] text-white shadow-lg shadow-orange-500/20 hover:shadow-orange-500/40 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-300"
              >
                Join
              </Link>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Navbar;