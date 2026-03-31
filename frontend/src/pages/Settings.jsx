import React from 'react';
import { Settings as SettingsIcon, Moon, Trash2 } from 'lucide-react';
import { ModeToggle } from '../components/mode-toggle';

/* ════════════════════════════════════════════
   SETTINGS
════════════════════════════════════════════ */
const Settings = () => (
  <div className="max-w-4xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

    {/* ── Header ── */}
    <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
      <div className="flex items-center gap-3 mb-1">
        <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
          <SettingsIcon className="w-4 h-4 text-[#d97757]" />
        </div>
        <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
          Settings
        </h1>
      </div>
      <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
        Manage your app appearance and account data.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">

      {/* Dark mode toggle card */}
      <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2 bg-[#faf8f0]/60 dark:bg-[#141312]/60">
          <Moon className="w-3.5 h-3.5 text-[#d97757]" />
          <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
            Appearance
          </span>
        </div>
        <div className="p-5 flex items-center justify-between">
          <div>
            <p className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6]">Theme</p>
            <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mt-0.5">Toggle between light and dark mode</p>
          </div>
          <ModeToggle />
        </div>
      </div>

      {/* Danger zone */}
      <div className="rounded-2xl border border-red-500/15 bg-white dark:bg-[#1c1b18] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-red-500/10 flex items-center gap-2 bg-red-500/[0.02]">
          <Trash2 className="w-3.5 h-3.5 text-red-500" />
          <span className="text-[11px] font-semibold text-red-500 uppercase tracking-widest">
            Danger zone
          </span>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
            Deleting your account will permanently remove all trips, expenses, and personal data.
          </p>
          <button className="h-9 px-4 rounded-xl border border-red-500/20 text-red-500 text-[12px] font-semibold hover:bg-red-500 hover:text-white hover:border-red-500 transition-all duration-150">
            Delete account
          </button>
        </div>
      </div>

    </div>
  </div>
);

export default Settings;