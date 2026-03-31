import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip as RechartsTooltip } from 'recharts';
import {
  Plus, Receipt, PieChart as PieChartIcon, Wallet,
  Bot, Sparkles, Loader2, Trash2, Utensils, Plane,
  Hotel, ShoppingBag, Ticket, Package, DollarSign,
  Mic, MicOff, HeartPulse
} from 'lucide-react';
import api from '../api';
import { cn } from "@/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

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
const labelCls = 'block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6] mb-1.5';

const CHART_COLORS = ['#d97757', '#c46140', '#e8a98e', '#1a1816', '#7c7269', '#b5aea6'];

/* ── Category icon map ── */
const CategoryIcon = ({ category, className }) => {
  const icons = {
    food: Utensils,
    transport: Plane,
    accommodation: Hotel,
    shopping: ShoppingBag,
    activities: Ticket,
    health: HeartPulse,
    misc: Package,
  };
  const Icon = icons[String(category).toLowerCase()] || Package;
  return <Icon className={className} />;
};

/* ── Section header ── */
const SectionHeader = ({ icon: Icon, label }) => (
  <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
    <Icon className="w-3.5 h-3.5 text-[#d97757]" />
    <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
      {label}
    </span>
  </div>
);

/* ── Custom chart tooltip ── */
const ChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="px-3 py-2 rounded-lg bg-[#1a1816] dark:bg-[#f0ede6] shadow-xl border border-white/10 dark:border-black/10">
      <p className="text-[11px] font-semibold text-white dark:text-[#1a1816]">
        {payload[0].name}
      </p>
      <p className="text-[12px] font-bold text-white/70 dark:text-[#1a1816]/70">
        ₹{Number(payload[0].value).toLocaleString()}
      </p>
    </div>
  );
};

/* ════════════════════════════════════════════
   EXPENSE MANAGER
════════════════════════════════════════════ */
const ExpenseManager = () => {
  const { id } = useParams();
  const [expenses, setExpenses] = useState([]);
  const [summary, setSummary] = useState([]);
  const [grandTotal, setGrandTotal] = useState(0);
  const [tripBudget, setTripBudget] = useState(0);
  const [plannedCost, setPlannedCost] = useState(0);
  const [actualTotal, setActualTotal] = useState(0);
  const [loading, setLoading] = useState(true);

  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('food');
  const [description, setDescription] = useState('');
  const [aiInput, setAiInput] = useState('');
  const [isAnalysing, setIsAnalysing] = useState(false);
  const [activeTab, setActiveTab] = useState('ai');
  const [isListening, setIsListening] = useState(false);

  // Web Speech API initialization
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = SpeechRecognition ? new SpeechRecognition() : null;

  if (recognition) {
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = 'en-US';

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setAiInput(prev => prev + (prev ? ' ' : '') + transcript);
      setIsListening(false);
    };

    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
  }

  const toggleListening = () => {
    if (isListening) {
      recognition?.stop();
      setIsListening(false);
    } else {
      try {
        recognition?.start();
        setIsListening(true);
      } catch (e) {
        console.error("Speech recognition error:", e);
      }
    }
  };

  useEffect(() => { loadInitialData(); }, [id]);

  const loadInitialData = async () => {
    setLoading(true);
    try {
      const [tripRes, expenseRes, bookingRes] = await Promise.all([
        api.get(`/trip/${id}`),
        api.get(`/expense/${id}`),
        api.get(`/booking/${id}`),
      ]);
      
      const tripData = tripRes.data.trip;
      if (tripData) {
        setTripBudget(tripData.budget || 0);
        setActualTotal(tripData.actual_cost || 0);
        
        const itineraryData = tripRes.data.itinerary_full;
        const iTotal = (itineraryData?.itinerary || []).reduce((sum, d) => {
          return sum + (d.activities || []).reduce((ds, act) => {
            const cleanVal = String(act.cost || '0').replace(/[^0-9.-]/g, '');
            return ds + (parseFloat(cleanVal) || 0);
          }, 0);
        }, 0);
        
        // This represents ONLY the AI-generated day plans (Future/Estimated)
        setPlannedCost(iTotal);
      }

      
      setExpenses(expenseRes.data.expenses || []);
      setSummary(expenseRes.data.summary || []);
      setGrandTotal(expenseRes.data.grand_total || 0);
    } catch (err) {
      console.error('Initial load error:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchExpenses = async () => {
    try {
      const { data } = await api.get(`/expense/${id}`);
      setExpenses(data.expenses || []);
      setSummary(data.summary || []);
      setGrandTotal(data.grand_total || 0);
    } catch (err) {
      console.error('Fetch error:', err);
    }
  };

  const handleManualAdd = async (e) => {
    e.preventDefault();
    if (!amount || parseFloat(amount) <= 0) return;
    try {
      await api.post('/expense/add', {
        trip_id: id,
        amount: parseFloat(amount),
        category,
        description: description || category,
      });
      setAmount(''); setDescription('');
      fetchExpenses();
    } catch (err) { console.error(err); }
  };

  const handleAiAdd = async (e) => {
    e.preventDefault();
    if (!aiInput.trim()) return;
    setIsAnalysing(true);
    try {
      const { data } = await api.post('/ai/expense/analyze', { message: aiInput });
      if (data.action === 'log_expense' && data.data?.amount > 0) {
        await api.post('/expense/add', {
          trip_id: id,
          amount: data.data.amount,
          category: data.data.category,
          description: aiInput,
        });
        setAiInput('');
        fetchExpenses();
      }
    } catch (err) { console.error(err); }
    finally { setIsAnalysing(false); }
  };

  const handleDelete = async (expense_id) => {
    try {
      await api.delete(`/expense/${expense_id}`);
      fetchExpenses();
    } catch (err) { console.error(err); }
  };

  const chartData = summary.map(item => ({
    name: item.category.charAt(0).toUpperCase() + item.category.slice(1),
    value: parseFloat(item.total),
  }));

  // totalCommitted = Realized (ActualTotal) + Remaining Plan (plannedCost)
  const totalCommitted = actualTotal + plannedCost;
  const remainingBudget = tripBudget > 0 ? (tripBudget - totalCommitted) : 0;
  const percentUsed = tripBudget > 0 ? Math.min(100, (totalCommitted / tripBudget) * 100) : 0;


  if (loading && expenses.length === 0) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-5">
      <div className="relative w-14 h-14">
        <div className="absolute inset-0 rounded-full border-[3px] border-black/[0.05] dark:border-white/[0.05]" />
        <div className="absolute inset-0 rounded-full border-[3px] border-t-[#d97757] border-r-transparent border-b-transparent border-l-transparent animate-spin" />
        <div className="absolute inset-0 flex items-center justify-center">
          <Wallet className="w-5 h-5 text-[#d97757]" />
        </div>
      </div>
      <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">Loading expenses…</p>
    </div>
  );

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-24">

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05] flex flex-col md:flex-row md:items-center justify-between gap-5">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
              <Wallet className="w-4 h-4 text-[#d97757]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
              Expense Manager
            </h1>
          </div>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
            Track and manage your trip budget · Session {id.substring(0, 8)}
          </p>
        </div>

        {/* Stat pills */}
        <div className="flex flex-wrap gap-3">
          <div className="px-5 py-3 rounded-2xl bg-[#1a1816] dark:bg-[#f0ede6] text-center min-w-[120px]">
            <p className="text-[10px] font-medium text-white/50 dark:text-[#1a1816]/50 mb-1">Full Trip Cost</p>
            <p className="text-[20px] font-bold text-white dark:text-[#1a1816] leading-none">
              ₹{parseFloat(actualTotal).toLocaleString()}
            </p>
          </div>
          <div className="px-5 py-3 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] text-center min-w-[120px]">
            <p className="text-[10px] font-medium text-[#7c7269] dark:text-[#8a8278] mb-1">AI Plan Est.</p>
            <p className="text-[20px] font-bold text-[#d97757] leading-none">
              ₹{plannedCost.toLocaleString()}
            </p>
          </div>
        </div>
      </div>


      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── LEFT: Entry forms ── */}
        <div className="space-y-4">
          {/* Tab switcher */}
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
            <div className="flex border-b border-black/[0.05] dark:border-white/[0.04]">
              {[
                { id: 'ai', label: 'AI Entry', icon: Bot },
                { id: 'manual', label: 'Manual Entry', icon: Receipt },
              ].map(tab => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'flex-1 flex items-center justify-center gap-2 py-3 text-[12px] font-semibold transition-all duration-150',
                    activeTab === tab.id
                      ? 'bg-[#faf8f0] dark:bg-[#141312] text-[#1a1816] dark:text-[#f0ede6] border-b-2 border-[#d97757]'
                      : 'text-[#7c7269] dark:text-[#8a8278] hover:text-[#1a1816] dark:hover:text-[#f0ede6]'
                  )}
                >
                  <tab.icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              ))}
            </div>

            {/* AI form */}
            {activeTab === 'ai' && (
              <div className="p-5">
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] mb-4 leading-relaxed">
                  Describe your expense in plain language and let AI parse it.
                </p>
                <form onSubmit={handleAiAdd} className="space-y-4">
                  <div className="relative">
                    <textarea
                      value={aiInput}
                      onChange={e => setAiInput(e.target.value)}
                      placeholder="e.g. Spent ₹540 on lunch at the beach shack"
                      className={cn(
                        inputCls,
                        'h-28 py-2.5 resize-none pr-10'
                      )}
                    />
                    <button
                      type="button"
                      onClick={toggleListening}
                      className={cn(
                        "absolute right-2 top-2 p-2 rounded-lg transition-all duration-150",
                        isListening 
                          ? "bg-red-500/10 text-red-500 animate-pulse" 
                          : "text-[#7c7269] hover:bg-black/5 dark:hover:bg-white/5"
                      )}
                      title={isListening ? "Stop listening" : "Start voice entry"}
                    >
                      {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    </button>
                    {isListening && (
                      <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded bg-red-500 text-[9px] font-bold text-white animate-pulse">
                        REC
                      </div>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={isAnalysing || !aiInput.trim()}
                    className="w-full h-10 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px disabled:opacity-50 disabled:pointer-events-none transition-all duration-150 flex items-center justify-center gap-2"
                  >
                    {isAnalysing ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        Analysing…
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        Add with AI
                      </>
                    )}
                  </button>
                </form>
              </div>
            )}

            {/* Manual form */}
            {activeTab === 'manual' && (
              <div className="p-5">
                <form onSubmit={handleManualAdd} className="space-y-4">
                  <div>
                    <label className={labelCls}>Amount (₹)</label>
                    <input
                      type="number" step="0.01"
                      placeholder="0.00"
                      className={cn(inputCls, 'text-center font-semibold')}
                      value={amount}
                      onChange={e => setAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Category</label>
                    <Select
                      value={category}
                      onValueChange={setCategory}
                    >
                      <SelectTrigger className={cn(inputCls, 'cursor-pointer')}>
                        <SelectValue placeholder="Select category" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="food">Food & Drinks</SelectItem>
                        <SelectItem value="transport">Transport</SelectItem>
                        <SelectItem value="accommodation">Accommodation</SelectItem>
                        <SelectItem value="shopping">Shopping</SelectItem>
                        <SelectItem value="activities">Activities</SelectItem>
                        <SelectItem value="health">Health & Emergency</SelectItem>
                        <SelectItem value="misc">Miscellaneous</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <label className={labelCls}>Description <span className="text-[#7c7269] dark:text-[#8a8278] font-normal">(optional)</span></label>
                    <input
                      type="text"
                      placeholder="e.g. Lunch at café"
                      className={inputCls}
                      value={description}
                      onChange={e => setDescription(e.target.value)}
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full h-10 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px disabled:opacity-50 disabled:pointer-events-none transition-all duration-150 flex items-center justify-center gap-2"
                  >
                    <Plus className="w-4 h-4" /> Add Expense
                  </button>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* ── MIDDLE: Pie chart ── */}
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] flex flex-col min-h-[420px]">
          <SectionHeader icon={PieChartIcon} label="Spending by category" />
          <div className="flex-1 flex flex-col items-center justify-center p-5 gap-4">
            {chartData.length > 0 ? (
              <>
                <div className="relative w-full flex-1 min-h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%" cy="50%"
                        innerRadius={62} outerRadius={88}
                        paddingAngle={3}
                        dataKey="value"
                        stroke="none"
                      >
                        {chartData.map((_, i) => (
                          <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <RechartsTooltip content={<ChartTooltip />} />
                    </PieChart>
                  </ResponsiveContainer>
                  {/* Centre label */}
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <div className="text-center">
                      <p className="text-[10px] text-[#7c7269] dark:text-[#8a8278]">Total</p>
                      <p className="text-[17px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
                        ₹{parseFloat(grandTotal).toLocaleString()}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Legend */}
                <div className="w-full grid grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-black/[0.05] dark:border-white/[0.04]">
                  {chartData.map((item, i) => (
                    <div key={i} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: CHART_COLORS[i % CHART_COLORS.length] }} />
                        <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278] truncate">{item.name}</span>
                      </div>
                      <span className="text-[11px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">
                        ₹{item.value.toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 py-12">
                <PieChartIcon className="w-8 h-8 text-[#7c7269]/20 dark:text-[#8a8278]/20" />
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">No expenses yet.</p>
              </div>
            )}
          </div>
        </div>

        {/* ── RIGHT: Transaction list ── */}
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] flex flex-col max-h-[520px]">
          <SectionHeader icon={Receipt} label="Recent transactions" />
          <div className="flex-1 overflow-y-auto p-4 space-y-2">
            {expenses.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 py-12">
                <Receipt className="w-8 h-8 text-[#7c7269]/20 dark:text-[#8a8278]/20" />
                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">No transactions logged yet.</p>
              </div>
            ) : expenses.map(exp => (
              <div
                key={exp.expense_id}
                className="group flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl border border-black/[0.05] dark:border-white/[0.05] bg-[#faf8f0] dark:bg-[#141312] hover:border-[#d97757]/25 transition-all duration-150"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center shrink-0">
                    <CategoryIcon category={exp.category} className="w-3.5 h-3.5 text-[#d97757]" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] truncate capitalize">
                      {exp.description || exp.category}
                    </p>
                    <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                      {new Date(exp.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      {' · '}
                      <span className="capitalize">{exp.category}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
                    ₹{parseFloat(exp.amount).toLocaleString()}
                  </span>
                  <button
                    onClick={() => handleDelete(exp.expense_id)}
                    className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-lg flex items-center justify-center text-[#7c7269] dark:text-[#8a8278] hover:bg-red-500/10 hover:text-red-500 transition-all duration-150"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
};

export default ExpenseManager;