import React, { useState, useContext, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Mail, Lock, UserPlus, Loader2, Sparkles, Map, ShieldCheck, ArrowLeft, RefreshCw } from 'lucide-react';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { cn } from "@/lib/utils";
import Logo from '../components/Logo';
import { toast } from 'sonner';

const RegisterPage = () => {
  const [step, setStep]       = useState(1); // 1=form, 2=otp, 3=done
  const [name, setName]       = useState('');
  const [email, setEmail]     = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp]         = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');
  const [countdown, setCountdown] = useState(0);
  const { login, user }       = useContext(AuthContext);
  const navigate              = useNavigate();
  const otpRefs               = useRef([]);

  useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  // Countdown timer for resend
  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  // STEP 1: Submit form → send OTP
  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!name || !email || !password) return;

    // 1. Username (name) should not contain numbers
    if (/\d/.test(name)) {
      const msg = 'Full name should not contain numbers.';
      setError(msg);
      toast.error(msg);
      return;
    }

    // 2. Email must have @gmail.com
    if (!email.toLowerCase().endsWith('@gmail.com')) {
      const msg = 'Only @gmail.com email addresses are allowed.';
      setError(msg);
      toast.error(msg);
      return;
    }

    // 3. Password: One cap, one small, special, and numbers
    const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*(),.?":{}|<>]).{8,}$/;
    if (!passwordRegex.test(password)) {
      const msg = 'Password must be at least 8 characters long and include: one uppercase letter, one lowercase letter, one number, and one special character.';
      setError(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    setError('');
    try {
      await api.post('/auth/send-otp', { email, name });
      setStep(2);
      setCountdown(60);
      toast.success('Verification code sent to your email!');
    } catch (err) {
      const msg = err.response?.data?.error || 'Failed to send OTP. Please try again.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };
;

  // STEP 2: Handle OTP input
  const handleOtpChange = (index, value) => {
    if (!/^\d?$/.test(value)) return; // only digits
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);

    // Auto-focus next
    if (value && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleOtpPaste = (e) => {
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      setOtp(pasted.split(''));
      otpRefs.current[5]?.focus();
    }
  };

  // STEP 2: Verify OTP → Register
  const handleVerifyAndRegister = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit code.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Verify OTP
      await api.post('/auth/verify-otp', { email, otp: otpCode });
      
      // Complete registration
      const { data } = await api.post('/auth/register', { 
        name, email, password, otp_verified: true 
      });
      login(data.user, data.token);
      toast.success('Account created successfully! Welcome to SmartTrip AI.');
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed. Please try again.');
      setOtp(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  // Resend OTP
  const handleResend = async () => {
    if (countdown > 0) return;
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/resend-otp', { email, name });
      setCountdown(60);
      setOtp(['', '', '', '', '', '']);
      setError('');
    } catch (err) {
      setError('Failed to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  const inputClass = cn(
    "w-full h-10 pl-9 pr-4 rounded-lg text-[13px]",
    "bg-[#faf8f0] dark:bg-[#141312]",
    "border border-black/[0.09] dark:border-white/[0.08]",
    "text-[#1a1816] dark:text-[#f0ede6]",
    "placeholder:text-[#7c7269]/60 dark:placeholder:text-[#8a8278]/60",
    "focus:outline-none focus:border-[#d97757]/60 focus:ring-2 focus:ring-[#d97757]/10",
    "transition-all duration-150"
  );

  const labelClass = "block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]";

  return (
    <div className="min-h-[90vh] flex items-center justify-center px-4 py-16 bg-[#fffdf5] dark:bg-[#121110]">

      {/* Background glow */}
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#d97757]/6 dark:bg-[#d97757]/5 rounded-full blur-[100px]" />
      </div>

      <div className="w-full max-w-sm relative animate-in fade-in zoom-in-95 duration-500">

        {/* Card */}
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-[0_8px_48px_rgba(0,0,0,0.07)] dark:shadow-[0_8px_48px_rgba(0,0,0,0.45)] overflow-hidden">

          {/* Top accent bar */}
          <div className="h-1 w-full bg-[#d97757]" />

          {/* ═══ STEP 1: Registration Form ═══ */}
          {step === 1 && (
            <>
              <div className="px-8 pt-8 pb-6 text-center space-y-3">
                <div className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                  <Logo size={42} variant="default" />
                </div>
                <h1 className="text-[18px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
                  Create your account
                </h1>
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                  Join SmartTrip AI and plan your first trip in seconds.
                </p>
              </div>

              <form onSubmit={handleSendOtp} className="px-8 pb-6 space-y-4">
                {/* Name */}
                <div className="space-y-1.5">
                  <label htmlFor="name" className={labelClass}>Full name</label>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                    <input id="name" type="text" placeholder="Alex Johnson" value={name}
                      onChange={(e) => setName(e.target.value)} required className={inputClass} />
                  </div>
                </div>

                {/* Email */}
                <div className="space-y-1.5">
                  <label htmlFor="email" className={labelClass}>Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                    <input id="email" type="email" placeholder="you@example.com" value={email}
                      onChange={(e) => setEmail(e.target.value)} required className={inputClass} />
                  </div>
                </div>

                {/* Password */}
                <div className="space-y-1.5">
                  <label htmlFor="password" className={labelClass}>Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                    <input id="password" type="password" placeholder="Min. 6 characters" value={password}
                      onChange={(e) => setPassword(e.target.value)} required className={inputClass} />
                  </div>
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-500/[0.08] border border-red-200/70 dark:border-red-500/20">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                    <p className="text-[12px] text-red-600 dark:text-red-400 leading-relaxed">{error}</p>
                  </div>
                )}

                {/* Submit */}
                <button type="submit" disabled={loading}
                  className={cn(
                    "w-full h-10 mt-1 rounded-lg text-[13px] font-semibold",
                    "flex items-center justify-center gap-2",
                    "bg-[#d97757] text-white",
                    "shadow-[0_2px_12px_rgba(217,119,87,0.30)]",
                    "hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px",
                    "active:translate-y-0 active:shadow-none",
                    "disabled:opacity-60 disabled:pointer-events-none",
                    "transition-all duration-150"
                  )}
                >
                  {loading 
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Sending verification…</>
                    : <><Sparkles className="w-4 h-4" /> Continue with email</>
                  }
                </button>
              </form>

              <div className="px-8 py-5 border-t border-black/[0.06] dark:border-white/[0.05] text-center">
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">
                  Already have an account?{' '}
                  <Link to="/login" className="font-semibold text-[#1a1816] dark:text-[#f0ede6] hover:text-[#d97757] dark:hover:text-[#d97757] transition-colors duration-150">
                    Sign in
                  </Link>
                </p>
              </div>
            </>
          )}

          {/* ═══ STEP 2: OTP Verification ═══ */}
          {step === 2 && (
            <>
              <div className="px-8 pt-8 pb-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center mx-auto shadow-[0_2px_12px_rgba(16,185,129,0.35)] mb-4">
                  <ShieldCheck className="w-5 h-5 text-white" />
                </div>
                <h1 className="text-[18px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">
                  Verify your email
                </h1>
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278] leading-relaxed">
                  We sent a 6-digit code to <strong className="text-[#1a1816] dark:text-[#f0ede6]">{email}</strong>
                </p>
              </div>

              <div className="px-8 pb-6 space-y-5">
                {/* OTP Input */}
                <div className="flex justify-center gap-2.5" onPaste={handleOtpPaste}>
                  {otp.map((digit, i) => (
                    <input
                      key={i}
                      ref={el => otpRefs.current[i] = el}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={e => handleOtpChange(i, e.target.value)}
                      onKeyDown={e => handleOtpKeyDown(i, e)}
                      className={cn(
                        "w-11 h-13 text-center text-[20px] font-bold rounded-lg",
                        "bg-[#faf8f0] dark:bg-[#141312]",
                        "border-2 transition-all duration-150",
                        digit 
                          ? "border-[#d97757] text-[#d97757]"
                          : "border-black/[0.09] dark:border-white/[0.08] text-[#1a1816] dark:text-[#f0ede6]",
                        "focus:outline-none focus:border-[#d97757] focus:ring-2 focus:ring-[#d97757]/15"
                      )}
                      autoFocus={i === 0}
                    />
                  ))}
                </div>

                {/* Error */}
                {error && (
                  <div className="flex items-start gap-2.5 p-3 rounded-lg bg-red-50 dark:bg-red-500/[0.08] border border-red-200/70 dark:border-red-500/20">
                    <div className="w-1.5 h-1.5 rounded-full bg-red-500 mt-1.5 shrink-0" />
                    <p className="text-[12px] text-red-600 dark:text-red-400 leading-relaxed">{error}</p>
                  </div>
                )}

                {/* Verify button */}
                <button
                  onClick={handleVerifyAndRegister}
                  disabled={loading || otp.join('').length !== 6}
                  className={cn(
                    "w-full h-10 rounded-lg text-[13px] font-semibold",
                    "flex items-center justify-center gap-2",
                    "bg-[#d97757] text-white",
                    "shadow-[0_2px_12px_rgba(217,119,87,0.30)]",
                    "hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px",
                    "disabled:opacity-60 disabled:pointer-events-none",
                    "transition-all duration-150"
                  )}
                >
                  {loading 
                    ? <><Loader2 className="w-4 h-4 animate-spin" /> Verifying…</>
                    : <><ShieldCheck className="w-4 h-4" /> Verify & Create Account</>
                  }
                </button>

                {/* Resend + Back */}
                <div className="flex items-center justify-between text-[12px]">
                  <button
                    onClick={() => { setStep(1); setError(''); setOtp(['', '', '', '', '', '']); }}
                    className="flex items-center gap-1.5 text-[#7c7269] hover:text-[#1a1816] dark:hover:text-[#f0ede6] transition-colors"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" /> Change email
                  </button>
                  <button
                    onClick={handleResend}
                    disabled={countdown > 0 || loading}
                    className={cn(
                      "flex items-center gap-1.5 transition-colors",
                      countdown > 0 
                        ? "text-[#7c7269]/50 cursor-not-allowed" 
                        : "text-[#d97757] hover:text-[#c96747]"
                    )}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    {countdown > 0 ? `Resend in ${countdown}s` : 'Resend code'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Terms */}
        <p className="text-center text-[11px] text-[#7c7269]/70 dark:text-[#8a8278]/70 mt-4 px-4">
          By creating an account you agree to our{' '}
          <Link to="/terms" className="underline underline-offset-2 hover:text-[#d97757] transition-colors duration-150">Terms</Link>
          {' '}and{' '}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-[#d97757] transition-colors duration-150">Privacy Policy</Link>.
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;