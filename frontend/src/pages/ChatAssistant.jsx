import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useParams, useNavigate } from 'react-router-dom';
import {
  Send, Bot, User, Globe, History, X, Maximize2, Sparkles,
  Trash2, Edit2, Check, Plus, MapPin, ChevronLeft, ChevronRight,
  ExternalLink, PanelLeftClose, PanelLeftOpen, Menu
} from 'lucide-react';
import ReactMarkdown from 'react-markdown';
import api from '../api';
import { cn } from "@/lib/utils";
import Logo from '../components/Logo';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { toast } from "sonner";
import { createPortal } from 'react-dom';



/* ─── Design tokens ─────────────────────────────────────────────────────────── */
const T = {
  bg:      'bg-[#fffdf5] dark:bg-[#121110]',
  sidebar: 'bg-[#faf8f0] dark:bg-[#0f0e0d]',
  card:    'bg-white dark:bg-[#1c1b18]',
  border:  'border-black/[0.07] dark:border-white/[0.06]',
  divider: 'border-black/[0.05] dark:border-white/[0.04]',
  textPri: 'text-[#1a1816] dark:text-[#f0ede6]',
  textMut: 'text-[#7c7269] dark:text-[#8a8278]',
};

/* ══════════════════════════════════════════════════════════════════════════════
   MAIN COMPONENT
══════════════════════════════════════════════════════════════════════════════ */
const ChatAssistant = () => {
  const { id: tripId } = useParams();
  const { state }      = useLocation();
  const navigate       = useNavigate();

  const [messages,       setMessages]       = useState([]);
  const [input,          setInput]          = useState('');
  const [loading,        setLoading]        = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [sidebarData,    setSidebarData]    = useState({ trips: [], sessions: [] });
  const [activeSessionId, setActiveSessionId] = useState(null);
  const [activeTripId,    setActiveTripId]    = useState(tripId || null);
  const [locationName,    setLocationName]    = useState(state?.location || '');
  const [selectedImage,  setSelectedImage]  = useState(null);
  const [sidebarOpen,    setSidebarOpen]    = useState(true);
  const [itemToDelete,   setItemToDelete]   = useState(null);
  const messagesEndRef = useRef(null);
  const textareaRef    = useRef(null);

  useEffect(() => { messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  useEffect(() => {
    api.get('/ai/chat/sidebar').then(({ data }) => setSidebarData(data)).catch(console.error);
  }, []);

  useEffect(() => {
    const load = async () => {
      setMessages([]);
      setHistoryLoading(true);
      const targetId = activeTripId || activeSessionId;
      const type     = activeTripId ? 'trip' : 'session';
      if (!targetId) {
        setMessages([{ role: 'assistant', text: `Hi! I'm your AI travel assistant. Ask me anything about destinations, itineraries, bookings or local tips.` }]);
        setHistoryLoading(false);
        return;
      }
      try {
        const { data } = await api.get(`/ai/chat/${targetId}?type=${type}`);
        if (data?.length > 0) {
          setMessages(data.map(msg => {
            let parsedData = msg.data;
            if (typeof msg.data === 'string') { try { parsedData = JSON.parse(msg.data); } catch {} }
            return { ...msg, data: parsedData };
          }));
        } else {
          setMessages([{ role: 'assistant', text: type === 'trip'
            ? `Welcome! Ask me anything about your itinerary for ${locationName || 'this destination'}.`
            : `How can I help you today?`
          }]);
        }
        if (type === 'trip' && !locationName) {
          const trip = sidebarData.trips.find(t => t.trip_id == targetId);
          if (trip) setLocationName(trip.destination);
          else { const r = await api.get(`/trip/${targetId}`); setLocationName(r.data.trip.destination); }
        }
      } catch (err) { console.error(err); }
      finally { setHistoryLoading(false); }
    };
    load();
  }, [activeTripId, activeSessionId]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = Math.min(ta.scrollHeight, 160) + 'px';
  }, [input]);

  const handleSend = async (e) => {
    e?.preventDefault();
    if (!input.trim() || loading) return;
    const userMsg = input.trim();
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setInput('');
    setLoading(true);
    try {
      const { data } = await api.post('/ai/chat', {
        message: userMsg, 
        location: locationName || '',
        tripId: activeTripId, 
        sessionId: activeSessionId,
        history: messages // Pass existing messages as history
      });
      setMessages(prev => [...prev, { role: 'assistant', text: data.response, data: data.data }]);
      if (!activeSessionId && data.sessionId) {
        setActiveSessionId(data.sessionId);
        const r = await api.get('/ai/chat/sidebar');
        setSidebarData(r.data);
      }
    } catch {
      setMessages(prev => [...prev, { role: 'system', text: 'Failed to connect. Please try again.' }]);
    } finally { setLoading(false); }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSend(); }
  };

  const switchChat = (type, id, name = '') => {
    if (type === 'trip')    { setActiveTripId(id); setActiveSessionId(null); setLocationName(name); navigate(`/assistant/${id}`, { replace: true }); }
    else if (type === 'session') { setActiveSessionId(id); setActiveTripId(null); setLocationName(''); navigate(`/assistant`, { replace: true }); }
    else { setActiveTripId(null); setActiveSessionId(null); setLocationName(''); navigate(`/assistant`, { replace: true }); }
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    const { type, id } = itemToDelete;
    try {
      if (type === 'message') {
        await api.delete(`/ai/chat/message/${id}`);
        setMessages(prev => {
          const idx = prev.findIndex(m => m.id === id);
          if (idx === -1) return prev;
          const n = [...prev];
          n[idx].role === 'user' && n[idx+1]?.role === 'assistant' ? n.splice(idx, 2) : n.splice(idx, 1);
          return n;
        });
        toast.success('Message deleted');
      } else {
        await api.delete(`/ai/chat/session/${id}`);
        setSidebarData(prev => ({ ...prev, sessions: prev.sessions.filter(s => s.session_id !== id) }));
        if (activeSessionId === id) switchChat('new');
        toast.success('Chat cleared');
      }
    } catch { toast.error('Failed to delete'); }
    finally { setItemToDelete(null); }
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full w-full">
      {/* Sidebar header */}
      <div className={cn('h-14 flex items-center justify-between px-4 border-b shrink-0', T.divider)}>
        <div className="flex items-center gap-2.5">
          <Logo size={26} variant="default" animated={false} />
          <span className={cn('text-[13px] font-bold', T.textPri)}>SmartChat</span>
        </div>
        <button
          onClick={() => switchChat('new')}
          className="w-7 h-7 rounded-lg bg-[#d97757] text-white flex items-center justify-center hover:bg-[#c46140] shadow-[0_2px_8px_rgba(217,119,87,0.30)] transition-all hover:scale-105"
          title="New chat"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Scrollable nav */}
      <div className="flex-1 overflow-y-auto py-4 space-y-6 px-3">
        {/* Trips */}
        <div className="space-y-1">
          <p className={cn('px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest', T.textMut)}>Trips</p>
          {sidebarData.trips.map(trip => {
            const active = activeTripId == trip.trip_id;
            const thumb  = (() => {
              try {
                const p = typeof trip.cover_image === 'string' ? JSON.parse(trip.cover_image) : trip.cover_image;
                if (Array.isArray(p) && p[0]) return typeof p[0] === 'object' ? p[0].url : p[0];
                if (typeof p === 'string' && p.startsWith('http')) return p;
              } catch {}
              return null;
            })();
            return (
              <button key={trip.trip_id} onClick={() => switchChat('trip', trip.trip_id, trip.destination)}
                className={cn(
                  'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all group',
                  active
                    ? 'bg-[#d97757]/10 border border-[#d97757]/20'
                    : cn('border border-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.04]')
                )}>
                <div className="w-7 h-7 rounded-lg overflow-hidden shrink-0 bg-[#faf8f0] dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06]">
                  {thumb
                    ? <img src={thumb} alt="" className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                    : <div className="w-full h-full flex items-center justify-center"><Globe className="w-3.5 h-3.5 text-[#7c7269]" /></div>
                  }
                </div>
                <div className="min-w-0">
                  <p className={cn('text-[12px] font-semibold truncate', active ? 'text-[#d97757]' : T.textPri)}>{trip.destination}</p>
                  <p className={cn('text-[10px]', T.textMut)}>Trip assistant</p>
                </div>
                {active && <div className="ml-auto w-1.5 h-1.5 rounded-full bg-[#d97757] shrink-0" />}
              </button>
            );
          })}
          {sidebarData.trips.length === 0 && (
            <p className={cn('px-2 py-2 text-[11px] italic', T.textMut)}>No trips yet</p>
          )}
        </div>

        {/* Sessions */}
        {sidebarData.sessions.length > 0 && (
          <div className="space-y-1">
            <p className={cn('px-2 pb-1 text-[10px] font-semibold uppercase tracking-widest', T.textMut)}>Recent</p>
            {sidebarData.sessions.map(sess => {
              const active = activeSessionId == sess.session_id;
              return (
                <button key={sess.session_id} onClick={() => switchChat('session', sess.session_id)}
                  className={cn(
                    'w-full flex items-center gap-2.5 px-2.5 py-2 rounded-xl text-left transition-all group/sess relative',
                    active
                      ? 'bg-[#d97757]/10 border border-[#d97757]/20'
                      : 'border border-transparent hover:bg-black/[0.04] dark:hover:bg-white/[0.04]'
                  )}>
                  <div className={cn(
                    'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border',
                    active ? 'bg-[#d97757]/10 border-[#d97757]/20' : cn('bg-[#faf8f0] dark:bg-[#1c1b18]', T.border)
                  )}>
                    <History className={cn('w-3.5 h-3.5', active ? 'text-[#d97757]' : T.textMut)} />
                  </div>
                  <div className="min-w-0 flex-1 pr-5">
                    <p className={cn('text-[12px] font-semibold truncate', active ? 'text-[#d97757]' : T.textPri)}>
                      {sess.title || 'General chat'}
                    </p>
                    <p className={cn('text-[10px] truncate', T.textMut)}>{sess.last_message || ''}</p>
                  </div>
                  <button
                    onClick={(e) => { e.stopPropagation(); setItemToDelete({ type: 'session', id: sess.session_id }); }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-5 h-5 rounded-md flex items-center justify-center opacity-0 group-hover/sess:opacity-100 text-[#7c7269] hover:bg-red-500/10 hover:text-red-500 transition-all"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className={cn('flex h-full overflow-hidden w-full', T.bg)}>

      {/* ══ DESKTOP SIDEBAR ═══════════════════════════════════════════════════ */}
      <aside className={cn(
        'hidden md:flex flex-col shrink-0 border-r transition-all duration-300 ease-in-out overflow-hidden',
        T.sidebar, T.border,
        sidebarOpen ? 'w-64' : 'w-0'
      )}>
        <div className="w-64 h-full">
          <SidebarContent />
        </div>
      </aside>

      {/* ══ MAIN AREA ═════════════════════════════════════════════════════════ */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Top bar */}
        <div className={cn(
          'h-14 shrink-0 flex items-center justify-between px-4 border-b',
          T.divider,
          'bg-white/80 dark:bg-[#1c1b18]/80 backdrop-blur-md'
        )}>
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Desktop Sidebar Toggle */}
            <button
              onClick={() => setSidebarOpen(v => !v)}
              className={cn(
                'hidden md:flex w-8 h-8 rounded-lg items-center justify-center transition-all',
                'border', T.border, T.textMut,
                'hover:bg-black/[0.04] dark:hover:bg-white/[0.04]',
                'hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
              )}
              title={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            >
              {sidebarOpen
                ? <PanelLeftClose className="w-4 h-4" />
                : <PanelLeftOpen  className="w-4 h-4" />
              }
            </button>

            {/* Mobile Sidebar Trigger (Sheet) */}
            <div className="md:hidden">
              <Sheet>
                <SheetTrigger asChild>
                  <button className={cn(
                    'w-9 h-9 rounded-xl flex items-center justify-center transition-all',
                    'bg-[#faf8f0] dark:bg-[#141312] border', T.border, T.textMut
                  )}>
                    <Menu className="w-4.5 h-4.5" />
                  </button>
                </SheetTrigger>
                <SheetContent side="left" className="w-[280px] p-0">
                  <SidebarContent />
                </SheetContent>
              </Sheet>
            </div>

            <div>
              <h1 className={cn('text-[14px] font-bold leading-tight', T.textPri)}>
                {activeTripId ? 'Trip Intelligence' : 'AI Assistant'}
              </h1>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
                <p className={cn('text-[11px]', T.textMut)}>
                  {locationName ? `Researching ${locationName}` : 'Ready'}
                </p>
              </div>
            </div>
          </div>

          {/* Model/Trip badge */}
          <div className={cn(
            'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[11px] font-medium shrink-0',
            'bg-[#faf8f0] dark:bg-[#141312] border', T.border, T.textMut
          )}>
            <Sparkles className="w-3 h-3 text-[#d97757]" />
            <span className="hidden sm:inline">Multimodal</span>v1
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-8 pb-32 space-y-6">

            {historyLoading ? (
              <div className="flex flex-col items-center justify-center py-24 gap-4">
                <div className="relative w-8 h-8">
                  <div className="absolute inset-0 border-2 border-[#d97757]/20 rounded-full" />
                  <div className="absolute inset-0 border-t-2 border-[#d97757] rounded-full animate-spin" />
                </div>
                <p className={cn('text-[12px]', T.textMut)}>Loading conversation…</p>
              </div>
            ) : messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-24 gap-5 text-center">
                <Logo size={52} variant="default"  />
                <div className="space-y-1.5">
                  <p className={cn('text-[15px] font-semibold', T.textPri)}>
                    What can I help you discover?
                  </p>
                  <p className={cn('text-[13px]', T.textMut)}>
                    Ask about destinations, hotels, itineraries, or local tips.
                  </p>
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <MessageBubble
                  key={msg.id || idx}
                  msg={msg}
                  onImageClick={setSelectedImage}
                  onDelete={() => setItemToDelete({ type: 'message', id: msg.id })}
                  onUpdate={async (txt) => {
                    try {
                      await api.patch(`/ai/chat/message/${msg.id}`, { text: txt });
                      setMessages(prev => prev.map(m => m.id === msg.id ? { ...m, text: txt } : m));
                      toast.success('Message updated');
                    } catch { toast.error('Failed to update'); }
                  }}
                />
              ))
            )}

            {/* Typing indicator */}
            {loading && (
              <div className="flex items-start gap-3 animate-in fade-in duration-200">
                <div className="w-7 h-7 rounded-lg bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0">
                  <Sparkles className="w-3.5 h-3.5 text-[#d97757]" />
                </div>
                <div className={cn(
                  'px-4 py-3 rounded-2xl rounded-tl-sm border',
                  'bg-[#faf8f0] dark:bg-[#141312]', T.border
                )}>
                  <div className="flex items-center gap-1">
                    {[0, 150, 300].map(d => (
                      <span key={d} className="w-1.5 h-1.5 rounded-full bg-[#d97757]/50 animate-bounce"
                        style={{ animationDelay: `${d}ms` }} />
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </div>

        {/* Input */}
        <div className={cn('shrink-0 px-4 pb-4 pt-3 border-t', T.divider, 'bg-white/80 dark:bg-[#1c1b18]/80 backdrop-blur-md')}>
          <div className="max-w-5xl mx-auto">
            <div className={cn(
              'flex items-end gap-3 rounded-2xl border p-3 transition-all duration-200',
              'bg-white dark:bg-[#141312]', T.border,
              'focus-within:border-[#d97757]/50 focus-within:ring-4 focus-within:ring-[#d97757]/8',
              'shadow-[0_2px_16px_rgba(0,0,0,0.06)]'
            )}>
              <textarea
                ref={textareaRef}
                rows={1}
                placeholder={loading ? 'Thinking…' : 'Ask anything about your trip…'}
                value={input}
                onChange={e => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                disabled={loading}
                className={cn(
                  'flex-1 text-[13px] leading-relaxed bg-transparent border-none outline-none resize-none',
                  'min-h-[24px] max-h-[160px]',
                  T.textPri,
                  'placeholder:text-[#7c7269]/50 dark:placeholder:text-[#8a8278]/50',
                  loading && 'opacity-50 cursor-not-allowed'
                )}
                style={{ scrollbarWidth: 'none' }}
              />
              <button
                onClick={handleSend}
                disabled={loading || !input.trim()}
                className={cn(
                  'w-8 h-8 rounded-xl flex items-center justify-center shrink-0 transition-all duration-150',
                  input.trim() && !loading
                    ? 'bg-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_14px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0'
                    : 'bg-[#faf8f0] dark:bg-[#1c1b18] text-[#7c7269]/40 border border-black/[0.07] dark:border-white/[0.06]'
                )}
              >
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className={cn('text-center text-[10px] mt-2', T.textMut)}>
              Press Enter to send · Shift+Enter for new line
            </p>
          </div>
        </div>
      </div>

      {/* ══ IMAGE LIGHTBOX ════════════════════════════════════════════════════ */}
      {selectedImage && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] flex items-center justify-center p-6 animate-in fade-in duration-200"
          style={{ background: 'rgba(26,24,22,0.80)', backdropFilter: 'blur(20px) saturate(1.4)' }}
          onClick={() => setSelectedImage(null)}
        >
          <button
            className="absolute top-5 right-5 w-9 h-9 rounded-xl flex items-center justify-center bg-white/10 hover:bg-white/20 border border-white/10 text-white/70 hover:text-white backdrop-blur-sm transition-all"
            onClick={(e) => { e.stopPropagation(); setSelectedImage(null); }}
          >
            <X className="w-4 h-4" />
          </button>
          <div className="flex flex-col items-center gap-4 animate-in zoom-in-95 duration-200"
            onClick={e => e.stopPropagation()}>
            <div className="rounded-2xl overflow-hidden border border-white/10 shadow-[0_32px_96px_rgba(0,0,0,0.50)] max-w-[88vw] max-h-[80vh]">
              <img src={selectedImage} alt="Enlarged" className="block w-full h-full object-contain max-w-[88vw] max-h-[80vh]" />
            </div>
            <div className="flex items-center gap-2">
              <div className="w-1 h-1 rounded-full bg-[#d97757]" />
              <p className="text-[11px] text-white/40 uppercase tracking-widest">Activity photo</p>
              <div className="w-1 h-1 rounded-full bg-[#d97757]" />
            </div>
          </div>
          <p className="absolute bottom-5 left-1/2 -translate-x-1/2 text-[11px] text-white/25 tracking-wide">
            Click anywhere to close
          </p>
        </div>,
        document.body
      )}

      {/* ══ DELETE DIALOG ═════════════════════════════════════════════════════ */}
      <AlertDialog open={!!itemToDelete} onOpenChange={() => setItemToDelete(null)}>
        <AlertDialogContent className="max-w-[400px]">
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {itemToDelete?.type === 'message' ? 'message' : 'chat'}?</AlertDialogTitle>
            <AlertDialogDescription>
              {itemToDelete?.type === 'message'
                ? 'This will permanently delete this message and its response.'
                : 'This will permanently remove the entire chat session and all its messages.'}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmDelete}
              className="!bg-red-500 !shadow-none hover:!bg-red-600"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

/* ══════════════════════════════════════════════════════════════════════════════
   MESSAGE BUBBLE
══════════════════════════════════════════════════════════════════════════════ */
function MessageBubble({ msg, onImageClick, onDelete, onUpdate }) {
  const isUser      = msg.role === 'user';
  const isSystem    = msg.role === 'system';
  const isAssistant = msg.role === 'assistant';

  const [isEditing, setIsEditing] = useState(false);
  const [editText,  setEditText]  = useState(msg.text || '');

  const handleSave = () => {
    if (editText.trim() !== msg.text) onUpdate(editText);
    setIsEditing(false);
  };

  return (
    <div className={cn('flex items-start gap-2.5 group/msg', isUser && 'flex-row-reverse')}>

      {/* Avatar */}
      {!isSystem && (
        <div className={cn(
          'w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5',
          isUser
            ? 'bg-[#1a1816] dark:bg-[#f0ede6]'
            : 'bg-[#d97757]/10 border border-[#d97757]/20'
        )}>
          {isUser
            ? <User className="w-3.5 h-3.5 text-white dark:text-[#1a1816]" />
            : <Logo size={24} className="" />
          }
        </div>
      )}

      <div className={cn('flex flex-col gap-1 max-w-[90%] sm:max-w-[85%] min-w-0', isUser && 'items-end')}>

        {/* Hover action buttons */}
        {!isSystem && isUser && !isEditing && msg.id && (
          <div className={cn(
            'flex items-center gap-1 opacity-0 group-hover/msg:opacity-100 transition-all duration-150',
            isUser ? 'self-end' : 'self-start'
          )}>
            <button onClick={() => { setIsEditing(true); setEditText(msg.text); }}
              className={cn(
                'w-6 h-6 rounded-lg flex items-center justify-center',
                'bg-white dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06]',
                'text-[#7c7269] hover:text-[#d97757] transition-colors'
              )}>
              <Edit2 className="w-3 h-3" />
            </button>
            <button onClick={onDelete}
              className={cn(
                'w-6 h-6 rounded-lg flex items-center justify-center',
                'bg-white dark:bg-[#1c1b18] border border-black/[0.07] dark:border-white/[0.06]',
                'text-[#7c7269] hover:text-red-500 transition-colors'
              )}>
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}

        {/* Bubble */}
        <div className={cn(
          'px-4 py-3 text-[13px] leading-relaxed break-all sm:break-words overflow-hidden',
          isUser && [
            'rounded-2xl rounded-tr-sm',
            'bg-[#1a1816] dark:bg-[#f0ede6]',
            'text-white dark:text-[#1a1816]',
          ],
          isAssistant && [
            'rounded-2xl rounded-tl-sm border w-full',
            'bg-[#faf8f0] dark:bg-[#141312]',
            'border-black/[0.06] dark:border-white/[0.05]',
          ],
          isSystem && [
            'rounded-xl text-center text-[12px] w-full',
            'bg-red-50 dark:bg-red-500/[0.07] text-red-500',
            'border border-red-200/60 dark:border-red-500/20',
          ]
        )}>

          {isEditing ? (
            <div className="space-y-2.5 min-w-[220px]">
              <textarea
                value={editText}
                onChange={e => setEditText(e.target.value)}
                className="w-full bg-transparent border-none outline-none resize-none text-[13px] text-inherit"
                autoFocus
                rows={Math.max(2, editText.split('\n').length)}
              />
              <div className="flex items-center gap-2 pt-2 border-t border-white/10">
                <button onClick={() => setIsEditing(false)}
                  className="text-[11px] text-white/50 hover:text-white transition-colors">Cancel</button>
                <button onClick={handleSave}
                  className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-medium transition-all">
                  <Check className="w-3 h-3" /> Save
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-1">
              {isUser || isSystem
                ? <p className="whitespace-pre-wrap">{msg.text}</p>
                : (
                  <div className="markdown-content">
                    <ReactMarkdown>{msg.text}</ReactMarkdown>
                  </div>
                )
              }
            </div>
          )}

          {/* Rich data */}
          {msg.data && !isEditing && (
            <div className="mt-3.5 space-y-3 animate-in fade-in duration-300">

              {/* Images */}
              {msg.data.images?.length > 0 && (
                <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                  {msg.data.images
                    .filter(img => !img.includes('svg') && !img.includes('20px'))
                    .slice(0, 5)
                    .map((img, i) => (
                      <div key={i} onClick={() => onImageClick(img)}
                        className="relative shrink-0 group/img cursor-zoom-in">
                        <img src={img} alt=""
                          className="h-36 w-52 rounded-xl object-cover border border-black/[0.07] dark:border-white/[0.06] group-hover/img:scale-[1.02] transition-transform duration-200"
                          onError={e => e.target.parentElement.style.display = 'none'}
                        />
                        <div className="absolute inset-0 rounded-xl bg-black/0 group-hover/img:bg-black/15 transition-all flex items-center justify-center">
                          <Maximize2 className="w-6 h-6 text-white drop-shadow-lg opacity-0 group-hover/img:opacity-100 transition-all" />
                        </div>
                      </div>
                    ))}
                </div>
              )}

              {/* Source link */}
              {msg.data.url && (
                <a href={msg.data.url} target="_blank" rel="noopener noreferrer"
                  className={cn(
                    'flex items-center gap-3 p-3 rounded-xl border transition-all group/link',
                    'bg-white dark:bg-[#1c1b18]',
                    'border-black/[0.07] dark:border-white/[0.06]',
                    'hover:border-[#d97757]/30 hover:shadow-[0_2px_12px_rgba(217,119,87,0.07)]'
                  )}>
                  <div className="w-7 h-7 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
                    <Globe className="w-3.5 h-3.5 text-[#d97757]" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-semibold text-[#d97757] uppercase tracking-widest mb-0.5">Source</p>
                    <p className={cn('text-[12px] font-medium truncate', 'text-[#1a1816] dark:text-[#f0ede6]')}>
                      {msg.data.title || 'Read article'}
                    </p>
                  </div>
                  <ExternalLink className={cn('w-3.5 h-3.5 shrink-0 group-hover/link:text-[#d97757] group-hover/link:translate-x-0.5 transition-all', 'text-[#7c7269] dark:text-[#8a8278]')} />
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ChatAssistant;