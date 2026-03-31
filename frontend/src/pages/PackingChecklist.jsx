import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import {
  CheckSquare, Square, Plus, Trash2, Sparkles,
  Shirt, Droplets, Smartphone, FileText, Pill, Package, X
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

/* ── Category config ── */
const CATEGORIES = {
  clothing: { icon: Shirt, color: 'text-blue-400', bg: 'bg-blue-400/10' },
  toiletries: { icon: Droplets, color: 'text-cyan-400', bg: 'bg-cyan-400/10' },
  electronics: { icon: Smartphone, color: 'text-purple-400', bg: 'bg-purple-400/10' },
  documents: { icon: FileText, color: 'text-amber-400', bg: 'bg-amber-400/10' },
  medication: { icon: Pill, color: 'text-red-400', bg: 'bg-red-400/10' },
  misc: { icon: Package, color: 'text-[#d97757]', bg: 'bg-[#d97757]/10' },
};

const SectionHeader = ({ icon: Icon, label }) => (
  <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
    <Icon className="w-3.5 h-3.5 text-[#d97757]" />
    <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
      {label}
    </span>
  </div>
);

/* ════════════════════════════════════════════
   PACKING CHECKLIST
════════════════════════════════════════════ */
const PackingChecklist = () => {
  const { id: tripId } = useParams();
  const [packingData, setPackingData] = useState({ packing_list: [], grouped: {}, progress: {} });
  const [newItem, setNewItem] = useState('');
  const [newCategory, setNewCategory] = useState('misc');
  const [generating, setGenerating] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  useEffect(() => { fetchPacking(); }, [tripId]);

  const fetchPacking = async () => {
    try {
      const { data } = await api.get(`/packing/${tripId}`);
      setPackingData(data);
    } catch (err) { console.error(err); }
  };

  const generateList = async () => {
    setGenerating(true);
    try {
      await api.post('/packing/generate', { trip_id: tripId, destination: 'Travel Destination', days: 5 });
      fetchPacking();
    } catch (err) { console.error(err); }
    finally { setGenerating(false); }
  };

  const toggleItem = async (id) => {
    try {
      await api.put(`/packing/${id}/toggle`);
      fetchPacking();
    } catch (err) { console.error(err); }
  };

  const addItem = async () => {
    if (!newItem.trim()) return;
    try {
      await api.post('/packing/add', { trip_id: tripId, item: newItem, category: newCategory });
      setNewItem(''); setShowAdd(false);
      fetchPacking();
    } catch (err) { console.error(err); }
  };

  const deleteItem = async (id) => {
    try {
      await api.delete(`/packing/${id}`);
      fetchPacking();
    } catch (err) { console.error(err); }
  };

  const { packing_list, grouped, progress } = packingData;

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
              <Package className="w-4 h-4 text-[#d97757]" />
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
              Packing Checklist
            </h1>
          </div>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
            AI-generated packing list based on your trip details.
          </p>
        </div>

        <div className="flex gap-2.5 shrink-0">
          <button
            onClick={() => setShowAdd(p => !p)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-semibold border border-black/[0.07] dark:border-white/[0.06] text-[#7c7269] dark:text-[#8a8278] hover:border-[#d97757]/30 hover:text-[#d97757] transition-all duration-150"
          >
            {showAdd ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
            {showAdd ? 'Cancel' : 'Add item'}
          </button>
          <button
            onClick={generateList}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-[12px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px disabled:opacity-50 disabled:pointer-events-none transition-all duration-150"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {generating ? 'Generating…' : 'AI Generate'}
          </button>
        </div>
      </div>

      {/* ── Progress bar ── */}
      {progress.total > 0 && (
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] p-5 space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">Packing progress</span>
            <span className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">
              {progress.packed} / {progress.total} items · {progress.percentage}%
            </span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#d97757] transition-all duration-500"
              style={{ width: `${progress.percentage}%` }}
            />
          </div>
          {progress.percentage === 100 && (
            <p className="text-[12px] font-medium text-[#d97757] flex items-center gap-1.5">
              <CheckSquare className="w-3.5 h-3.5" />
              All packed and ready to go!
            </p>
          )}
        </div>
      )}

      {/* ── Add item form ── */}
      {showAdd && (
        <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden animate-in slide-in-from-top-2 duration-200">
          <SectionHeader icon={Plus} label="Add new item" />
          <div className="p-5 flex gap-3 items-end">
            <div className="flex-1">
              <label className={labelCls}>Item name</label>
              <input
                placeholder="e.g. Sunscreen, passport…"
                className={inputCls}
                value={newItem}
                onChange={e => setNewItem(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addItem()}
                autoFocus
              />
            </div>
            <div className="w-44">
              <label className={labelCls}>Category</label>
              <Select
                value={newCategory}
                onValueChange={setNewCategory}
              >
                <SelectTrigger className={cn(inputCls, 'cursor-pointer')}>
                  <SelectValue placeholder="Category" />
                </SelectTrigger>
                <SelectContent>
                  {Object.keys(CATEGORIES).map(cat => (
                    <SelectItem key={cat} value={cat} className="capitalize">
                      {cat.charAt(0).toUpperCase() + cat.slice(1)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <button
              onClick={addItem}
              disabled={!newItem.trim()}
              className="h-10 px-5 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] disabled:opacity-50 disabled:pointer-events-none transition-all duration-150 shrink-0"
            >
              Add
            </button>
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {packing_list.length === 0 && !generating && (
        <div className="flex flex-col items-center justify-center py-20 rounded-2xl border border-dashed border-black/[0.07] dark:border-white/[0.06] text-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-[#d97757]/10 flex items-center justify-center">
            <Package className="w-6 h-6 text-[#d97757]" />
          </div>
          <div>
            <h3 className="text-[15px] font-semibold text-[#1a1816] dark:text-[#f0ede6] mb-1">No packing list yet</h3>
            <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] max-w-xs">
              Generate an AI-powered packing list based on your destination, weather, and activities.
            </p>
          </div>
          <button
            onClick={generateList}
            disabled={generating}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-semibold bg-[#d97757] text-white shadow-[0_2px_12px_rgba(217,119,87,0.30)] hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px transition-all duration-150"
          >
            <Sparkles className="w-4 h-4" />
            Generate packing list
          </button>
        </div>
      )}

      {/* ── Generating skeleton ── */}
      {generating && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="h-48 rounded-2xl bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] animate-pulse" />
          ))}
        </div>
      )}

      {/* ── Grouped items ── */}
      {Object.entries(grouped).length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {Object.entries(grouped).map(([category, items]) => {
            const cfg = CATEGORIES[category] || CATEGORIES.misc;
            const Icon = cfg.icon;
            const packedCount = items.filter(i => i.is_packed).length;
            const allPacked = packedCount === items.length;

            return (
              <div
                key={category}
                className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden"
              >
                {/* Category header */}
                <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className={cn('w-7 h-7 rounded-lg flex items-center justify-center', cfg.bg)}>
                      <Icon className={cn('w-3.5 h-3.5', cfg.color)} />
                    </div>
                    <span className="text-[13px] font-semibold text-[#1a1816] dark:text-[#f0ede6] capitalize">
                      {category}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] text-[#7c7269] dark:text-[#8a8278]">
                      {packedCount}/{items.length}
                    </span>
                    {allPacked && (
                      <div className="w-5 h-5 rounded-full bg-[#d97757]/10 flex items-center justify-center">
                        <CheckSquare className="w-3 h-3 text-[#d97757]" />
                      </div>
                    )}
                  </div>
                </div>

                {/* Mini progress */}
                <div className="h-0.5 bg-[#faf8f0] dark:bg-[#141312]">
                  <div
                    className="h-full bg-[#d97757] transition-all duration-500"
                    style={{ width: `${(packedCount / items.length) * 100}%` }}
                  />
                </div>

                {/* Items list */}
                <div className="p-3 space-y-1">
                  {items.map(item => (
                    <div
                      key={item.id}
                      className={cn(
                        'group flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl transition-all duration-150 cursor-pointer',
                        item.is_packed
                          ? 'opacity-50'
                          : 'hover:bg-[#faf8f0] dark:hover:bg-[#141312]'
                      )}
                    >
                      <div
                        className="flex items-center gap-2.5 flex-1 min-w-0"
                        onClick={() => toggleItem(item.id)}
                      >
                        {item.is_packed
                          ? <CheckSquare className="w-4 h-4 text-[#d97757] shrink-0" />
                          : <Square className="w-4 h-4 text-[#7c7269]/40 dark:text-[#8a8278]/40 shrink-0" />
                        }
                        <span className={cn(
                          'text-[13px] truncate',
                          item.is_packed
                            ? 'line-through text-[#7c7269] dark:text-[#8a8278]'
                            : 'text-[#1a1816] dark:text-[#f0ede6]'
                        )}>
                          {item.item}
                        </span>
                      </div>
                      <button
                        onClick={() => deleteItem(item.id)}
                        className="opacity-0 group-hover:opacity-100 w-6 h-6 rounded-lg flex items-center justify-center text-[#7c7269] dark:text-[#8a8278] hover:bg-red-500/10 hover:text-red-500 transition-all duration-150 shrink-0"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

    </div>
  );
};

export default PackingChecklist;