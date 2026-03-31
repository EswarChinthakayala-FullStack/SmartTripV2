import React, { useContext, useEffect, useRef } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import {
  Compass, Map, Sparkles, Bot, MapPin, Plane, Train,
  Building2, ShoppingBag, BarChart3, LogOut, ChevronLeft,
  ChevronRight, LayoutDashboard, ShieldAlert, User, Settings,
  Menu, X, UserPlus, Users, Hospital
} from 'lucide-react';
import { AuthContext } from '../context/AuthContext';
import { ModeToggle } from './mode-toggle';
import { cn } from "@/lib/utils";
import Logo from './Logo';
import {
  Sheet,
  SheetContent,
} from "@/components/ui/sheet";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import api from '../api';

const navSections = [
  {
    title: 'Core',
    links: [
      { to: '/dashboard', icon: LayoutDashboard, label: 'Dashboard' },
      { to: '/planner', icon: Map, label: 'Plan Trip' },
      { to: '/advanced-planner', icon: Sparkles, label: 'Advanced AI' },
      { to: '/assistant', icon: Bot, label: 'AI Agent' },
      { type: 'button', id: 'join-group', icon: UserPlus, label: 'Join Group' },
    ],
  },
  {
    title: 'Intelligence',
    links: [
      { to: '/flight-explorer', icon: Plane, label: 'Flights' },
      { to: '/train-explorer', icon: Train, label: 'Trains' },
      { to: '/hotel-explorer', icon: Building2, label: 'Hotels' },
      { to: '/shopping-explorer', icon: ShoppingBag, label: 'Shopping' },
      { to: '/hospital-explorer', icon: Hospital, label: 'Hospitals' },
      { to: '/explore', icon: MapPin, label: 'Explore' },
    ],
  },
  {
    title: 'Insights & Safety',
    links: [
      { to: '/analytics', icon: BarChart3, label: 'Analytics' },
      { to: '/safety', icon: ShieldAlert, label: 'Safety hub' },
    ],
  },
  {
    title: 'Account',
    links: [
      { to: '/profile', icon: User, label: 'Profile' },
      { to: '/settings', icon: Settings, label: 'Settings' },
    ],
  },
];

const iconAnimations = {
  LayoutDashboard: 'group-hover:rotate-12 group-hover:scale-110',
  Map: 'group-hover:-translate-y-0.5 group-hover:scale-110',
  Sparkles: 'group-hover:rotate-12 group-hover:scale-125',
  Bot: 'group-hover:scale-110 group-hover:-rotate-6',
  MapPin: 'group-hover:-translate-y-1 group-hover:scale-110',
  Plane: 'group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:scale-110',
  Train: 'group-hover:translate-x-1 group-hover:scale-110',
  Building2: 'group-hover:-translate-y-0.5 group-hover:scale-110',
  ShoppingBag: 'group-hover:scale-110 group-hover:-rotate-6',
  Hospital: 'group-hover:scale-110 group-hover:rotate-6',
  BarChart3: 'group-hover:scale-y-110 group-hover:scale-x-105',
  ShieldAlert: 'group-hover:scale-110 group-hover:rotate-6',
  User: 'group-hover:scale-110 group-hover:-rotate-3',
  Settings: 'group-hover:rotate-45 group-hover:scale-110',
  UserPlus: 'group-hover:scale-110 group-hover:rotate-12',
};

/* ════════════════════════════════════════════
   SIDEBAR
════════════════════════════════════════════ */
const Sidebar = ({ collapsed, setCollapsed, mobileOpen, setMobileOpen }) => {
  const { user, logout } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const overlayRef = useRef(null);

  const [joinModalOpen, setJoinModalOpen] = React.useState(false);
  const [inviteCode, setInviteCode] = React.useState('');
  const [joining, setJoining] = React.useState(false);

  const handleJoinGroup = async () => {
    if (!inviteCode) return;
    setJoining(true);
    try {
      const { data } = await api.post('/group/request-join', { invite_code: inviteCode });
      toast.success(data.message || 'Join request sent!');
      setJoinModalOpen(false);
      setInviteCode('');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to join group.');
    } finally {
      setJoining(false);
    }
  };

  /* Close mobile drawer on route change */
  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  /* Close on Escape */
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') setMobileOpen(false); };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const handleLogout = () => { logout(); navigate('/'); };

  /* ── Shared nav content (used in both desktop + mobile) ── */
  const NavContent = ({ isCollapsed }) => (
    <>
      {/* Logo */}
      <div className={cn(
        'h-14 flex items-center shrink-0 border-b border-black/[0.06] dark:border-white/[0.05]',
        isCollapsed ? 'justify-center px-0' : 'px-4',
      )}>
        <NavLink to="/dashboard" className="flex items-center gap-2.5 group shrink-0">
          <Logo size={32} animated={true} className="shrink-0" />
          {!isCollapsed && (
            <span className="text-[13px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] whitespace-nowrap leading-none">
              SmartTrip<span className="text-[#d97757]">AI</span>
            </span>
          )}
        </NavLink>
      </div>

      {/* Nav links */}
      <nav className={cn(
        'flex-1 py-4 space-y-5 overflow-y-auto no-scrollbar overflow-x-hidden',
        isCollapsed ? 'px-2' : 'px-3',
      )}>
        {navSections.map((section, si) => (
          <div key={si} className="space-y-0.5">
            {!isCollapsed && (
              <p className="px-3 pb-1.5 text-[10px] font-bold text-[#7c7269] dark:text-[#8a8278] tracking-[0.2em] uppercase opacity-60">
                {section.title}
              </p>
            )}
            {section.links.map((link) => {
              const anim = iconAnimations[link.icon.displayName || link.icon.name] || 'group-hover:scale-110';
              
              if (link.type === 'button') {
                return (
                  <button
                    key={link.id}
                    onClick={() => setJoinModalOpen(true)}
                    className={cn(
                      'flex items-center relative group transition-all duration-150 rounded-lg w-full',
                      isCollapsed
                        ? 'justify-center w-10 h-10 mx-auto'
                        : 'px-3 h-9 gap-3',
                      'text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                    )}
                  >
                    <link.icon className={cn('w-4 h-4 shrink-0 transition-all duration-200', anim)} />
                    {!isCollapsed && <span className="text-[13px] font-medium truncate">{link.label}</span>}
                    {isCollapsed && (
                      <div className={cn(
                        'absolute left-full ml-3 px-3 py-1.5 z-50 whitespace-nowrap',
                        'rounded-lg text-[12px] font-medium pointer-events-none',
                        'opacity-0 group-hover:opacity-100',
                        'bg-[#1a1816] dark:bg-[#f0ede6]',
                        'text-white dark:text-[#1a1816]',
                        'shadow-[0_4px_16px_rgba(0,0,0,0.2)]',
                        'border border-black/10 dark:border-white/10',
                        'translate-x-[-6px] group-hover:translate-x-0',
                        'transition-all duration-150'
                      )}>
                        {link.label}
                      </div>
                    )}
                  </button>
                );
              }

              return (
                <NavLink
                  key={link.to}
                  to={link.to}
                  className={({ isActive }) => cn(
                    'flex items-center relative group transition-all duration-150 rounded-lg',
                    isCollapsed
                      ? 'justify-center w-10 h-10 mx-auto'
                      : 'w-full px-3 h-9 gap-3',
                    isActive
                      ? 'bg-[#1a1816] dark:bg-[#f0ede6] text-white dark:text-[#1a1816]'
                      : 'text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                  )}
                >
                  {({ isActive }) => (
                    <>
                      <link.icon className={cn(
                        'w-4 h-4 shrink-0 transition-all duration-200',
                        !isActive && anim
                      )} />

                      {!isCollapsed && (
                        <span className="text-[13px] font-medium truncate">{link.label}</span>
                      )}

                      {isActive && !isCollapsed && (
                        <div className="absolute right-2.5 w-1.5 h-1.5 rounded-full bg-white/50 dark:bg-[#1a1816]/50" />
                      )}

                      {/* Desktop collapsed tooltip */}
                      {isCollapsed && (
                        <div className={cn(
                          'absolute left-full ml-3 px-3 py-1.5 z-50 whitespace-nowrap',
                          'rounded-lg text-[12px] font-medium pointer-events-none',
                          'opacity-0 group-hover:opacity-100',
                          'bg-[#1a1816] dark:bg-[#f0ede6]',
                          'text-white dark:text-[#1a1816]',
                          'shadow-[0_4px_16px_rgba(0,0,0,0.2)]',
                          'border border-black/10 dark:border-white/10',
                          'translate-x-[-6px] group-hover:translate-x-0',
                          'transition-all duration-150'
                        )}>
                          {link.label}
                        </div>
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className={cn(
        'shrink-0 border-t border-black/[0.06] dark:border-white/[0.05]',
        'bg-black/[0.015] dark:bg-white/[0.015] p-3 space-y-2'
      )}>
        {/* User card */}
        {user && (
          <div className={cn(
            'flex items-center gap-2.5 rounded-lg transition-all duration-300',
            isCollapsed
              ? 'justify-center'
              : 'px-2.5 py-2 border border-black/[0.06] dark:border-white/[0.05] bg-white dark:bg-[#1c1b18]'
          )}>
            <div className="w-7 h-7 rounded-full bg-[#1a1816] dark:bg-[#f0ede6] flex items-center justify-center shrink-0 border border-black/10 dark:border-white/10">
              <span className="text-[11px] font-bold text-white dark:text-[#1a1816]">
                {(user?.name || 'U')[0].toUpperCase()}
              </span>
            </div>
            {!isCollapsed && (
              <div className="flex-1 min-w-0">
                <p className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{user?.name || 'User'}</p>
                <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278] truncate">{user?.email || 'Traveler'}</p>
              </div>
            )}
          </div>
        )}

        {/* Controls */}
        <div className={cn('flex gap-1.5', isCollapsed ? 'flex-col items-center' : 'items-center')}>
          <ModeToggle />

          {/* Collapse toggle — desktop only */}
          <button
            onClick={() => setCollapsed(!collapsed)}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={cn(
              'hidden md:flex group items-center justify-center gap-1.5 rounded-lg transition-all duration-150',
              'border border-black/[0.07] dark:border-white/[0.06]',
              'text-[#7c7269] dark:text-[#8a8278]',
              'hover:bg-black/[0.05] dark:hover:bg-white/[0.06]',
              'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
              isCollapsed
                ? 'w-[34px] h-[34px]'
                : 'flex-1 h-[34px] px-3 text-[12px] font-medium'
            )}
          >
            {isCollapsed
              ? <ChevronRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              : <><ChevronLeft className="w-4 h-4 transition-transform duration-200 group-hover:-translate-x-0.5" /><span>Collapse</span></>
            }
          </button>
        </div>

        {/* Sign out */}
        <button
          onClick={handleLogout}
          className={cn(
            'group w-full flex items-center gap-2.5 rounded-lg transition-all duration-150',
            'text-[#7c7269] dark:text-[#8a8278]',
            'hover:bg-red-500/[0.07] dark:hover:bg-red-500/[0.12]',
            'hover:text-red-600 dark:hover:text-red-400',
            isCollapsed
              ? 'justify-center w-[34px] h-[34px] mx-auto'
              : 'px-2.5 py-2 text-[12px] font-medium'
          )}
        >
          <LogOut className="w-4 h-4 shrink-0 transition-transform duration-200 group-hover:-translate-x-0.5" />
          {!isCollapsed && <span>Sign out</span>}
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* ════════════ DESKTOP SIDEBAR ════════════ */}
      <aside className={cn(
        'hidden md:flex flex-col h-full',
        'bg-[#fffdf5] dark:bg-[#121110]',
        'border-r border-black/[0.07] dark:border-white/[0.06]',
        'transition-all duration-300 ease-in-out z-20 overflow-x-hidden',
        collapsed ? 'w-[68px]' : 'w-60'
      )}>
        <NavContent isCollapsed={collapsed} />
      </aside>

      {/* ════════════ MOBILE TOPBAR ════════════ */}
      <header className={cn(
        'md:hidden fixed top-0 left-0 right-0 z-40 h-14',
        'bg-[#fffdf5]/90 dark:bg-[#121110]/90 backdrop-blur-md',
        'border-b border-black/[0.06] dark:border-white/[0.05]',
        'flex items-center justify-between px-4'
      )}>
        {/* Hamburger */}
        <button
          onClick={() => setMobileOpen(true)}
          className=" h-10 rounded-xl flex items-center justify-center text-[#7c7269] dark:text-[#8a8278] hover:bg-black/[0.05] dark:hover:bg-white/[0.06] transition-all duration-150"
        >
           <Logo size={28} /> <span className="text-[16px] ml-2 font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] whitespace-nowrap leading-none">
              SmartTrip<span className="text-[#d97757]">AI</span>
            </span>
           
        </button>
        

       

        {/* Right: mode toggle */}
        <ModeToggle />
      </header>

      {/* ════════════ MOBILE SHEET ════════════ */}
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] p-0 border-none bg-transparent shadow-none">
          <div className="h-full flex flex-col bg-[#fffdf5] dark:bg-[#121110] border-r border-black/[0.07] dark:border-white/[0.06] shadow-2xl">
            <NavContent isCollapsed={false} />
          </div>
        </SheetContent>
      </Sheet>

      {/* ════════════ JOIN GROUP MODAL ════════════ */}
      <Dialog open={joinModalOpen} onOpenChange={setJoinModalOpen}>
        <DialogContent className="sm:max-w-md bg-[#fffdf5] dark:bg-[#121110] border-black/[0.07] dark:border-white/[0.06]">
          <DialogHeader>
            <DialogTitle className="text-[18px] font-bold text-[#1a1816] dark:text-[#f0ede6]">Join a Group</DialogTitle>
            <DialogDescription className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">
              Enter the invite code shared by the trip admin to join their group.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <label className="text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]">Invite Code</label>
              <Input
                placeholder="E.g. A1B2C3D4"
                className="bg-[#faf8f0] dark:bg-[#141312] border-black/[0.09] dark:border-white/[0.08]"
                value={inviteCode}
                onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
                onKeyDown={(e) => e.key === 'Enter' && handleJoinGroup()}
              />
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setJoinModalOpen(false)}
              className="border-black/[0.07] dark:border-white/[0.06]"
            >
              Cancel
            </Button>
            <Button
              onClick={handleJoinGroup}
              disabled={!inviteCode || joining}
              className="bg-[#d97757] hover:bg-[#d97757]/90 text-white"
            >
              {joining ? 'Requesting...' : 'Send Join Request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
};

export default Sidebar;