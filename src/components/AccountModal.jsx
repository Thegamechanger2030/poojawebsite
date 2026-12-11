import React, { useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, KeyRound, LoaderCircle, Mail, Phone, ShieldCheck, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function AccountModal({ isOpen, onClose, initialMode = 'signin', redirectPath = '/my-bookings' }) {
  const {
    isConfigured,
    passwordRecoveryMode,
    authCapabilities,
    authUrlError,
    clearAuthUrlError,
    refreshAuthCapabilities,
    signInWithPassword,
    signUpWithPassword,
    sendMagicLink,
    sendPhoneOtp,
    verifyPhoneOtp,
    signInWithGoogle,
    sendPasswordReset,
    updatePassword
  } = useAuth();

  const [mode, setMode] = useState(initialMode); // 'signin' | 'signup' | 'otp' | 'forgot'
  const [otpType, setOtpType] = useState('email'); // 'email' | 'phone'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [otpSentTo, setOtpSentTo] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (isOpen) {
      refreshAuthCapabilities();
    }
  }, [isOpen, refreshAuthCapabilities]);

  const effectiveOtpType = authCapabilities.phoneEnabled ? otpType : 'email';
  const effectiveMode = (!authCapabilities.signupEnabled && mode === 'signup') ? 'signin' : mode;
  const displayedError = error || authUrlError;

  const handleClose = () => {
    setError('');
    setNotice('');
    clearAuthUrlError();
    setPassword('');
    setNewPassword('');
    setOtpSentTo('');
    setOtpCode('');
    onClose?.();
  };

  if (!isOpen && !passwordRecoveryMode) return null;

  const resetMessages = () => {
    setError('');
    setNotice('');
    clearAuthUrlError();
  };

  const handlePasswordSignIn = async (event) => {
    event.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await signInWithPassword(email, password);
      setPassword('');
      onClose?.();
    } catch (err) {
      setError(err.message || 'Sign in failed. Please check your email and password.');
    } finally {
      setBusy(false);
    }
  };

  const handleSignUp = async (event) => {
    event.preventDefault();
    resetMessages();
    if (fullName.trim().length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      const data = await signUpWithPassword({ email, password, fullName, phone });
      if (data?.session) {
        onClose?.();
      } else {
        setNotice('Account created! Please check your email to verify your address before signing in.');
      }
    } catch (err) {
      setError(err.message || 'Could not create account.');
    } finally {
      setBusy(false);
    }
  };

  const handleOtpSubmit = async (event) => {
    event.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      if (effectiveOtpType === 'email') {
        await sendMagicLink(email, redirectPath);
        setNotice('Sign-in link sent! Please check your email inbox (or spam folder).');
      } else if (!otpSentTo) {
        const digits = phone.replace(/\D/g, '');
        if (!/^(?:91|0)?[6-9]\d{9}$/.test(digits)) {
          throw new Error('Please enter a valid 10-digit Indian mobile number.');
        }
        const normalized = await sendPhoneOtp(digits.slice(-10));
        setOtpSentTo(normalized);
        setNotice(`OTP sent to ${normalized}.`);
      } else {
        await verifyPhoneOtp(otpSentTo, otpCode);
        setOtpSentTo('');
        setOtpCode('');
        onClose?.();
      }
    } catch (err) {
      setError(err.message || 'Could not complete OTP request.');
    } finally {
      setBusy(false);
    }
  };

  const handleForgot = async (event) => {
    event.preventDefault();
    resetMessages();
    setBusy(true);
    try {
      await sendPasswordReset(email, redirectPath);
      setNotice('Password reset link sent to your email.');
    } catch (err) {
      setError(err.message || 'Could not send reset email.');
    } finally {
      setBusy(false);
    }
  };

  const handleRecoveryUpdate = async (event) => {
    event.preventDefault();
    resetMessages();
    if (newPassword.length < 6) {
      setError('New password must be at least 6 characters.');
      return;
    }
    setBusy(true);
    try {
      await updatePassword(newPassword);
      setNewPassword('');
      setNotice('Password updated successfully.');
      onClose?.();
    } catch (err) {
      setError(err.message || 'Could not update password.');
    } finally {
      setBusy(false);
    }
  };

  const handleGoogle = async () => {
    resetMessages();
    setBusy(true);
    try {
      await signInWithGoogle(redirectPath);
    } catch (err) {
      setError(err.message || 'Google sign-in is not enabled yet. Please use Email/Password or Magic Link.');
      setBusy(false);
    }
  };

  const inputClass = 'mt-1 w-full rounded-xl border border-amber-300 bg-white px-3 py-2.5 text-xs text-stone-900 outline-none focus:border-amber-600 focus:ring-2 focus:ring-amber-100';

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Devotee account sign in"
        className="w-full max-w-md overflow-hidden rounded-3xl border-2 border-amber-400 bg-amber-50 text-stone-900 shadow-2xl"
      >
        <div className="flex items-center justify-between bg-rose-950 p-5 text-white">
          <div className="flex items-center gap-2.5">
            <User className="h-5 w-5 text-amber-300" />
            <div>
              <h2 className="font-serif text-lg font-bold text-amber-300">
                {passwordRecoveryMode ? 'Set New Password' : 'Devotee Account'}
              </h2>
              <p className="text-[10px] text-amber-100/80">भक्त खाता · Bookings & Profile</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={busy}
            className="rounded-lg p-1 text-amber-200 hover:text-white"
            aria-label="Close account modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="space-y-4 p-5 text-xs sm:p-6">
          {!isConfigured && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Supabase is not configured in this environment.</span>
            </p>
          )}
          {displayedError && (
            <p role="alert" className="flex items-start gap-2 rounded-xl border border-rose-300 bg-rose-50 p-3 font-medium text-rose-900">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{displayedError}</span>
            </p>
          )}
          {notice && (
            <p role="status" className="flex items-start gap-2 rounded-xl border border-emerald-300 bg-emerald-50 p-3 font-medium text-emerald-900">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{notice}</span>
            </p>
          )}

          {passwordRecoveryMode ? (
            <form onSubmit={handleRecoveryUpdate} className="space-y-3">
              <label className="block font-semibold text-stone-800">
                New Password
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className={inputClass}
                  placeholder="Minimum 6 characters"
                />
              </label>
              <button type="submit" disabled={busy} className="btn-primary w-full justify-center py-2.5 text-xs">
                {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <KeyRound className="h-4 w-4" />}
                <span>Update Password</span>
              </button>
            </form>
          ) : (
            <>
              <div className={`grid gap-1.5 rounded-xl border border-amber-300 bg-white p-1 font-bold ${authCapabilities.signupEnabled ? 'grid-cols-3' : 'grid-cols-2'}`}>
                {[
                  ['signin', 'Sign In'],
                  ...(authCapabilities.signupEnabled ? [['signup', 'Sign Up']] : []),
                  ['otp', 'Email Link']
                ].map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => { setMode(id); resetMessages(); setOtpSentTo(''); }}
                    className={`rounded-lg py-2 text-[11px] transition ${effectiveMode === id ? 'bg-rose-950 text-amber-300' : 'text-stone-700 hover:bg-amber-50'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {effectiveMode === 'signin' && (
                <form onSubmit={handlePasswordSignIn} className="space-y-3">
                  <label className="block font-semibold text-stone-800">
                    Email Address
                    <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
                  </label>
                  <label className="block font-semibold text-stone-800">
                    Password
                    <input type="password" required autoComplete="current-password" value={password} onChange={e => setPassword(e.target.value)} className={inputClass} placeholder="••••••••" />
                  </label>
                  <div className="flex justify-end">
                    <button type="button" onClick={() => { setMode('forgot'); resetMessages(); }} className="font-semibold text-rose-900 underline underline-offset-2">
                      Forgot password?
                    </button>
                  </div>
                  <button type="submit" disabled={busy || !isConfigured} className="btn-primary w-full justify-center py-2.5 text-xs">
                    {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
                    <span>Sign In</span>
                  </button>
                </form>
              )}

              {effectiveMode === 'signup' && (
                <form onSubmit={handleSignUp} className="space-y-3">
                  <label className="block font-semibold text-stone-800">
                    Full Name
                    <input type="text" required autoComplete="name" value={fullName} onChange={e => setFullName(e.target.value)} className={inputClass} placeholder="Rahul Sharma" />
                  </label>
                  <label className="block font-semibold text-stone-800">
                    WhatsApp Mobile Number
                    <input type="tel" autoComplete="tel" value={phone} onChange={e => setPhone(e.target.value)} className={inputClass} placeholder="+91 98765 43210" />
                  </label>
                  <label className="block font-semibold text-stone-800">
                    Email Address
                    <input type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
                  </label>
                  <label className="block font-semibold text-stone-800">
                    Password
                    <input type="password" required minLength={6} autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className={inputClass} placeholder="Minimum 6 characters" />
                  </label>
                  <button type="submit" disabled={busy || !isConfigured} className="btn-primary w-full justify-center py-2.5 text-xs disabled:opacity-50">
                    {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <User className="h-4 w-4" />}
                    <span>Create Account</span>
                  </button>
                </form>
              )}

              {effectiveMode === 'otp' && (
                <form onSubmit={handleOtpSubmit} className="space-y-3">
                  {authCapabilities.phoneEnabled && (
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => { setOtpType('email'); setOtpSentTo(''); resetMessages(); }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${effectiveOtpType === 'email' ? 'border-amber-600 bg-amber-100 text-rose-950' : 'border-amber-300 bg-white text-stone-700'}`}
                      >
                        <Mail className="h-3.5 w-3.5" /> Email Link
                      </button>
                      <button
                        type="button"
                        onClick={() => { setOtpType('phone'); setOtpSentTo(''); resetMessages(); }}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2 font-semibold ${effectiveOtpType === 'phone' ? 'border-amber-600 bg-amber-100 text-rose-950' : 'border-amber-300 bg-white text-stone-700'}`}
                      >
                        <Phone className="h-3.5 w-3.5" /> Mobile OTP
                      </button>
                    </div>
                  )}

                  {effectiveOtpType === 'email' ? (
                    <label className="block font-semibold text-stone-800">
                      Registered Email Address
                      <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
                    </label>
                  ) : !otpSentTo ? (
                    <label className="block font-semibold text-stone-800">
                      10-Digit Indian Mobile Number
                      <input type="tel" required inputMode="numeric" value={phone} onChange={e => setPhone(e.target.value)} className={inputClass} placeholder="9876543210" />
                    </label>
                  ) : (
                    <label className="block font-semibold text-stone-800">
                      Enter 6-Digit SMS OTP ({otpSentTo})
                      <input type="text" required inputMode="numeric" value={otpCode} onChange={e => setOtpCode(e.target.value)} className={inputClass} placeholder="123456" />
                    </label>
                  )}

                  <button type="submit" disabled={busy || !isConfigured} className="btn-primary w-full justify-center py-2.5 text-xs">
                    {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : null}
                    <span>
                      {effectiveOtpType === 'email'
                        ? 'Send Magic Sign-In Link'
                        : otpSentTo
                          ? 'Verify OTP & Sign In'
                          : 'Send SMS OTP'}
                    </span>
                  </button>
                </form>
              )}

              {effectiveMode === 'forgot' && (
                <form onSubmit={handleForgot} className="space-y-3">
                  <label className="block font-semibold text-stone-800">
                    Registered Email Address
                    <input type="email" required value={email} onChange={e => setEmail(e.target.value)} className={inputClass} placeholder="you@example.com" />
                  </label>
                  <button type="submit" disabled={busy || !isConfigured} className="btn-primary w-full justify-center py-2.5 text-xs">
                    {busy ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Mail className="h-4 w-4" />}
                    <span>Send Reset Link</span>
                  </button>
                  <button type="button" onClick={() => { setMode('signin'); resetMessages(); }} className="block w-full text-center font-semibold text-rose-900 underline">
                    Back to Sign In
                  </button>
                </form>
              )}

              {authCapabilities.googleEnabled && (
                <>
                  <div className="relative flex items-center py-1">
                    <div className="flex-grow border-t border-amber-300" />
                    <span className="mx-3 text-[10px] font-semibold uppercase text-stone-500">or</span>
                    <div className="flex-grow border-t border-amber-300" />
                  </div>

                  <button
                    type="button"
                    disabled={busy || !isConfigured}
                    onClick={handleGoogle}
                    className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-300 bg-white px-4 py-2.5 font-bold text-stone-800 shadow-sm transition hover:bg-amber-100/60 disabled:opacity-50"
                  >
                    <span>Continue with Google</span>
                  </button>
                </>
              )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
