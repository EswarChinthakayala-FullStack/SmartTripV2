import React from 'react';
import { Scale, Info, AlertTriangle, CheckCircle2, FileText, Mail, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

const SECTIONS = [
  {
    icon: Info,
    title: '1. Acceptance of terms',
    body: 'By accessing or using SmartTrip AI, you agree to be bound by these Terms of Service and all applicable laws. If you do not agree to all of these terms, do not use our services. We reserve the right to update these terms at any time with notice provided via email or in-app notification.',
  },
  {
    icon: CheckCircle2,
    title: '2. User obligations',
    body: 'To use SmartTrip AI responsibly, you agree to the following:',
    list: [
      'You must provide accurate information during registration and verification.',
      'The SOS feature must only be used in genuine emergencies — misuse may result in account termination.',
      'You are responsible for maintaining the security of your account credentials and OTP codes.',
      'Any misuse of AI discovery agents or automated scraping may lead to immediate account suspension.',
    ],
  },
  {
    icon: AlertTriangle,
    title: '3. Disclaimers & limitations',
    body: 'SmartTrip AI provides travel information for general informational purposes only. We do not guarantee the availability or accuracy of third-party flight, train, or hotel data fetched through our services. Users should independently verify all details before making financial commitments.',
  },
  {
    icon: FileText,
    title: '4. Intellectual property',
    body: 'All content, trademarks, and technology on SmartTrip AI — including our AI models, itinerary generation system, and UI — are the exclusive property of SmartTrip AI and its licensors. You may not reproduce or redistribute without prior written consent.',
  },
  {
    icon: Scale,
    title: '5. Governing law',
    body: 'These terms shall be governed by and construed in accordance with the laws of the jurisdiction in which SmartTrip AI is registered, without regard to its conflict of law provisions.',
  },
];

const TermsPage = () => (
  <div className="min-h-screen bg-[#fffdf5] dark:bg-[#121110] py-16 md:py-24 px-4">
    <div className="max-w-2xl mx-auto space-y-10">

      {/* Header */}
      <div className="space-y-4 text-center">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[#d97757]/10 border border-[#d97757]/20 mx-auto">
          <Scale className="w-5 h-5 text-[#d97757]" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-[28px] md:text-[32px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
            Terms of Service
          </h1>
          <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">
            Last updated March 2024 · SmartTrip AI
          </p>
        </div>
        <p className="text-[14px] leading-relaxed text-[#7c7269] dark:text-[#8a8278] max-w-lg mx-auto">
          Please read these terms carefully before using our platform. By accessing SmartTrip AI, you agree to be bound by the conditions below.
        </p>
      </div>

      {/* Sections */}
      <div className="space-y-4">
        {SECTIONS.map(({ icon: Icon, title, body, list }, i) => (
          <div key={i} className={cn(
            'rounded-2xl border overflow-hidden',
            'bg-white dark:bg-[#1c1b18]',
            'border-black/[0.07] dark:border-white/[0.06]'
          )}>
            <div className="px-6 py-4 border-b border-black/[0.05] dark:border-white/[0.04] flex items-center gap-3 bg-[#faf8f0]/60 dark:bg-[#141312]/50">
              <div className="w-8 h-8 rounded-xl bg-[#d97757]/10 border border-[#d97757]/20 flex items-center justify-center shrink-0">
                <Icon className="w-4 h-4 text-[#d97757]" />
              </div>
              <h2 className="text-[14px] font-semibold text-[#1a1816] dark:text-[#f0ede6] leading-tight">
                {title}
              </h2>
            </div>
            <div className="px-6 py-5 space-y-3">
              <p className="text-[13px] leading-relaxed text-[#7c7269] dark:text-[#8a8278]">{body}</p>
              {list && (
                <ul className="space-y-2">
                  {list.map((item, j) => (
                    <li key={j} className="flex items-start gap-2.5">
                      <div className="w-1 h-1 rounded-full bg-[#d97757] shrink-0 mt-[7px]" />
                      <span className="text-[13px] leading-relaxed text-[#7c7269] dark:text-[#8a8278]">{item}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ))}
      </div>



      <p className="text-center text-[11px] text-[#7c7269]/60 dark:text-[#8a8278]/60">
        © {new Date().getFullYear()} SmartTrip AI · By using our services you agree to these terms.
      </p>
    </div>
  </div>
);

export default TermsPage;