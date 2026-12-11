/* oxlint-disable react/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const AuthContext = createContext(null);

const EMPTY_PROFILE = {
  full_name: '',
  phone: '',
  email: '',
  gotra: '',
  house: '',
  locality: '',
  address: '',
  city: '',
  state: 'Uttar Pradesh',
  pincode: ''
};

const DEFAULT_AUTH_CAPABILITIES = {
  loaded: false,
  signupEnabled: true,
  emailEnabled: true,
  googleEnabled: false,
  phoneEnabled: false,
  emailConfirmRequired: false
};

export function formatAuthError(error, fallback = 'Authentication request failed. Please try again.') {
  const raw = String(error?.message || error?.error_description || error || '').trim();
  const code = String(error?.code || error?.error_code || '').toLowerCase();
  const lower = raw.toLowerCase();

  if (code === 'signup_disabled' || lower.includes('signups not allowed')) {
    return 'नया अकाउंट बनाना (User Signups) अभी Supabase Dashboard में बंद है। कृपया Sign In करें या Admin से Authentication -> Allow new users to sign up चालू कराएं।';
  }
  if (code === 'phone_provider_disabled' || lower.includes('unsupported phone provider')) {
    return 'मोबाइल SMS OTP अभी सक्षम नहीं है। कृपया Email & Password या Email Link से लॉगिन करें।';
  }
  if (lower.includes('provider is not enabled')) {
    return 'Google Sign-In अभी Supabase Dashboard में सक्षम नहीं है। कृपया Email & Password से Sign In करें।';
  }
  if (code === 'invalid_credentials' || lower.includes('invalid login credentials')) {
    return 'Email या Password गलत है। यदि आपका अकाउंट नहीं बना है तो पहले Create Account करें, या Forgot Password उपयोग करें।';
  }
  if (code === 'email_not_confirmed' || lower.includes('email not confirmed')) {
    return 'कृपया पहले अपने Email Inbox/Spam में आए वेरिफिकेशन लिंक पर क्लिक करके ईमेल सत्यापित करें।';
  }
  if (code === 'over_email_send_rate_limit' || lower.includes('rate limit')) {
    return 'अभी बहुत अधिक ईमेल अनुरोध भेजे गए हैं। कृपया कुछ मिनट बाद प्रयास करें या Password से Sign In करें।';
  }
  if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
    return 'इंटरनेट या Supabase सर्वर से संपर्क नहीं हो पा रहा है। कृपया नेटवर्क जाँचकर पुनः प्रयास करें।';
  }
  return raw || fallback;
}

function readAuthUrlError() {
  try {
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const errDesc = searchParams.get('error_description')
      || hashParams.get('error_description')
      || searchParams.get('error')
      || hashParams.get('error');
    if (!errDesc) return '';
    const cleanedSearch = new URLSearchParams(window.location.search);
    cleanedSearch.delete('error');
    cleanedSearch.delete('error_code');
    cleanedSearch.delete('error_description');
    const nextSearch = cleanedSearch.toString();
    const nextUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`;
    window.history.replaceState(null, '', nextUrl);
    return formatAuthError(decodeURIComponent(errDesc.replace(/\+/g, ' ')));
  } catch {
    return '';
  }
}

async function fetchAuthCapabilities() {
  const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) return DEFAULT_AUTH_CAPABILITIES;

  try {
    const response = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: { apikey: supabaseAnonKey }
    });
    if (!response.ok) return DEFAULT_AUTH_CAPABILITIES;
    const settings = await response.json();
    return {
      loaded: true,
      signupEnabled: settings?.disable_signup !== true,
      emailEnabled: settings?.external?.email !== false,
      googleEnabled: Boolean(settings?.external?.google),
      phoneEnabled: Boolean(settings?.external?.phone),
      emailConfirmRequired: settings?.mailer_autoconfirm === false
    };
  } catch {
    return DEFAULT_AUTH_CAPABILITIES;
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [partnerRecord, setPartnerRecord] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);
  const [authCapabilities, setAuthCapabilities] = useState(DEFAULT_AUTH_CAPABILITIES);
  const [authUrlError, setAuthUrlError] = useState(readAuthUrlError);

  const user = session?.user || null;

  const refreshAuthCapabilities = useCallback(async () => {
    const next = await fetchAuthCapabilities();
    setAuthCapabilities(next);
    return next;
  }, []);

  const loadAccountMetadata = useCallback(async (activeSession) => {
    if (!supabase || !activeSession?.user) {
      setProfile(EMPTY_PROFILE);
      setPartnerRecord(null);
      setIsAdmin(false);
      return;
    }

    try {
      const userId = activeSession.user.id;
      const userEmail = activeSession.user.email || '';

      const [adminRes, profileRes] = await Promise.all([
        supabase.from('admin_users').select('user_id').eq('user_id', userId).maybeSingle(),
        supabase.from('customer_profiles').select('*').eq('user_id', userId).maybeSingle()
      ]);

      setIsAdmin(Boolean(!adminRes.error && adminRes.data));

      if (!profileRes.error && profileRes.data) {
        setProfile({ ...EMPTY_PROFILE, ...profileRes.data });
      } else {
        setProfile({
          ...EMPTY_PROFILE,
          full_name: activeSession.user.user_metadata?.full_name || '',
          phone: activeSession.user.user_metadata?.phone || activeSession.user.phone || '',
          email: userEmail
        });
      }

      const { error: linkErr } = await supabase.rpc('link_my_partner_account');
      if (linkErr) {
        // Ignore if user has no unlinked partner application
      }

      const partnerRes = await supabase
        .from('partner_applications')
        .select('id, role, full_name, phone, email, city, experience, specialization, address, status, review_notes, reviewed_at, created_at, user_id')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if (!partnerRes.error && partnerRes.data) {
        setPartnerRecord(partnerRes.data);
      } else {
        setPartnerRecord(null);
      }
    } catch {
      // Keep session signed in even if optional profile/partner metadata fails temporarily
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchAuthCapabilities().then(next => {
      if (active) setAuthCapabilities(next);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;

    let active = true;

    async function initAuth() {
      try {
        const { data } = await supabase.auth.getSession();
        if (!active) return;
        const currentSession = data?.session || null;
        setSession(currentSession);
        if (currentSession) {
          await loadAccountMetadata(currentSession);
        }
      } catch {
        // Ignore stale session errors on boot
      } finally {
        if (active) setAuthLoading(false);
      }
    }

    initAuth();

    const { data: listener } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoveryMode(true);
      }
      setSession(nextSession);
      if (nextSession) {
        queueMicrotask(() => {
          if (active) loadAccountMetadata(nextSession);
        });
      } else {
        setProfile(EMPTY_PROFILE);
        setPartnerRecord(null);
        setIsAdmin(false);
      }
    });

    return () => {
      active = false;
      listener.subscription.unsubscribe();
    };
  }, [loadAccountMetadata]);

  const requireClient = () => {
    if (!supabase) {
      throw new Error('Authentication is not configured yet. Please check Supabase environment keys.');
    }
    return supabase;
  };

  const signInWithPassword = useCallback(async (email, password) => {
    const client = requireClient();
    const { data, error } = await client.auth.signInWithPassword({
      email: email.trim(),
      password
    });
    if (error) throw new Error(formatAuthError(error));
    if (data?.session) {
      setSession(data.session);
      await loadAccountMetadata(data.session);
    }
    return data;
  }, [loadAccountMetadata]);

  const signUpWithPassword = useCallback(async ({ email, password, fullName, phone }) => {
    const client = requireClient();
    const { data, error } = await client.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: {
          full_name: String(fullName || '').trim(),
          phone: String(phone || '').trim()
        },
        emailRedirectTo: `${window.location.origin}/my-bookings`
      }
    });
    if (error) throw new Error(formatAuthError(error));
    if (data?.session) {
      setSession(data.session);
      await loadAccountMetadata(data.session);
    }
    return data;
  }, [loadAccountMetadata]);

  const sendMagicLink = useCallback(async (email, redirectPath = '/my-bookings') => {
    const client = requireClient();
    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: authCapabilities.signupEnabled,
        emailRedirectTo: `${window.location.origin}${redirectPath}`
      }
    });
    if (error) throw new Error(formatAuthError(error));
  }, [authCapabilities.signupEnabled]);

  const sendPhoneOtp = async (phone) => {
    const client = requireClient();
    const digits = String(phone || '').replace(/\D/g, '');
    const normalized = digits.length === 10 ? `+91${digits}` : `+${digits}`;
    const { error } = await client.auth.signInWithOtp({ phone: normalized });
    if (error) throw new Error(formatAuthError(error));
    return normalized;
  };

  const verifyPhoneOtp = useCallback(async (phone, token) => {
    const client = requireClient();
    const { data, error } = await client.auth.verifyOtp({
      phone,
      token: token.trim(),
      type: 'sms'
    });
    if (error) throw new Error(formatAuthError(error));
    if (data?.session) {
      setSession(data.session);
      await loadAccountMetadata(data.session);
    }
    return data;
  }, [loadAccountMetadata]);

  const signInWithGoogle = useCallback(async (redirectPath = '/my-bookings') => {
    const client = requireClient();
    const caps = authCapabilities.loaded ? authCapabilities : await refreshAuthCapabilities();
    if (!caps.googleEnabled) {
      throw new Error(formatAuthError('provider is not enabled'));
    }
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${redirectPath}`
      }
    });
    if (error) throw new Error(formatAuthError(error));
  }, [authCapabilities, refreshAuthCapabilities]);

  const sendPasswordReset = async (email, redirectPath = '/my-bookings') => {
    const client = requireClient();
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}${redirectPath}`
    });
    if (error) throw new Error(formatAuthError(error));
  };

  const updatePassword = async (newPassword) => {
    const client = requireClient();
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw new Error(formatAuthError(error));
    setPasswordRecoveryMode(false);
  };

  const signOut = useCallback(async () => {
    const client = requireClient();
    try {
      await client.auth.signOut({ scope: 'local' });
    } catch {
      // Clear client state even if session token already expired
    } finally {
      setSession(null);
      setProfile(EMPTY_PROFILE);
      setPartnerRecord(null);
      setIsAdmin(false);
      setPasswordRecoveryMode(false);
    }
  }, []);

  const saveProfile = useCallback(async (nextProfile) => {
    const client = requireClient();
    if (!user) throw new Error('Please sign in to save your profile.');
    const payload = {
      user_id: user.id,
      full_name: String(nextProfile.full_name || '').trim(),
      phone: String(nextProfile.phone || '').trim(),
      email: String(nextProfile.email || user.email || '').trim(),
      gotra: String(nextProfile.gotra || '').trim(),
      house: String(nextProfile.house || '').trim(),
      locality: String(nextProfile.locality || '').trim(),
      address: String(nextProfile.address || '').trim(),
      city: String(nextProfile.city || '').trim(),
      state: String(nextProfile.state || 'Uttar Pradesh').trim(),
      pincode: String(nextProfile.pincode || '').trim(),
      updated_at: new Date().toISOString()
    };
    const { data, error } = await client
      .from('customer_profiles')
      .upsert(payload, { onConflict: 'user_id' })
      .select('*')
      .single();
    if (error) throw error;
    setProfile({ ...EMPTY_PROFILE, ...data });
    return data;
  }, [user]);

  const refreshAccount = useCallback(async () => {
    if (session) {
      await loadAccountMetadata(session);
    }
  }, [loadAccountMetadata, session]);

  const value = useMemo(() => ({
    isConfigured: isSupabaseConfigured,
    session,
    user,
    authLoading,
    profile,
    partnerRecord,
    isAdmin,
    authCapabilities,
    authUrlError,
    clearAuthUrlError: () => setAuthUrlError(''),
    refreshAuthCapabilities,
    passwordRecoveryMode,
    clearPasswordRecovery: () => setPasswordRecoveryMode(false),
    refreshAccount,
    signInWithPassword,
    signUpWithPassword,
    sendMagicLink,
    sendPhoneOtp,
    verifyPhoneOtp,
    signInWithGoogle,
    sendPasswordReset,
    updatePassword,
    signOut,
    saveProfile
  }), [authCapabilities, authLoading, authUrlError, isAdmin, partnerRecord, passwordRecoveryMode, profile, refreshAccount, refreshAuthCapabilities, saveProfile, sendMagicLink, session, signInWithGoogle, signInWithPassword, signOut, signUpWithPassword, user, verifyPhoneOtp]);

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const value = useContext(AuthContext);
  if (!value) throw new Error('useAuth must be used within AuthProvider.');
  return value;
}
