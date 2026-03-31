import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Mail, Lock, ShieldCheck, Loader2, Map, ArrowLeft, RefreshCw, CheckCircle2 } from 'lucide-react';
import api from '../api';
import { cn } from "@/lib/utils";

const ForgotPasswordPage = () => {
    const [step, setStep] = useState(1); // 1: Email, 2: OTP, 3: New Password, 4: Success
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState(['', '', '', '', '', '']);
    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [countdown, setCountdown] = useState(0);
    const navigate = useNavigate();
    const otpRefs = useRef([]);

    // Countdown timer for resend
    useEffect(() => {
        if (countdown <= 0) return;
        const timer = setTimeout(() => setCountdown(c => c - 1), 1000);
        return () => clearTimeout(timer);
    }, [countdown]);

    // STEP 1: Send OTP
    const handleSendOtp = async (e) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            await api.post('/auth/forgot-password', { email });
            setStep(2);
            setCountdown(60);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to send reset code.');
        } finally {
            setLoading(false);
        }
    };

    // STEP 2: Verify OTP
    const handleVerifyOtp = async () => {
        const otpCode = otp.join('');
        if (otpCode.length !== 6) {
            setError('Please enter the complete 6-digit code.');
            return;
        }
        setLoading(true);
        setError('');
        try {
            await api.post('/auth/verify-password-reset', { email, otp: otpCode });
            setStep(3);
        } catch (err) {
            setError(err.response?.data?.error || 'Verification failed.');
            setOtp(['', '', '', '', '', '']);
            otpRefs.current[0]?.focus();
        } finally {
            setLoading(false);
        }
    };

    // STEP 3: Reset Password
    const handleResetPassword = async (e) => {
        e.preventDefault();
        if (password !== confirmPassword) {
            setError('Passwords do not match.');
            return;
        }
        if (password.length < 6) {
            setError('Password must be at least 6 characters.');
            return;
        }
        setLoading(true);
        setError('');
        try {
            await api.post('/auth/reset-password', { email, password });
            setStep(4);
        } catch (err) {
            setError(err.response?.data?.error || 'Failed to reset password.');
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
            await api.post('/auth/forgot-password', { email });
            setCountdown(60);
            setOtp(['', '', '', '', '', '']);
            setError('');
        } catch (err) {
            setError('Failed to resend code.');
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

    const buttonClass = cn(
        "w-full h-10 mt-1 rounded-lg text-[13px] font-semibold",
        "flex items-center justify-center gap-2",
        "bg-[#d97757] text-white",
        "shadow-[0_2px_12px_rgba(217,119,87,0.30)]",
        "hover:shadow-[0_4px_20px_rgba(217,119,87,0.40)] hover:-translate-y-px",
        "active:translate-y-0 active:shadow-none",
        "disabled:opacity-60 disabled:pointer-events-none",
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

                    {/* STEP 1: Email Form */}
                    {step === 1 && (
                        <div className="p-8">
                            <div className="text-center space-y-3 mb-8">
                                <div className="w-10 h-10 rounded-xl bg-[#d97757] flex items-center justify-center mx-auto shadow-[0_2px_12px_rgba(217,119,87,0.35)] mb-4">
                                    <Lock className="w-5 h-5 text-white" />
                                </div>
                                <h1 className="text-[18px] font-bold text-[#1a1816] dark:text-[#f0ede6]">Forgot Password?</h1>
                                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">No worries! Enter your email to receive a reset code.</p>
                            </div>

                            <form onSubmit={handleSendOtp} className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]">Email Address</label>
                                    <div className="relative">
                                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                                        <input type="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} required className={inputClass} />
                                    </div>
                                </div>
                                {error && <p className="text-[12px] text-red-500">{error}</p>}
                                <button type="submit" disabled={loading} className={buttonClass}>
                                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Send Reset Code"}
                                </button>
                            </form>
                            <Link to="/login" className="flex items-center justify-center gap-1.5 text-[13px] text-[#7c7269] hover:text-[#d97757] mt-6 transition-colors">
                                <ArrowLeft className="w-3.5 h-3.5" /> Back to Login
                            </Link>
                        </div>
                    )}

                    {/* STEP 2: OTP Verification */}
                    {step === 2 && (
                        <div className="p-8">
                            <div className="text-center space-y-3 mb-8">
                                <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center mx-auto shadow-[0_2px_12px_rgba(16,185,129,0.35)] mb-4">
                                    <ShieldCheck className="w-5 h-5 text-white" />
                                </div>
                                <h1 className="text-[18px] font-bold text-[#1a1816] dark:text-[#f0ede6]">Check your email</h1>
                                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">We've sent a 6-digit code to <strong className="text-[#1a1816] dark:text-[#f0ede6]">{email}</strong></p>
                            </div>

                            <div className="space-y-6">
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
                                                "w-11 h-13 text-center text-[20px] font-bold rounded-lg border-2 bg-[#faf8f0] dark:bg-[#141312]",
                                                digit ? "border-[#d97757] text-[#d97757]" : "border-black/[0.09] dark:border-white/[0.08]"
                                            )}
                                        />
                                    ))}
                                </div>
                                {error && <p className="text-[12px] text-red-500 text-center">{error}</p>}
                                <button onClick={handleVerifyOtp} disabled={loading || otp.join('').length !== 6} className={buttonClass}>
                                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Verify Code"}
                                </button>
                                <div className="flex items-center justify-between text-[12px]">
                                    <button onClick={() => setStep(1)} className="text-[#7c7269] hover:text-[#1a1816] transition-colors flex items-center gap-1.5">
                                        <ArrowLeft className="w-3.5 h-3.5" /> Back
                                    </button>
                                    <button onClick={handleResend} disabled={countdown > 0} className={cn(countdown > 0 ? "text-[#7c7269]/50" : "text-[#d97757] hover:underline flex items-center gap-1.5")}>
                                        <RefreshCw className="w-3.5 h-3.5" /> {countdown > 0 ? `Resend in ${countdown}s` : "Resend Code"}
                                    </button>
                                </div>
                            </div>
                        </div>
                    )}

                    {/* STEP 3: New Password */}
                    {step === 3 && (
                        <div className="p-8">
                            <div className="text-center space-y-3 mb-8">
                                <div className="w-10 h-10 rounded-xl bg-[#d97757] flex items-center justify-center mx-auto shadow-[0_2px_12px_rgba(217,119,87,0.35)] mb-4">
                                    <Lock className="w-5 h-5 text-white" />
                                </div>
                                <h1 className="text-[18px] font-bold text-[#1a1816] dark:text-[#f0ede6]">New Password</h1>
                                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Set a secure password for your account.</p>
                            </div>

                            <form onSubmit={handleResetPassword} className="space-y-4">
                                <div className="space-y-1.5">
                                    <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]">New Password</label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                                        <input type="password" placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required className={inputClass} />
                                    </div>
                                </div>
                                <div className="space-y-1.5">
                                    <label className="block text-[12px] font-medium text-[#1a1816] dark:text-[#f0ede6]">Confirm New Password</label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#7c7269] dark:text-[#8a8278]" />
                                        <input type="password" placeholder="••••••••" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required className={inputClass} />
                                    </div>
                                </div>
                                {error && <p className="text-[12px] text-red-500">{error}</p>}
                                <button type="submit" disabled={loading} className={buttonClass}>
                                    {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reset Password"}
                                </button>
                            </form>
                        </div>
                    )}

                    {/* STEP 4: Success */}
                    {step === 4 && (
                        <div className="p-8 text-center space-y-6">
                            <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 flex items-center justify-center mx-auto mb-4">
                                <CheckCircle2 className="w-10 h-10 text-emerald-500" />
                            </div>
                            <div className="space-y-2">
                                <h1 className="text-[20px] font-bold text-[#1a1816] dark:text-[#f0ede6]">Password Reset!</h1>
                                <p className="text-[13px] text-[#7c7269] dark:text-[#8a8278]">Your password has been updated successfully. You can now log in with your new credentials.</p>
                            </div>
                            <button onClick={() => navigate('/login')} className={buttonClass}>
                                Back to Login
                            </button>
                        </div>
                    )}
                </div>

                <p className="text-center text-[11px] text-[#7c7269]/70 mt-4 px-4">
                    Protected by SmartTrip AI Securiy
                </p>
            </div>
        </div>
    );
};

export default ForgotPasswordPage;
