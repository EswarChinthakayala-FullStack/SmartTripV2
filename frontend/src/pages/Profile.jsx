import React, { useContext, useState, useEffect } from 'react';
import { AuthContext } from '../context/AuthContext';
import { User, Mail, Shield, Camera, Edit2, CheckCircle2, Star, Save, X, Loader2 } from 'lucide-react';
import { cn } from "@/lib/utils";
import { toast } from 'sonner';
import api from '../api';

const SectionHeader = ({ icon: Icon, label, action }) => (
  <div className="px-5 py-3.5 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center justify-between">
    <div className="flex items-center gap-2">
      <Icon className="w-3.5 h-3.5 text-[#d97757]" />
      <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
        {label}
      </span>
    </div>
    {action}
  </div>
);

/* ── Read-only display field ── */
const Field = ({ label, value, placeholder }) => (
  <div>
    <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6] mb-1.5">
      {label}
    </label>
    <div className="w-full h-10 px-3.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.09] dark:border-white/[0.08] flex items-center text-[13px] text-[#1a1816] dark:text-[#f0ede6]">
      {value || (
        <span className="text-[#7c7269]/60 dark:text-[#8a8278]/60 italic">{placeholder}</span>
      )}
    </div>
  </div>
);

/* ════════════════════════════════════════════
   PROFILE
════════════════════════════════════════════ */
const Profile = () => {
  const { user: authUser, login } = useContext(AuthContext);
  
  const [profile, setProfile] = useState(null);
  const [tier, setTier] = useState('Beginner');
  const [tripsCount, setTripsCount] = useState(0);
  const [loading, setLoading] = useState(true);

  // Edit State
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({ name: '', bio: '' });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      const [profRes, statRes] = await Promise.all([
        api.get('/auth/profile'),
        api.get('/analytics/overview')
      ]);
      const p = profRes.data.user;
      
      let pref = {};
      try { pref = typeof p.preferences === 'string' ? JSON.parse(p.preferences) : p.preferences || {}; } catch (e) {}
      p.bio = pref.bio || '';
      
      setProfile(p);
      setFormData({ name: p.name || '', bio: p.bio });
      
      const tc = statRes.data.total_trips || 0;
      setTripsCount(tc);
      if (tc >= 10) setTier('Elite');
      else if (tc >= 5) setTier('Explorer');
      else if (tc >= 2) setTier('Adventurer');
      else setTier('Novice');
      
    } catch (err) {
      console.error(err);
      toast.error("Failed to load profile.");
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!formData.name.trim()) return toast.error("Name cannot be empty.");
    setSaving(true);
    try {
      await api.put('/auth/profile', formData);
      toast.success("Profile updated successfully!");
      // Update local context/state
      setProfile(prev => ({ ...prev, name: formData.name, bio: formData.bio }));
      setIsEditing(false);
      // We don't necessarily update the AuthContext name here, but refreshing would do it.
    } catch (err) {
      toast.error("Failed to save profile.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="flex flex-col items-center justify-center min-h-[60vh] gap-5">
      <Loader2 className="w-8 h-8 animate-spin text-[#d97757]" />
      <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Loading profile...</p>
    </div>
  );

  const displayUser = profile || authUser;
  const joinYear = profile?.created_at ? new Date(profile.created_at).getFullYear() : new Date().getFullYear();
  let bioValue = displayUser?.bio || "Seeking the unknown, navigating the world one intelligent itinerary at a time.";
  let profileCompletion = displayUser?.bio ? 100 : 80;

  return (
    <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">

      {/* ── Header ── */}
      <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
        <div className="flex items-center gap-3 mb-1">
          <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
            <User className="w-4 h-4 text-[#d97757]" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Profile
          </h1>
        </div>
        <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
          Manage your account information and travel preferences.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">

        {/* ── Left: Avatar + trust ── */}
        <div className="md:col-span-1 space-y-5">

          {/* Avatar card */}
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] p-7 flex flex-col items-center gap-4">
            <div className="relative group">
              <div className="w-28 h-28 rounded-full bg-[#1a1816] dark:bg-[#f0ede6] flex items-center justify-center border-4 border-[#faf8f0] dark:border-[#141312] shadow-xl overflow-hidden">
                <span className="text-3xl font-bold text-white dark:text-[#1a1816]">
                  {(displayUser?.name || 'U')[0].toUpperCase()}
                </span>
              </div>
              <button className="absolute bottom-0.5 right-0.5 w-8 h-8 rounded-full bg-[#d97757] text-white flex items-center justify-center shadow-lg border-2 border-white dark:border-[#1c1b18] hover:scale-110 hover:bg-[#c46140] transition-all duration-150" title="Change Photo (Coming Soon)">
                <Camera className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="text-center">
              <h2 className="text-[16px] font-bold text-[#1a1816] dark:text-[#f0ede6]">
                {displayUser?.name || 'Travel Enthusiast'}
              </h2>
              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mt-0.5">
                {displayUser?.email || 'traveler@example.com'}
              </p>
            </div>

            {/* Verified badge */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#d97757]/10 border border-[#d97757]/20">
              <CheckCircle2 className="w-3.5 h-3.5 text-[#d97757]" />
              <span className="text-[11px] font-semibold text-[#d97757]">Verified account</span>
            </div>
          </div>

          {/* Profile completeness */}
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
            <SectionHeader icon={Shield} label="Profile completeness" />
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] text-[#7c7269] dark:text-[#8a8278]">Overall</span>
                <span className="text-[12px] font-semibold text-[#d97757]">{profileCompletion}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.05] dark:border-white/[0.05] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#d97757] transition-all duration-700"
                  style={{ width: `${profileCompletion}%` }}
                />
              </div>
              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                {profileCompletion === 100 ? "Looking good! Your profile is fully geared up." : "Add a bio to complete your profile."}
              </p>
            </div>
          </div>
        </div>

        {/* ── Right: Fields + stat cards ── */}
        <div className="md:col-span-2 space-y-5">

          {/* Account info card */}
          <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
            <SectionHeader
              icon={User}
              label="Account information"
              action={
                isEditing ? (
                  <div className="flex gap-2">
                    <button onClick={() => setIsEditing(false)} className="flex items-center gap-1.5 text-[11px] font-semibold text-[#7c7269] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-colors">
                      <X className="w-3 h-3" /> Cancel
                    </button>
                    <button onClick={handleSave} disabled={saving} className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700 transition-colors">
                      {saving ? <Loader2 className="w-3 h-3 animate-spin"/> : <Save className="w-3 h-3" />} Save
                    </button>
                  </div>
                ) : (
                  <button onClick={() => setIsEditing(true)} className="flex items-center gap-1.5 text-[11px] font-semibold text-[#d97757] hover:opacity-75 transition-opacity">
                    <Edit2 className="w-3 h-3" /> Edit Profile
                  </button>
                )
              }
            />
            <div className="p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {isEditing ? (
                  <div>
                    <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6] mb-1.5">
                      Full name
                    </label>
                    <input 
                      type="text" 
                      value={formData.name} 
                      onChange={e => setFormData(p => ({ ...p, name: e.target.value }))}
                      className="w-full h-10 px-3.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-[#d97757]/30 text-[13px] text-[#1a1816] dark:text-[#f0ede6] focus:outline-none focus:border-[#d97757]"
                    />
                  </div>
                ) : (
                  <Field label="Full name" value={displayUser?.name} placeholder="Not provided" />
                )}
                
                {/* Email is read-only even in edit mode usually */}
                <Field label="Email address" value={displayUser?.email} placeholder="Not provided" />
              </div>

              <div>
                <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6] mb-1.5">
                  Bio
                </label>
                {isEditing ? (
                  <textarea 
                    value={formData.bio} 
                    onChange={e => setFormData(p => ({ ...p, bio: e.target.value }))}
                    className="w-full min-h-[90px] p-3.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-[#d97757]/30 text-[13px] text-[#1a1816] dark:text-[#f0ede6] focus:outline-none focus:border-[#d97757] resize-none"
                    placeholder="Tell us about yourself..."
                  />
                ) : (
                  <div className="w-full min-h-[90px] p-3.5 rounded-lg bg-[#faf8f0] dark:bg-[#141312] border border-black/[0.09] dark:border-white/[0.08] text-[13px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed italic">
                    {displayUser?.bio ? `"${displayUser.bio}"` : `"${bioValue}"`}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Stat cards row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            {/* Member since — inverted dark card */}
            <div className="rounded-2xl bg-[#1a1816] dark:bg-[#f0ede6] p-5 space-y-2">
              <div className="flex items-center gap-2">
                <Mail className="w-3.5 h-3.5 text-white/40 dark:text-[#1a1816]/40" />
                <span className="text-[11px] font-semibold text-white/50 dark:text-[#1a1816]/50 uppercase tracking-widest">
                  Member since
                </span>
              </div>
              <p className="text-[28px] font-bold text-[#d97757] leading-none">{joinYear}</p>
              <div className="flex items-center gap-1.5">
                <CheckCircle2 className="w-3 h-3 text-white/30 dark:text-[#1a1816]/30" />
                <span className="text-[10px] text-white/40 dark:text-[#1a1816]/40 uppercase tracking-widest">
                  Verified status
                </span>
              </div>
            </div>

            {/* Traveller tier */}
            <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] p-5 space-y-2">
              <div className="flex items-center gap-2">
                <Star className="w-3.5 h-3.5 text-[#7c7269] dark:text-[#8a8278]" />
                <span className="text-[11px] font-semibold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">
                  Traveller tier
                </span>
              </div>
              <p className="text-[28px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-none">{tier}</p>
              <p className="text-[11px] text-[#7c7269] dark:text-[#8a8278] mt-1">{tripsCount} trips completed</p>
              <div className="h-1 w-16 bg-[#d97757] rounded-full mt-2" />
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

export default Profile;