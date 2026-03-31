import React, { useState, useEffect, useContext, useRef } from 'react';
import { useParams } from 'react-router-dom';
import {
  Users, Copy, ThumbsUp, ThumbsDown, Crown, UserPlus,
  DollarSign, Check, Plus, MessageSquare, Sparkles,
  ShieldCheck, X, UserMinus, Receipt, Send, Info,
  TrendingUp, HandCoins, CheckCircle2, AlertCircle,
  ArrowRight, Loader2, LayoutDashboard, Clock,
} from 'lucide-react';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ScrollArea } from '@/components/ui/scroll-area';
import Logo from '../components/Logo';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

// ─── Shared tokens (mirrors Dashboard exactly) ─────────────────────────────────
const inputCls = cn(
  'w-full h-10 px-3.5 rounded-xl text-[13px]',
  'bg-[#faf8f0] dark:bg-[#141312]',
  'border border-black/[0.09] dark:border-white/[0.08]',
  'text-[#1a1816] dark:text-[#f0ede6]',
  'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
  'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
  'transition-all duration-150'
);

const labelCls = 'block text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] mb-1.5';

// Section header — matches Dashboard "Quick access" / "Your trips" style
const SectionHeading = ({ icon: Icon, children, right }) => (
  <div className="flex items-center justify-between mb-4">
    <h2 className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest flex items-center gap-2">
      {Icon && <Icon className="w-3.5 h-3.5" />}
      {children}
    </h2>
    {right}
  </div>
);

// Card shell — identical border/bg/radius to TripCard / quick-action cards
const Card = ({ className, children, ...props }) => (
  <div
    className={cn(
      'rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]',
      className
    )}
    {...props}
  >
    {children}
  </div>
);

// Icon container — matches quick-action icon style
const IconBox = ({ icon: Icon, className }) => (
  <div className={cn('w-8 h-8 rounded-xl flex items-center justify-center', className)}>
    <Icon className="w-4 h-4" />
  </div>
);

// Primary CTA — matches "New trip" / "Plan my first trip" buttons
const PrimaryBtn = ({ children, className, ...props }) => (
  <button
    className={cn(
      'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl',
      'text-[13px] font-semibold bg-[#d97757] text-white',
      'shadow-[0_2px_12px_rgba(217,119,87,0.30)]',
      'hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0',
      'disabled:opacity-50 disabled:pointer-events-none transition-all duration-150',
      className
    )}
    {...props}
  >
    {children}
  </button>
);

// Ghost row button — matches trip-action icons in TripCard
const GhostBtn = ({ children, className, ...props }) => (
  <button
    className={cn(
      'flex items-center justify-center gap-1.5 rounded-lg text-[12px] font-medium',
      'text-[#7c7269] dark:text-[#8a8278]',
      'hover:bg-black/[0.05] dark:hover:bg-white/[0.05]',
      'hover:text-[#1a1816] dark:hover:text-[#f0ede6]',
      'transition-all duration-150',
      className
    )}
    {...props}
  >
    {children}
  </button>
);

const CountPill = ({ n }) => (
  <span className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] px-2.5 py-0.5 rounded-full border border-black/[0.07] dark:border-white/[0.06]">
    {n}
  </span>
);

// Skeleton — matches SkeletonCard
const Skeleton = ({ className }) => (
  <div className={cn('rounded-xl bg-black/[0.04] dark:bg-white/[0.04] animate-pulse', className)} />
);

// Tab bar — matches the pattern across other pages
const TABS = [
  { id: 'members',  label: 'Members',   icon: Users         },
  { id: 'chat',     label: 'Chat',      icon: MessageSquare },
  { id: 'voting',   label: 'Voting',    icon: ThumbsUp      },
  { id: 'split',    label: 'Expenses',  icon: Receipt       },
  { id: 'ai',       label: 'AI Helper', icon: Sparkles      },
];

// ══════════════════════════════════════════════════════════════════════════════
// GROUP TRIP
// ══════════════════════════════════════════════════════════════════════════════
const GroupTrip = () => {
  const { id: tripId } = useParams();
  const { user } = useContext(AuthContext);

  const [activeTab,       setActiveTab]       = useState('members');
  const [pageLoading,     setPageLoading]     = useState(true);
  const [group,           setGroup]           = useState(null);
  const [members,         setMembers]         = useState([]);
  const [isAdmin,         setIsAdmin]         = useState(false);
  const [pendingRequests, setPendingRequests] = useState([]);
  const [requestsCount,   setRequestsCount]   = useState(0);
  const [groupName,       setGroupName]       = useState('');
  const [inviteCode,      setInviteCode]      = useState('');
  const [copied,          setCopied]          = useState(false);
  const [aiLoading,       setAiLoading]       = useState(false);
  const [messages,        setMessages]        = useState([]);
  const [newMessage,      setNewMessage]      = useState('');
  const [chatLoading,     setChatLoading]     = useState(false);
  const [votes,           setVotes]           = useState([]);
  const [activityName,    setActivityName]    = useState('');
  const [splitData,       setSplitData]       = useState(null);
  const [expenseForm,     setExpenseForm]     = useState({ description: '', amount: '', category: 'General' });
  const [aiStep,            setAiStep]          = useState(0);
  const chatEndRef = useRef(null);
  const lastMsgCount = useRef(0);
  const aiSteps = [
    "Scanning trip history...",
    "Analyzing group dynamics...",
    "Calculating fair balances...",
    "Consulting local guides...",
    "Optimizing suggestions..."
  ];

  // AI thinking text cycler
  useEffect(() => {
    let interval;
    if (aiLoading) {
      interval = setInterval(() => {
        setAiStep(prev => (prev + 1) % aiSteps.length);
      }, 2000);
    } else {
      setAiStep(0);
    }
    return () => clearInterval(interval);
  }, [aiLoading]);

  // ── Lifecycle ──────────────────────────────────────────────────────────────
  useEffect(() => {
    fetchGroupData();
    const iv = setInterval(fetchGroupData, 30000);
    return () => clearInterval(iv);
  }, [tripId]);

  useEffect(() => {
    if (!group) return;
    const gid = group.group_id;
    let iv;
    if (activeTab === 'chat')   { fetchChat();              iv = setInterval(fetchChat, 3000); }
    if (activeTab === 'voting') { fetchVotes(gid);          iv = setInterval(() => fetchVotes(gid), 10000); }
    if (activeTab === 'split')  { fetchSplitOverview(gid);  iv = setInterval(() => fetchSplitOverview(gid), 10000); }
    if (activeTab === 'members' && isAdmin) fetchRequests();
    return () => clearInterval(iv);
  }, [activeTab, group?.group_id, isAdmin]);

  useEffect(() => {
    if (activeTab === 'chat') {
      const hasNewMessages = messages.length > lastMsgCount.current;
      const isInitialLoad = lastMsgCount.current === 0 && messages.length > 0;

      if (hasNewMessages || isInitialLoad) {
        setTimeout(() => {
          chatEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }, 100);
      }
    }
    lastMsgCount.current = messages.length;
  }, [messages, activeTab]);

  // ── Fetchers ───────────────────────────────────────────────────────────────
  const fetchGroupData = async () => {
    try {
      const { data } = await api.get(`/group/trip/${tripId}`);
      setGroup(data.group); setMembers(data.members || []);
      setIsAdmin(data.isAdmin); setRequestsCount(data.pendingCount || 0);
      if (data.group) setInviteCode(data.group.invite_code);
    } catch {}
    finally { setPageLoading(false); }
  };
  const fetchRequests      = async () => { if (!group || !isAdmin) return; try { const { data } = await api.get(`/group/${group.group_id}/requests`);     setPendingRequests(data.requests || []); } catch {} };
  const fetchChat          = async () => { if (!group) return;             try { const { data } = await api.get(`/group/${group.group_id}/chat`);          setMessages(data.messages || []);       } catch {} };
  const fetchVotes         = async (id) => {                               try { const { data } = await api.get(`/group/${id}/votes`);                    setVotes(data.votes || []);             } catch {} };
  const fetchSplitOverview = async (id) => {                               try { const { data } = await api.get(`/group/${id}/split-overview`);           setSplitData(data);                     } catch {} };

  // ── Actions ────────────────────────────────────────────────────────────────
  const handleCreateGroup = async () => {
    if (!groupName) return;
    try { const { data } = await api.post('/group/create', { trip_id: tripId, group_name: groupName }); toast.success('Group created! Code: ' + data.invite_code); fetchGroupData(); }
    catch (err) { toast.error(err.response?.data?.error || 'Failed to create group.'); }
  };
  const handleApprove     = async (rid) => { try { await api.post(`/group/${group.group_id}/approve/${rid}`); toast.success('Member joined!');    fetchRequests(); fetchGroupData(); } catch {} };
  const handleReject      = async (rid) => { try { await api.post(`/group/${group.group_id}/reject/${rid}`);  toast.info('Request rejected.');    fetchRequests(); } catch {} };
  const handleSendMessage = async (e) => {
    e.preventDefault();
    if (!newMessage.trim() || !group) return;
    setChatLoading(true);
    try { await api.post(`/group/${group.group_id}/chat`, { message: newMessage }); setNewMessage(''); fetchChat(); }
    catch { toast.error('Failed to send.'); }
    finally { setChatLoading(false); }
  };
  const handleVote = async (activity, voteType) => {
    if (!group || !activity) return;
    try { await api.post(`/group/${group.group_id}/vote`, { activity_name: activity, vote: voteType }); fetchVotes(group.group_id); } catch {}
  };
  const handleAddSplit = async (e) => {
    e.preventDefault();
    if (!expenseForm.description || !expenseForm.amount || !group) return;
    try { await api.post(`/group/${group.group_id}/split`, expenseForm); toast.success('Expense added!'); setExpenseForm({ description: '', amount: '', category: 'General' }); fetchSplitOverview(group.group_id); }
    catch { toast.error('Failed to add.'); }
  };
  const handleAiAssist = async (type) => {
    if (!group) return; setAiLoading(true);
    try { await api.post(`/group/${group.group_id}/ai-assist`, { prompt: `Help us with ${type}`, context_type: type }); toast.success('AI responded in chat!'); setActiveTab('chat'); fetchChat(); }
    catch { toast.error('AI assistant is busy.'); }
    finally { setAiLoading(false); }
  };
  const handleMarkPaid = async (splitId) => {
    try { await api.patch(`/group/${group.group_id}/split/${splitId}/paid`); toast.success('Marked as paid!'); fetchSplitOverview(group.group_id); } catch {}
  };
  const handleSettleUp = async (fromId, toId) => {
    if (!group) return;
    try { await api.post(`/group/${group.group_id}/settle-up`, { from_user_id: fromId, to_user_id: toId }); toast.success('Settled!'); fetchSplitOverview(group.group_id); fetchChat(); }
    catch { toast.error('Failed to settle.'); }
  };
  const copyCode = () => {
    navigator.clipboard.writeText(inviteCode);
    setCopied(true); toast.success('Invite code copied!');
    setTimeout(() => setCopied(false), 2000);
  };

  // ── Full-page loading ──────────────────────────────────────────────────────
  if (pageLoading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
      <div className="w-10 h-10 rounded-full border-[3px] border-[#d97757]/20 border-t-[#d97757] animate-spin" />
      <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Loading group…</p>
    </div>
  );

  // ── Create group ───────────────────────────────────────────────────────────
  if (!group) return (
    <div className="space-y-10 animate-in fade-in duration-500">
      <div className="pb-8 border-b border-black/[0.06] dark:border-white/[0.05]">
        <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6] mb-1">Create a trip group</h1>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Plan together, split costs and chat — all in one place.</p>
      </div>

      <div className="max-w-md">
        <Card className="p-6 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-black/[0.05] dark:border-white/[0.05]">
            <IconBox icon={Users} className="bg-[#d97757]/10 text-[#d97757]" />
            <div>
              <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">New group</p>
              <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">Invite friends with a join code</p>
            </div>
          </div>
          <div>
            <label className={labelCls}>Group name</label>
            <input
              placeholder="e.g. Euro Trip 2025"
              className={inputCls}
              value={groupName}
              onChange={e => setGroupName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleCreateGroup()}
            />
          </div>
          <PrimaryBtn onClick={handleCreateGroup} disabled={!groupName} className="w-full">
            <Plus className="w-4 h-4" /> Create group
          </PrimaryBtn>
          <p className="text-[11px] text-center text-[#7c7269] dark:text-[#8a8278]">Only the trip owner can create the group.</p>
        </Card>
      </div>
    </div>
  );

  // ════════════════════════════════════════════════════════════════════════════
  // MAIN VIEW
  // ════════════════════════════════════════════════════════════════════════════
  return (
    <div className="space-y-8 animate-in fade-in duration-500 pb-20">

      {/* ── Header — same layout as Dashboard welcome ── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5 mb-1">
            <IconBox icon={Users} className="bg-[#d97757]/10 text-[#d97757]" />
            <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
              {group.group_name}
            </h1>
          </div>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-[44px]">
            {members.length} member{members.length !== 1 ? 's' : ''} · Collaborative trip dashboard
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Invite code — mirrors trip budget pill style */}
          <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
            <span className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278]">Join code</span>
            <code className="font-mono text-[13px] font-bold text-[#d97757] tracking-wider">{inviteCode}</code>
            <button
              onClick={copyCode}
              className="text-[#7c7269] hover:text-[#d97757] transition-colors duration-150"
              title="Copy code"
            >
              {copied
                ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                : <Copy className="w-3.5 h-3.5" />}
            </button>
          </div>

          {isAdmin && requestsCount > 0 && (
            <button
              onClick={() => { setActiveTab('members'); fetchRequests(); }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-semibold bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/15 transition-all duration-150"
            >
              <UserPlus className="w-3.5 h-3.5" />
              {requestsCount} pending
            </button>
          )}
        </div>
      </div>

      {/* ── Tab bar — scrollable, same pill style as other pages ── */}
      <div className="overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0 no-scrollbar">
        <div className="flex items-center gap-1 p-1 rounded-xl border border-black/[0.07] dark:border-white/[0.06] bg-[#faf8f0] dark:bg-[#141312] w-fit min-w-max">
          {TABS.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={cn(
                'flex items-center gap-2 px-4 py-2 rounded-lg text-[12px] font-medium whitespace-nowrap transition-all duration-150',
                activeTab === t.id
                  ? 'bg-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.30)]'
                  : 'text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
              )}
            >
              <t.icon className="w-3.5 h-3.5 shrink-0" />
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════ TAB PANELS ══════════════════════════ */}

      {/* ──────────── MEMBERS ──────────── */}
      {activeTab === 'members' && (
        <div className="space-y-10 animate-in fade-in duration-200">

          {/* Member list */}
          <div>
            <SectionHeading icon={Users} right={<CountPill n={members.length} />}>
              Group members
            </SectionHeading>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {members.map(m => (
                <Card
                  key={m.user_id}
                  className="group flex items-center justify-between p-4 hover:border-[#d97757]/25 hover:shadow-[0_2px_16px_rgba(217,119,87,0.07)] transition-all duration-200"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar className="w-9 h-9 shrink-0 border border-black/[0.06] dark:border-white/[0.05]">
                      <AvatarImage src={m.avatar_url} />
                      <AvatarFallback className="bg-[#d97757]/10 text-[#d97757] font-semibold text-[12px]">
                        {m.name?.[0]?.toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] flex items-center gap-1.5 truncate">
                        {m.name}
                        {m.role === 'admin' && <Crown className="w-3 h-3 text-amber-500 shrink-0" />}
                      </p>
                      <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate">{m.email}</p>
                    </div>
                  </div>
                  {isAdmin && m.user_id !== user?.user_id && (
                    <GhostBtn className="w-7 h-7 shrink-0 ml-2 hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-500">
                      <UserMinus className="w-3.5 h-3.5" />
                    </GhostBtn>
                  )}
                </Card>
              ))}
            </div>
          </div>

          {/* Join requests (admin only) */}
          {isAdmin && (
            <div>
              <SectionHeading icon={UserPlus} right={pendingRequests.length > 0 && <CountPill n={pendingRequests.length} />}>
                Join requests
              </SectionHeading>
              {pendingRequests.length === 0 ? (
                <Card className="flex flex-col items-center justify-center py-14 text-center">
                  <IconBox icon={ShieldCheck} className="bg-[#d97757]/10 text-[#d97757] mb-4 w-12 h-12 rounded-2xl" />
                  <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1">All clear</p>
                  <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">No pending join requests.</p>
                </Card>
              ) : (
                <div className="space-y-2">
                  {pendingRequests.map(r => (
                    <Card key={r.request_id} className="flex items-center justify-between p-4 border-emerald-500/20 bg-emerald-500/[0.02]">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-full bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-semibold text-[13px] shrink-0">
                          {r.name?.[0]?.toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{r.name}</p>
                          <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">Wants to join the trip</p>
                        </div>
                      </div>
                      <div className="flex gap-2 shrink-0 ml-3">
                        <button
                          onClick={() => handleApprove(r.request_id)}
                          className="h-8 px-3.5 rounded-lg text-[12px] font-semibold bg-emerald-500 text-white hover:bg-emerald-600 transition-colors duration-150"
                        >
                          Approve
                        </button>
                        <GhostBtn
                          onClick={() => handleReject(r.request_id)}
                          className="w-8 h-8 border border-black/[0.07] dark:border-white/[0.06] hover:bg-red-50 dark:hover:bg-red-500/10 hover:text-red-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </GhostBtn>
                      </div>
                    </Card>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* ──────────── CHAT ──────────── */}
      {activeTab === 'chat' && (
        <div className="animate-in fade-in duration-200">
          <SectionHeading icon={MessageSquare}>
            Live group chat
            <span className="ml-1 w-2 h-2 rounded-full bg-emerald-500 animate-pulse inline-block" />
          </SectionHeading>

          <Card className="flex flex-col overflow-hidden" style={{ height: 'min(620px, 78vh)' }}>
            <ScrollArea className="flex-1">
              <div className="p-5 space-y-4 bg-[#fffdf5]/40 dark:bg-transparent min-h-full flex flex-col justify-end">
                {messages.length === 0 && (
                  <div className="flex flex-col items-center justify-center py-20 gap-3 opacity-60">
                    <IconBox icon={MessageSquare} className="bg-[#d97757]/10 text-[#d97757] w-12 h-12 rounded-2xl" />
                    <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">No messages yet — say hello!</p>
                  </div>
                )}
                {messages.map((m, i) => {
                  const isMe = m.user_id === user?.user_id;
                  if (m.message_type === 'system' || m.message_type === 'ai') return (
                    <div key={m.message_id || i} className="flex justify-center">
                      <div className={cn(
                        'inline-flex items-start gap-2 px-4 py-2.5 rounded-xl text-[12px] max-w-[88%]',
                        m.message_type === 'ai'
                          ? 'bg-[#d97757]/10 text-[#d97757] border border-[#d97757]/15'
                          : 'bg-black/[0.04] dark:bg-white/[0.04] text-[#7c7269] dark:text-[#8a8278]'
                      )}>
                        {m.message_type === 'ai' && <Sparkles className="w-3.5 h-3.5 mt-0.5 shrink-0" />}
                        <span className="leading-relaxed whitespace-pre-wrap">{m.message_text}</span>
                      </div>
                    </div>
                  );
                  return (
                    <div key={m.message_id || i} className={cn('flex flex-col gap-1', isMe ? 'items-end' : 'items-start')}>
                      {!isMe && (
                        <span className="text-[10px] font-medium text-[#7c7269] dark:text-[#8a8278] px-1">{m.name}</span>
                      )}
                      <div className={cn(
                        'px-4 py-2.5 text-[13px] leading-relaxed max-w-[78%] sm:max-w-[65%]',
                        isMe
                          ? 'bg-[#1a1816] dark:bg-[#f0ede6] text-[#f0ede6] dark:text-[#1a1816] rounded-2xl rounded-br-sm'
                          : 'bg-white dark:bg-[#252420] border border-black/[0.06] dark:border-white/[0.05] text-[#1a1816] dark:text-[#f0ede6] rounded-2xl rounded-bl-sm'
                      )}>
                        {m.message_text}
                      </div>
                      <span className="text-[10px] text-[#7c7269]/50 dark:text-[#8a8278]/50 px-1">
                        {new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  );
                })}
                <div ref={chatEndRef} />
              </div>
            </ScrollArea>

            {/* Input bar */}
            <div className="shrink-0 p-4 border-t border-black/[0.06] dark:border-white/[0.05] bg-white dark:bg-[#1c1b18]">
              <form onSubmit={handleSendMessage}>
                <div className="relative">
                  <input
                    placeholder="Type a message…"
                    className={cn(inputCls, 'h-11 pr-12')}
                    value={newMessage}
                    onChange={e => setNewMessage(e.target.value)}
                  />
                  <button
                    type="submit"
                    disabled={!newMessage.trim() || chatLoading}
                    className="absolute right-2 top-1.5 w-8 h-8 flex items-center justify-center rounded-lg bg-[#d97757] text-white shadow-[0_2px_8px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_14px_rgba(217,119,87,0.40)] hover:-translate-y-px active:translate-y-0 disabled:opacity-40 disabled:pointer-events-none transition-all duration-150"
                  >
                    {chatLoading
                      ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      : <Send className="w-3.5 h-3.5" />}
                  </button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}

      {/* ──────────── VOTING ──────────── */}
      {activeTab === 'voting' && (
        <div className="space-y-8 animate-in fade-in duration-200">

          {/* Suggest */}
          <div>
            <SectionHeading icon={Plus}>Suggest an activity</SectionHeading>
            <Card className="p-5 space-y-4 max-w-md">
              <div>
                <label className={labelCls}>Activity name</label>
                <input
                  placeholder="e.g. Scuba diving, Brewery tour…"
                  className={inputCls}
                  value={activityName}
                  onChange={e => setActivityName(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { handleVote(activityName, 'up'); setActivityName(''); } }}
                />
              </div>
              <PrimaryBtn
                onClick={() => { handleVote(activityName, 'up'); setActivityName(''); }}
                disabled={!activityName}
                className="w-full"
              >
                <Plus className="w-4 h-4" /> Add to leaderboard
              </PrimaryBtn>
            </Card>
          </div>

          {/* Leaderboard */}
          <div>
            <SectionHeading icon={TrendingUp} right={votes.length > 0 && <CountPill n={votes.length} />}>
              Live leaderboard
            </SectionHeading>
            {votes.length === 0 ? (
              <Card className="flex flex-col items-center justify-center py-16 text-center">
                <IconBox icon={ThumbsUp} className="bg-[#d97757]/10 text-[#d97757] w-12 h-12 rounded-2xl mb-4" />
                <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1">No suggestions yet</p>
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Be the first to suggest an activity above.</p>
              </Card>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {votes.map((v, i) => {
                  const total = (v.upvotes || 0) + (v.downvotes || 0);
                  const pct   = total ? Math.round((v.upvotes / total) * 100) : 0;
                  return (
                    <Card
                      key={i}
                      className="group p-5 hover:border-[#d97757]/25 hover:shadow-[0_2px_16px_rgba(217,119,87,0.07)] transition-all duration-200"
                    >
                      <div className="flex items-start justify-between gap-3 mb-3">
                        <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-snug">
                          {v.activity_name}
                        </p>
                        {i === 0 && (
                          <span className="shrink-0 inline-flex items-center px-2 py-0.5 rounded-full bg-[#d97757]/10 text-[#d97757] text-[10px] font-semibold">
                            Top
                          </span>
                        )}
                      </div>

                      {/* Progress bar */}
                      <div className="h-1.5 rounded-full bg-black/[0.05] dark:bg-white/[0.05] overflow-hidden mb-3">
                        <div
                          className="h-full rounded-full bg-[#d97757] transition-all duration-700"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3 text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                          <span className="flex items-center gap-1">
                            <Check className="w-3 h-3 text-emerald-500" />{v.upvotes}
                          </span>
                          <span className="flex items-center gap-1">
                            <X className="w-3 h-3 text-red-400" />{v.downvotes}
                          </span>
                        </div>
                        <div className="flex gap-1">
                          <GhostBtn
                            onClick={() => handleVote(v.activity_name, 'up')}
                            className="w-8 h-8 text-emerald-500 hover:bg-emerald-500/10 rounded-lg"
                          >
                            <ThumbsUp className="w-3.5 h-3.5" />
                          </GhostBtn>
                          <GhostBtn
                            onClick={() => handleVote(v.activity_name, 'down')}
                            className="w-8 h-8 text-red-400 hover:bg-red-500/10 rounded-lg"
                          >
                            <ThumbsDown className="w-3.5 h-3.5" />
                          </GhostBtn>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ──────────── EXPENSES ──────────── */}
      {activeTab === 'split' && (
        <div className="space-y-8 animate-in fade-in duration-200">

          {/* Stats row — mirrors quick-action cards */}
          <div>
            <SectionHeading icon={LayoutDashboard}>Overview</SectionHeading>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: 'Trip total',       value: `₹${splitData?.total_expenses?.toLocaleString() || '0'}`,   icon: DollarSign,   accent: false },
                { label: 'Per person',        value: `₹${splitData?.per_person?.toLocaleString()      || '0'}`,  icon: HandCoins,    accent: true  },
                { label: 'Expenses logged',  value: splitData?.expenses?.length || 0,                           icon: Receipt,      accent: false },
                { label: 'Pending balances', value: splitData?.suggested_settlements?.length || 0,              icon: AlertCircle,  accent: false },
              ].map((s, i) => (
                <Card
                  key={i}
                  className={cn(
                    'group flex flex-col gap-2.5 p-4 hover:border-[#d97757]/25 hover:shadow-[0_2px_16px_rgba(217,119,87,0.07)] transition-all duration-200',
                    s.accent && 'bg-[#d97757] border-[#d97757] dark:bg-[#d97757] dark:border-[#d97757]'
                  )}
                >
                  <div className={cn(
                    'w-8 h-8 rounded-xl flex items-center justify-center group-hover:scale-110 transition-transform duration-200',
                    s.accent ? 'bg-white/20' : 'bg-[#d97757]/10 dark:bg-[#d97757]/15'
                  )}>
                    <s.icon className={cn('w-4 h-4', s.accent ? 'text-white' : 'text-[#d97757]')} />
                  </div>
                  <div>
                    <p className={cn('text-[18px] font-bold tracking-tight leading-none mb-1', s.accent ? 'text-white' : 'text-[#1a1816] dark:text-[#f0ede6]')}>
                      {s.value}
                    </p>
                    <p className={cn('text-[11px]', s.accent ? 'text-white/70' : 'text-[#7c7269] dark:text-[#8a8278]')}>
                      {s.label}
                    </p>
                  </div>
                </Card>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">

            {/* Left: Add expense form */}
            <div className="lg:col-span-4 space-y-5">
              <SectionHeading icon={Plus}>Add expense</SectionHeading>
              <Card className="p-5 space-y-4">
                <form onSubmit={handleAddSplit} className="space-y-3">
                  <div>
                    <label className={labelCls}>Description</label>
                    <input placeholder="Dinner, taxi, hotel…" className={inputCls} value={expenseForm.description} onChange={e => setExpenseForm({ ...expenseForm, description: e.target.value })} />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Amount (₹)</label>
                      <input type="number" placeholder="0" className={inputCls} value={expenseForm.amount} onChange={e => setExpenseForm({ ...expenseForm, amount: e.target.value })} />
                    </div>
                    <div>
                      <label className={labelCls}>Category</label>
                      <Select
                        value={expenseForm.category}
                        onValueChange={val => setExpenseForm({ ...expenseForm, category: val })}
                      >
                        <SelectTrigger className="mt-0">
                          <SelectValue placeholder="Category" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="General">General</SelectItem>
                          <SelectItem value="Food">Food</SelectItem>
                          <SelectItem value="Hotels">Hotels</SelectItem>
                          <SelectItem value="Activities">Activities</SelectItem>
                          <SelectItem value="Transport">Transport</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                  <PrimaryBtn type="submit" disabled={!expenseForm.description || !expenseForm.amount} className="w-full">
                    <Plus className="w-4 h-4" /> Split equally
                  </PrimaryBtn>
                </form>
              </Card>

              {/* Net balances */}
              <SectionHeading icon={Users}>Member balances</SectionHeading>
              <div className="space-y-2">
                {splitData?.members?.map((m, i) => {
                  const isMe = m.user_id === user?.user_id;
                  const pos  = m.net_balance >= 0;
                  return (
                    <Card key={m.user_id || i} className="flex items-center justify-between p-3.5 hover:border-[#d97757]/25 transition-all duration-200">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar className="w-8 h-8 shrink-0 border border-black/[0.05]">
                          <AvatarImage src={m.avatar_url} />
                          <AvatarFallback className="bg-[#d97757]/10 text-[#d97757] text-[11px] font-semibold">{m.name?.[0]}</AvatarFallback>
                        </Avatar>
                        <p className="text-[13px] font-medium text-[#1a1816] dark:text-[#f0ede6] truncate">
                          {isMe ? 'You' : m.name}
                        </p>
                      </div>
                      <div className="flex flex-col items-end shrink-0">
                        <span className={cn('text-[12px] font-bold leading-none', pos ? 'text-emerald-600' : 'text-red-400')}>
                          {pos ? '+' : '−'}₹{Math.abs(m.net_balance).toFixed(0)}
                        </span>
                        <span className="text-[9px] uppercase tracking-wider font-semibold opacity-60 mt-0.5">
                          {pos ? 'is owed' : 'owes'}
                        </span>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </div>

            {/* Right: Settlements + Log */}
            <div className="lg:col-span-8 space-y-8">

              {/* Settlements */}
              <div>
                <SectionHeading icon={HandCoins}>Suggested settlements</SectionHeading>
                {!splitData?.suggested_settlements?.length ? (
                  <Card className="flex items-center justify-center gap-3 py-10">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" />
                    <p className="text-[13px] font-medium text-[#7c7269] dark:text-[#8a8278]">Everyone is settled up!</p>
                  </Card>
                ) : (
                  <div className="space-y-2">
                    {splitData.suggested_settlements.map((s, i) => {
                      const isPayer    = s.from_id === user?.user_id;
                      const isReceiver = s.to_id   === user?.user_id;
                      return (
                        <Card
                          key={i}
                          className={cn(
                            'flex items-center justify-between gap-4 p-4',
                            isPayer    ? 'border-red-500/20     bg-red-500/[0.02]'
                            : isReceiver? 'border-emerald-500/20  bg-emerald-500/[0.02]'
                            :             ''
                          )}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <IconBox
                              icon={HandCoins}
                              className={cn('shrink-0', isPayer ? 'bg-red-500/10 text-red-500' : 'bg-emerald-500/10 text-emerald-500')}
                            />
                            <p className="text-[13px] text-[#1a1816] dark:text-[#f0ede6]">
                              {isPayer
                                ? <><span className="font-semibold text-red-500">You</span> pay <span className="font-semibold">{s.to_name}</span></>
                                : isReceiver
                                  ? <><span className="font-semibold text-emerald-600">{s.from_name}</span> pays <span className="font-semibold">you</span></>
                                  : <><span className="font-semibold">{s.from_name}</span> pays <span className="font-semibold">{s.to_name}</span></>}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className={cn('text-[15px] font-bold', isPayer ? 'text-red-500' : 'text-emerald-600')}>
                              ₹{s.amount?.toLocaleString()}
                            </span>
                            {(isReceiver || isAdmin) && (
                              <button
                                onClick={() => handleSettleUp(s.from_id, s.to_id)}
                                className="h-8 px-3.5 rounded-lg text-[12px] font-semibold bg-emerald-500 text-white hover:bg-emerald-600 transition-colors duration-150"
                              >
                                Confirm
                              </button>
                            )}
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Expense log */}
              <div>
                <SectionHeading icon={Receipt} right={splitData?.expenses?.length > 0 && <CountPill n={`${splitData.expenses.length} bills`} />}>
                  Expense log
                </SectionHeading>
                {!splitData?.expenses?.length ? (
                  <Card className="flex flex-col items-center justify-center py-16 text-center">
                    <IconBox icon={Receipt} className="bg-[#d97757]/10 text-[#d97757] w-12 h-12 rounded-2xl mb-4" />
                    <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1">No expenses yet</p>
                    <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Add your first shared expense on the left.</p>
                  </Card>
                ) : (
                  <div className="space-y-2 max-h-[520px] overflow-y-auto pr-0.5">
                    {splitData.expenses.map((e, i) => (
                      <Card key={e.expense_id || i} className="p-4 hover:border-[#d97757]/20 transition-all duration-200">
                        <div className="flex items-center justify-between gap-4 mb-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <IconBox
                              icon={e.category === 'Food' ? Receipt : e.category === 'Transport' ? TrendingUp : DollarSign}
                              className="shrink-0 bg-[#d97757]/10 text-[#d97757]"
                            />
                            <div className="min-w-0">
                              <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate">{e.description}</p>
                              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                                Paid by <span className="font-medium">{e.paid_by_name}</span> &middot; {new Date(e.created_at).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <p className="text-[15px] font-bold text-[#1a1816] dark:text-[#f0ede6] shrink-0">
                            ₹{parseFloat(e.amount).toLocaleString()}
                          </p>
                        </div>

                        {/* Share chips */}
                        {splitData.splits?.filter(s => s.expense_id === e.expense_id).length > 0 && (
                          <div className="flex flex-wrap gap-1.5 pt-3 border-t border-black/[0.04] dark:border-white/[0.04]">
                            {splitData.splits.filter(s => s.expense_id === e.expense_id).map(s => (
                              <div
                                key={s.split_id}
                                onClick={() => !s.is_paid && (e.paid_by === user?.user_id || isAdmin) && handleMarkPaid(s.split_id)}
                                className={cn(
                                  'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-all duration-150',
                                  s.is_paid
                                    ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600'
                                    : (e.paid_by === user?.user_id || isAdmin)
                                      ? 'bg-amber-500/5 border-amber-500/20 text-amber-600 cursor-pointer hover:border-amber-500/40'
                                      : 'bg-black/[0.03] dark:bg-white/[0.03] border-transparent text-[#7c7269] dark:text-[#8a8278]'
                                )}
                              >
                                {s.is_paid
                                  ? <CheckCircle2 className="w-3 h-3 shrink-0" />
                                  : <Clock className="w-3 h-3 shrink-0" />}
                                {s.user_name}: ₹{parseFloat(s.amount).toFixed(0)}
                              </div>
                            ))}
                          </div>
                        )}
                      </Card>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ──────────── AI HELPER ──────────── */}
      {activeTab === 'ai' && (
        <div className="space-y-8 animate-in fade-in duration-200">

          {/* Hero card */}
          <Card className={cn(
            'relative overflow-hidden p-8 flex flex-col sm:flex-row items-center gap-8 transition-all duration-500',
            aiLoading && 'shadow-[0_8px_40px_rgba(217,119,87,0.15)]'
          )}>
            {/* Subtle radial glow */}
            <div className="absolute inset-0 bg-gradient-to-br from-[#d97757]/[0.04] to-transparent pointer-events-none" />

            <div className={cn(
              'relative w-24 h-24 rounded-[30px] flex items-center justify-center shrink-0 transition-all duration-700',
              aiLoading 
                ? 'bg-white dark:bg-[#1a1816] shadow-[0_0_50px_rgba(217,119,87,0.2)] border border-[#d97757]/20 scale-105' 
                : 'bg-[#d97757]/10'
            )}>
              {/* Core Pulse Effect */}
              {aiLoading && (
                <div className="absolute inset-0 rounded-[30px] bg-[#d97757]/10 animate-pulse" />
              )}
              
              {/* Integrated Spin Ring */}
              {aiLoading && (
                <div className="absolute inset-[-4px] rounded-full border-2 border-transparent border-t-[#d97757] animate-spin [animation-duration:1.5s]" />
              )}

              <div className={cn("relative z-10 transition-all duration-500", aiLoading ? "scale-110" : "opacity-80")}>
                <Logo size={42} animated={false} variant="flat" />
              </div>

              {aiLoading && (
                <div className="absolute -top-3 -right-3 px-3 py-1 rounded-full bg-[#d97757] text-white text-[10px] font-bold shadow-xl shadow-[#d97757]/30 animate-bounce tracking-tight border border-white/20">
                  THINKING...
                </div>
              )}
            </div>

            <div className="text-center sm:text-left flex-1 min-w-0">
              <div className="flex items-center gap-3 justify-center sm:justify-start mb-1.5">
                <h2 className="text-[22px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
                  {aiLoading ? 'AI Concierge is thinking' : 'AI Group Concierge'}
                </h2>
                {aiLoading && (
                  <div className="flex gap-1 items-end pb-1.5">
                    <span className="w-1.5 h-1.5 bg-[#d97757] rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 bg-[#d97757] rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 bg-[#d97757] rounded-full animate-bounce" />
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <div className="h-6 overflow-hidden">
                  <p className={cn(
                    "text-[14px] font-medium transition-all duration-500",
                    aiLoading ? "text-[#d97757]" : "text-[#7c7269] dark:text-[#8a8278]"
                  )}>
                    {aiLoading ? aiSteps[aiStep] : 'Settle debts, optimize routes, and discover hidden local gems.'}
                  </p>
                </div>
                {aiLoading && (
                  <div className="flex gap-1 items-center animate-in fade-in slide-in-from-top-1 duration-300">
                    <span className="w-1 h-1 bg-[#d97757] rounded-full animate-pulse [animation-duration:800ms] [animation-delay:0ms]" />
                    <span className="w-1 h-1 bg-[#d97757] rounded-full animate-pulse [animation-duration:800ms] [animation-delay:200ms]" />
                    <span className="w-1 h-1 bg-[#d97757] rounded-full animate-pulse [animation-duration:800ms] [animation-delay:400ms]" />
                  </div>
                )}
              </div>
            </div>
          </Card>

          {/* Quick actions — same grid/card pattern as Dashboard quick actions */}
          <div>
            <SectionHeading icon={Sparkles}>What can I help with?</SectionHeading>
            <div className={cn(
              'grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-3 transition-all duration-300',
              aiLoading && 'opacity-40 pointer-events-none'
            )}>
              {[
                { title: 'Settle expenses',   desc: 'Fastest path to zero balances.',           icon: HandCoins,  type: 'settle'    },
                { title: 'Optimise route',    desc: 'Better sequence for voted highlights.',     icon: TrendingUp, type: 'itinerary' },
                { title: 'Local tips',        desc: 'Hidden gems near your pinned hotels.',      icon: Info,       type: 'tips'      },
                { title: 'Group schedule',    desc: 'Adjust plans based on group consensus.',   icon: Clock,      type: 'weather'   },
              ].map((f, i) => (
                <button
                  key={i}
                  onClick={() => handleAiAssist(f.type)}
                  className="group flex flex-col gap-2.5 p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] text-left hover:border-[#d97757]/25 hover:shadow-[0_2px_16px_rgba(217,119,87,0.08)] transition-all duration-200"
                >
                  <div className="w-8 h-8 rounded-xl bg-[#d97757]/10 dark:bg-[#d97757]/15 flex items-center justify-center group-hover:scale-110 transition-transform duration-200">
                    <f.icon className="w-4 h-4 text-[#d97757]" />
                  </div>
                  <div>
                    <p className="text-[12px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-snug mb-0.5">{f.title}</p>
                    <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] leading-snug">{f.desc}</p>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* General CTA — matches "View itinerary" footer in TripCard */}
          <div className="flex justify-center pt-2">
            <button
              onClick={() => handleAiAssist('general')}
              disabled={aiLoading}
              className="group flex items-center justify-between w-full max-w-sm px-4 py-3 rounded-xl text-[13px] font-medium border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:bg-[#d97757] hover:text-white hover:border-[#d97757] disabled:opacity-50 disabled:pointer-events-none transition-all duration-200"
            >
              Ask AI anything about this trip
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          </div>
        </div>
      )}

    </div>
  );
};

export default GroupTrip;