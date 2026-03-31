import React from 'react';
import { Shield, Lock, Eye, FileText, ChevronRight, ShieldCheck, Mail } from 'lucide-react';
import { cn } from '@/lib/utils';

const SECTIONS = [
  {
    icon: Eye,
    title: 'Information we collect',
    body: 'At SmartTrip AI, we collect information that helps us provide a better travel planning experience. This includes your name, email address, travel preferences, and location data when you use our SOS or local discovery features.',
  },
  {
    icon: Lock,
    title: 'How we use your data',
    body: 'Your data is used specifically to:',
    list: [
      'Personalise AI-generated itineraries based on your preferences.',
      'Alert your emergency contacts during SOS events.',
      'Improve our travel discovery algorithms.',
      'Manage your group trip expenses and splits.',
    ],
  },
  {
    icon: FileText,
    title: 'AI processing disclosure',
    body: 'Our services use Large Language Models (LLMs) to process your requests. No personal data is used to train these models — your information is only used in real-time to generate the best possible travel advice for you.',
  },
  {
    icon: ShieldCheck,
    title: 'Data retention & deletion',
    body: 'We retain your data only for as long as necessary to provide our services. You may request deletion of your account and all associated data at any time by contacting our support team. We will process all such requests within 30 days.',
  },
];

const PrivacyPolicyPage = () => (
  <div className="min-h-screen bg-[#fffdf5] dark:bg-[#121110] py-16 md:py-24 px-4">
    <div className="max-w-2xl mx-auto space-y-10">

      {/* ── Page header ── */}
      <div className="space-y-4 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#d97757]/10 border border-[#d97757]/20 mx-auto">
          <Shield className="w-5 h-5 text-[#d97757]" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-[28px] md:text-[32px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Privacy Policy
          </h1>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">
            Last updated March 2024 · SmartTrip AI
          </p>
        </div>
        <p className="text-[14px] leading-relaxed text-[#7c7269] dark:text-[#8a8278] max-w-lg mx-auto">
          We believe your data belongs to you. Here's exactly what we collect, why we collect it, and how we keep it safe.
        </p>
      </div>

      {/* ── Sections ── */}
      <div className="space-y-4">
        {SECTIONS.map(({ icon: Icon, title, body, list }, i) => (
          <div
            key={i}
            className={cn(
              'rounded-2xl border overflow-hidden',
              'bg-white dark:bg-[#1c1b18]',
              'border-black/[0.07] dark:border-white/[0.06]'
            )}
          >
            {/* Section header */}
            <div className="px-6 py-4 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-3 bg-[#faf8f0]/60 dark:bg-[#141312]/50">
              <div className="w-8 h-8 rounded-xl bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-[#d97757]" />
              </div>
              <h2 className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-tight">
                {title}
              </h2>
            </div>

            {/* Section body */}
            <div className="px-6 py-5 space-y-3">
              <p className="text-[13px] leading-relaxed text-[#7c7269] dark:text-[#8a8278]">
                {body}
              </p>
              {list && (
                <ul className="space-y-2">
                  {list.map((item, j) => (
                    <li key={j} className="flex items-start gap-2.5">
                      <div className="w-1 h-1 rounded-full bg-[#d97757] shrink-0 mt-[7px]" />
                      <span className="text-[13px] leading-relaxed text-[#7c7269] dark:text-[#8a8278]">
                        {item}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>



      {/* ── Footer note ── */}
      <p className="text-center text-[11px] text-[#7c7269]/60 dark:text-[#8a8278]/60">
        &copy; {new Date().getFullYear()} SmartTrip AI · By using our services you agree to this policy.
      </p>
    </div>
  </div>
);

export default PrivacyPolicyPage;