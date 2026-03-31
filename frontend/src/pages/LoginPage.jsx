import React, { useState, useContext, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, LogIn, Loader2, Map, ShieldCheck, ArrowLeft, RefreshCw } from 'lucide-react';
import api from '../api';
import { AuthContext } from '../context/AuthContext';
import { cn } from "@/lib/utils";
import Logo from '../components/Logo';
import { toast } from 'sonner';

const LoginPage = () => {
  const [step, setStep] = useState(1); // 1=login, 2=otp
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const { login, user } = useContext(AuthContext);
  const navigate = useNavigate();
  const otpRefs = useRef([]);

  useEffect(() => {
    if (user) navigate('/');
  }, [user, navigate]);

  useEffect(() => {
    if (countdown <= 0) return;
    const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [countdown]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    // Email must have @gmail.com
    if (!email.toLowerCase().endsWith('@gmail.com')) {
      const msg = 'Only @gmail.com email addresses are allowed.';
      setError(msg);
      toast.error(msg);
      return;
    }

    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/login', { email, password });
      
      if (data.otp_required) {
        setStep(2);
        setCountdown(60);
        toast.info(data.message || 'OTP sent for verification');
      } else {
        login(data.user, data.token);
        toast.success('Welcome back!');
        navigate('/dashboard');
      }
    } catch (err) {
      const msg = err.response?.data?.error || 'Invalid email or password.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyLogin = async () => {
    const otpCode = otp.join('');
    if (otpCode.length !== 6) {
      setError('Please enter the complete 6-digit code.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await api.post('/auth/verify-login', { email, otp: otpCode });
      login(data.user, data.token);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Verification failed. Please try again.');
      setOtp(['', '', '', '', '', '']);
      otpRefs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (countdown > 0) return;
    setLoading(true);
    setError('');
    try {
      await api.post('/auth/login', { email, password }); // This will trigger a new OTP
      setCountdown(60);
      setOtp(['', '', '', '', '', '']);
      setError('');
    } catch (err) {
      setError('Failed to resend OTP.');
    } finally {
      setLoading(false);
    }
  };

  const handleOtpChange = (index, value) => {
    if (!/^\d?$/.test(value)) return;
    const newOtp = [...otp];
    newOtp[index] = value;
    setOtp(newOtp);
    if (value && index < 5) otpRefs.current[index + 1]?.focus();
  };

  const handleOtpKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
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

  return (
    <div className="min-h-[90vh] flex items-center justify-center px-4 py-16 bg-[#fffdf5] dark:bg-[#121110]">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[400px] bg-[#d97757]/6 dark:bg-[#d97757]/5 rounded-full blur-[100px]" />
      </div>

      <div className="w-full max-w-sm relative animate-in fade-in zoom-in-95 duration-500">
        <div className="rounded-2xl border border-black/[0.08] dark:border-white/[0.07] bg-white dark:bg-[#1c1b18] shadow-[0_8px_48px_rgba(0,0,0,0.07)] dark:shadow-[0_8px_48px_rgba(0,0,0,0.45)] overflow-hidden">
          <div className="h-1 w-full bg-[#d97757]" />

          {step === 1 ? (
            <>
              <div className="px-8 pt-8 pb-6 text-center space-y-3">
                <div className="w-12 h-12 flex items-center justify-center mx-auto mb-4">
                  <Logo size={42} variant="default" />
                </div>
                <h1 className="text-[18px] font-bold tracking-tight text-[#1a1816] dark:text-[#f0ede6]">Welcome back</h1>
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Sign in to continue planning your adventures.</p>
              </div>

              <form onSubmit={handleSubmit} className="px-8 pb-6 space-y-4">
                <div className="space-y-1.5">
                  <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]">Email address</label>
                  <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                    <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]">Password</label>
                    <Link to="/forgot-password" size="sm" className="text-[12px] text-[#7c7269] hover:text-[#d97757]">Forgot password?</Link>
                  </div>
                  <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                    <input type="password" placeholder="Your password" value={password} onChange={(e) => setPassword(e.target.value)} required className={inputClass} />
                  </div>
                </div>

                {error && (
                  <div className="p-3 rounded-lg bg-red-50 dark:bg-red-500/[0.08] border border-red-200/70 dark:border-red-500/20 text-[12px] text-red-600 dark:text-red-400">
                    {error}
                  </div>
                )}

                <button type="submit" disabled={loading} className="w-full h-10 rounded-lg text-[13px] font-semibold flex items-center justify-center gap-2 bg-[#d97757] text-white shadow-md hover:-translate-y-px transition-all disabled:opacity-50">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <>Sign in <LogIn className="w-3.5 h-3.5" /></>}
                </button>
              </form>

              <div className="px-8 py-5 border-t border-black/[0.06] dark:border-white/[0.05] text-center">
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">
                  Don't have an account? <Link to="/register" className="font-semibold text-[#1a1816] dark:text-[#f0ede6] hover:text-[#d97757]">Create one free</Link>
                </p>
              </div>
            </>
          ) : (
            <>
              <div className="px-8 pt-8 pb-6 text-center space-y-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center mx-auto shadow-md mb-4">
                  <ShieldCheck className="w-5 h-5 text-white" />
                </div>
                <h1 className="text-[18px] font-bold text-[#1a1816] dark:text-[#f0ede6]">Verify your account</h1>
                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">We sent a verification code to <strong className="text-[#1a1816] dark:text-[#f0ede6]">{email}</strong></p>
              </div>

              <div className="px-8 pb-8 space-y-6">
                <div className="flex justify-center gap-2.5">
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
                        "w-11 h-13 text-center text-[20px] font-bold rounded-lg border-2 bg-transparent",
                        digit ? "border-[#d97757] text-[#d97757]" : "border-black/[0.09] dark:border-white/[0.08] text-[#1a1816] dark:text-[#f0ede6]"
                      )}
                    />
                  ))}
                </div>

                {error && <p className="text-[12px] text-red-500 text-center">{error}</p>}

                <button onClick={handleVerifyLogin} disabled={loading || otp.join('').length !== 6} className="w-full h-10 rounded-lg text-[13px] font-semibold bg-[#d97757] text-white shadow-md disabled:opacity-50">
                  {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify & Sign in"}
                </button>

                <div className="flex items-center justify-between text-[12px]">
                  <button onClick={() => setStep(1)} className="text-[#7c7269] hover:text-[#1a1816] transition-colors flex items-center gap-1.5">
                    <ArrowLeft className="w-3.5 h-3.5" /> Back
                  </button>
                  <button onClick={handleResend} disabled={countdown > 0} className={cn(countdown > 0 ? "text-[#7c7269]/50" : "text-[#d97757] hover:underline flex items-center gap-1.5")}>
                    <RefreshCw className="w-3.5 h-3.5" /> {countdown > 0 ? `Resend in ${countdown}s` : "Resend code"}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <p className="text-center text-[11px] text-[#7c7269]/70 mt-4 px-4 space-x-2">
          <span>Protected by SmartTrip AI</span>
          <span>·</span>
          <Link to="/privacy" className="underline hover:text-[#d97757]">Privacy Policy</Link>
          <span>·</span>
          <Link to="/terms" className="underline hover:text-[#d97757]">Terms</Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;