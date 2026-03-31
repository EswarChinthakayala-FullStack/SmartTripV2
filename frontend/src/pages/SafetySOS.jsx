import React, { useState, useEffect } from 'react';
import {
    ShieldAlert, Phone, Plus, Trash2, Loader2,
    CheckCircle2, Siren, HelpCircle,
    FileText, ShieldCheck, Download
} from 'lucide-react';
import api from '../api';
import { cn } from "@/lib/utils";

/* ── Shared tokens ── */
const inputCls = cn(
    'w-full h-11 px-4 rounded-xl text-sm font-bold',
    'bg-[#faf8f0] dark:bg-[#141312]',
    'border border-black/[0.09] dark:border-white/[0.08]',
    'text-[#1a1816] dark:text-[#f0ede6]',
    'placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60',
    'focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10',
    'transition-all duration-150 shadow-none'
);

const labelCls = 'block text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest mb-1.5 px-1';

const SafetySOS = () => {
    const [contacts, setContacts] = useState([]);
    const [loading, setLoading] = useState(false);
    const [sosTriggered, setSosTriggered] = useState(false);
    const [safetyTips, setSafetyTips] = useState([]);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [location, setLocation] = useState(null);

    useEffect(() => {
        fetchContacts();
        fetchSafetyTips();
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(pos => {
                setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
            });
        }
    }, []);

    const fetchContacts = async () => {
        try {
            const { data } = await api.get('/safety/contacts');
            setContacts(data.contacts || []);
        } catch (err) { console.error(err); }
    };

    const fetchSafetyTips = async () => {
        try {
            const { data } = await api.get('/ai/safety-tips');
            setSafetyTips(data.tips || []);
        } catch (err) { console.error(err); }
    };

    const addContact = async (e) => {
        e.preventDefault();
        try {
            await api.post('/safety/contacts', { name, phone });
            setName(''); setPhone('');
            fetchContacts();
        } catch (err) { console.error(err); }
    };

    const deleteContact = async (id) => {
        try {
            await api.delete(`/safety/contacts/${id}`);
            fetchContacts();
        } catch (err) { console.error(err); }
    };

    const triggerSOS = async () => {
        setLoading(true);
        try {
            await api.post('/safety/sos', { location });
            setSosTriggered(true);
            setTimeout(() => setSosTriggered(false), 5000);
        } catch (err) { console.error(err); }
        setLoading(false);
    };

    const handleDownloadProtocol = () => {
        const protocolText = `
SMARTTRIP AI — EMERGENCY DIRECTIVES & SECURITY PROTOCOL
======================================================
Generated on: ${new Date().toLocaleString()}

1. EMERGENCY CONTACTS (REGISTERED MATRIX)
--------------------------------------
${contacts.length > 0 
    ? contacts.map(c => `- ${c.name}: ${c.phone}`).join('\n')
    : 'No emergency contacts registered.'}

2. UNIVERSAL RESPONSE CODES
---------------------------
- Police/Emergency: 112 / 911
- Medical Dispatch: 102 / 999
- Standard Hotline: 100 / 101

3. AI SAFETY INTELLIGENCE & GUIDELINES
------------------------------------
${safetyTips.length > 0
    ? safetyTips.map((t, i) => `${i+1}. [${t.category}] ${t.tip}`).join('\n')
    : '1. Keep copies of important documents in a separate bag.\n2. Share your itinerary with family or friends.'}

4. EMERGENCY PROCEDURES
-----------------------
- Signal SOS: Use the 'Signal SOS' button in the app to broadcast your coordinates.
- Contact Vectors: Reach out to your registered emergency contacts immediately.
- Local Authorities: Dial 112 for universal emergency assistance.

DISCLAIMER: This document is for informational purposes. SmartTrip AI is an assistance tool and not a substitute for professional emergency services.
`;
        const blob = new Blob([protocolText], { type: 'text/plain' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = 'SmartTrip_Security_Protocol.txt';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
    };

    return (
        <div className="max-w-6xl mx-auto space-y-8 animate-in fade-in duration-500 pb-20">
            {/* Header */}
            <div className="pb-6 border-b border-black/[0.06] dark:border-white/[0.05]">
                <div className="flex items-center gap-3 mb-1">
                    <div className="w-8 h-8 rounded-lg bg-[#d97757]/10 flex items-center justify-center">
                        <ShieldAlert className="w-4 h-4 text-[#d97757]" />
                    </div>
                    <h1 className="text-2xl font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">Security Hub</h1>
                </div>
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] ml-11">
                    Global safety monitoring and emergency response coordination.
                </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

                {/* Left: SOS Action */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] overflow-hidden">
                        <div className="px-5 py-3 border-b border-black/[0.05] dark:border-white/[0.04]">
                            <span className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Emergency Override</span>
                        </div>
                        <div className="p-8 flex flex-col items-center">
                            <button
                                onClick={triggerSOS}
                                disabled={loading || sosTriggered}
                                className={cn(
                                    "size-40 rounded-full flex flex-col items-center justify-center transition-all duration-300 border-8 relative group shadow-2xl",
                                    sosTriggered
                                        ? "bg-emerald-500 border-emerald-100 dark:bg-emerald-500 dark:border-emerald-500/20 shadow-emerald-500/20"
                                        : "bg-[#1a1816] dark:bg-[#f0ede6] border-black/[0.05] dark:border-white/[0.05] hover:scale-105 active:scale-95"
                                )}
                            >
                                {loading ? (
                                    <Loader2 className="size-10 animate-spin text-[#d97757]" />
                                ) : sosTriggered ? (
                                    <CheckCircle2 className="size-12 text-white" />
                                ) : (
                                    <>
                                        <Siren className="size-12 text-white dark:text-[#1a1816] mb-2 group-hover:rotate-12 transition-transform" />
                                        <span className="text-[10px] font-bold text-white dark:text-[#1a1816] uppercase tracking-widest">Signal SOS</span>
                                    </>
                                )}
                            </button>
                            <p className="mt-6 text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] text-center leading-relaxed">
                                {sosTriggered ? "Signals disseminated successfully." : "Transmits coordinates to all emergency vectors."}
                            </p>
                        </div>
                    </div>

                    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-[#faf8f0] dark:bg-[#141312]">
                        <div className="px-5 py-3 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
                            <HelpCircle className="size-3.5 text-[#d97757]" />
                            <span className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Response Codes</span>
                        </div>
                        <div className="p-5 space-y-4">
                            {[
                                { label: 'Police/Emergency', code: '112 / 911' },
                                { label: 'Medical Dispatch', code: '102 / 999' },
                                { label: 'Standard Hotline', code: '100 / 101' }
                            ].map((rit, i) => (
                                <div key={i} className="flex justify-between items-center py-2 border-b border-black/[0.03] dark:border-white/[0.03] last:border-0">
                                    <span className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278]">{rit.label}</span>
                                    <span className="text-[13px] font-bold text-[#1a1816] dark:text-[#f0ede6]">{rit.code}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Middle: Contacts */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18]">
                        <div className="px-5 py-3 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-2">
                            <Plus className="size-3.5 text-[#d97757]" />
                            <span className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Add Emergency Contact</span>
                        </div>
                        <div className="p-6">
                            <form onSubmit={addContact} className="space-y-4">
                                <div>
                                    <label className={labelCls}>Identifier</label>
                                    <input placeholder="e.g. Agent Alpha" className={inputCls} value={name} onChange={e => setName(e.target.value)} required />
                                </div>
                                <div>
                                    <label className={labelCls}>Comm Link</label>
                                    <input placeholder="+91 00000 00000" className={inputCls} value={phone} onChange={e => setPhone(e.target.value)} required />
                                </div>
                                <button type="submit" className="w-full h-10 rounded-xl bg-[#d97757] text-white font-bold text-[12px] uppercase tracking-widest shadow-md hover:-translate-y-px transition-all">Add Vector</button>
                            </form>
                        </div>
                    </div>

                    <div className="space-y-3">
                        <div className="px-2 flex items-center gap-2">
                            <Phone className="size-3.5 text-[#d97757]" />
                            <h3 className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">Registered Matrix</h3>
                        </div>
                        {contacts.length === 0 ? (
                            <div className="p-8 text-center border border-dashed border-black/[0.08] dark:border-white/[0.08] rounded-2xl bg-[#faf8f0] dark:bg-[#141312]">
                                <p className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] italic">No active vectors.</p>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                {contacts.map(c => (
                                    <div key={c.id} className="p-4 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] flex justify-between items-center group hover:border-[#d97757]/30 transition-all">
                                        <div>
                                            <p className="text-[14px] font-bold text-[#1a1816] dark:text-[#f0ede6] leading-none">{c.name}</p>
                                            <p className="text-[11px] font-medium text-[#7c7269] dark:text-[#8a8278] mt-1.5">{c.phone}</p>
                                        </div>
                                        <button onClick={() => deleteContact(c.id)} className="opacity-0 group-hover:opacity-100 p-2 text-[#7c7269] hover:text-[#d97757] transition-all">
                                            <Trash2 className="size-4" />
                                        </button>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>
                </div>

                {/* Right: AI Safety Tips */}
                <div className="lg:col-span-1 space-y-6">
                    <div className="space-y-4">
                        <div className="px-2 flex items-center gap-2">
                            <ShieldCheck className="size-3.5 text-[#d97757]" />
                            <h3 className="text-[11px] font-bold text-[#7c7269] dark:text-[#8a8278] uppercase tracking-widest">AI Intelligence</h3>
                        </div>
                        {safetyTips.length === 0 ? (
                            <div className="space-y-3">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className="h-20 rounded-2xl bg-[#faf8f0] dark:bg-[#141312] animate-pulse border border-black/[0.05] dark:border-white/[0.05]" />
                                ))}
                            </div>
                        ) : (
                            <div className="space-y-3">
                                {safetyTips.map((tip, i) => (
                                    <div key={i} className="p-5 rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-white dark:bg-[#1c1b18] hover:border-[#d97757]/20 transition-all">
                                        <div className="flex gap-4">
                                            <div className="size-8 rounded-xl bg-[#d97757]/10 flex items-center justify-center shrink-0 border border-[#d97757]/10">
                                                <span className="text-[11px] font-bold text-[#d97757]">{i + 1}</span>
                                            </div>
                                            <div className="space-y-1">
                                                <p className="text-[12px] font-bold text-[#1a1816] dark:text-[#f0ede6] uppercase tracking-tight">{tip.category || 'Protocol'}</p>
                                                <p className="text-[12px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed italic">"{tip.tip}"</p>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="rounded-2xl border border-black/[0.07] dark:border-white/[0.06] bg-[#1a1816] dark:bg-[#f0ede6] p-6 space-y-4 shadow-xl">
                        <FileText className="size-8 text-[#d97757] opacity-80" />
                        <h4 className="text-[13px] font-bold text-white dark:text-[#1a1816] uppercase tracking-widest">Emergency Directives</h4>
                        <p className="text-[11px] font-medium text-white/50 dark:text-[#1a1816]/50 leading-relaxed uppercase">System-wide security mandates and coordination guidelines for travel agents.</p>
                        <button 
                            onClick={handleDownloadProtocol}
                            className="w-full h-9 rounded-lg border border-white/10 dark:border-black/10 text-white dark:text-[#1a1816] text-[10px] font-bold uppercase tracking-widest hover:bg-white/5 dark:hover:bg-black/5 transition-all flex items-center justify-center gap-2"
                        >
                            <Download className="size-3.5" />
                            Download Protocol
                        </button>
                    </div>
                </div>

            </div>
        </div>
    );
};

export default SafetySOS;