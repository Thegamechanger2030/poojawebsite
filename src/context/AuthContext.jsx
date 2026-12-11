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

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(Boolean(supabase));
  const [profile, setProfile] = useState(EMPTY_PROFILE);
  const [partnerRecord, setPartnerRecord] = useState(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [passwordRecoveryMode, setPasswordRecoveryMode] = useState(false);

  const user = session?.user || null;

  const loadAccountMetadata = useCallback(async (activeSession) => {
    if (!supabase || !activeSession?.user) {
      setProfile(EMPTY_PROFILE);
      setPartnerRecord(null);
      setIsAdmin(false);
      return;
    }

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

    try {
      await supabase.rpc('link_my_partner_account');
    } catch {
      // Safe fallback if migration has not yet been applied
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
        loadAccountMetadata(nextSession);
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
    if (error) throw error;
    if (data?.session) {
      setSession(data.session);
      await loadAccountMetadata(data.session);
    }
    return data;
  }, [loadAccountMetadata]);

  const signUpWithPassword = async ({ email, password, fullName, phone }) => {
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
    if (error) throw error;
    return data;
  };

  const sendMagicLink = async (email, redirectPath = '/my-bookings') => {
    const client = requireClient();
    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: `${window.location.origin}${redirectPath}`
      }
    });
    if (error) throw error;
  };

  const sendPhoneOtp = async (phone) => {
    const client = requireClient();
    const digits = String(phone || '').replace(/\D/g, '');
    const normalized = digits.length === 10 ? `+91${digits}` : `+${digits}`;
    const { error } = await client.auth.signInWithOtp({ phone: normalized });
    if (error) throw error;
    return normalized;
  };

  const verifyPhoneOtp = useCallback(async (phone, token) => {
    const client = requireClient();
    const { data, error } = await client.auth.verifyOtp({
      phone,
      token: token.trim(),
      type: 'sms'
    });
    if (error) throw error;
    if (data?.session) {
      setSession(data.session);
      await loadAccountMetadata(data.session);
    }
    return data;
  }, [loadAccountMetadata]);

  const signInWithGoogle = async (redirectPath = '/my-bookings') => {
    const client = requireClient();
    const { error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}${redirectPath}`
      }
    });
    if (error) throw error;
  };

  const sendPasswordReset = async (email, redirectPath = '/my-bookings') => {
    const client = requireClient();
    const { error } = await client.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}${redirectPath}`
    });
    if (error) throw error;
  };

  const updatePassword = async (newPassword) => {
    const client = requireClient();
    const { error } = await client.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setPasswordRecoveryMode(false);
  };

  const signOut = async () => {
    const client = requireClient();
    const { error } = await client.auth.signOut();
    if (error) throw error;
    setSession(null);
    setProfile(EMPTY_PROFILE);
    setPartnerRecord(null);
    setIsAdmin(false);
    setPasswordRecoveryMode(false);
  };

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
  }), [authLoading, isAdmin, partnerRecord, passwordRecoveryMode, profile, refreshAccount, saveProfile, session, signInWithPassword, user, verifyPhoneOtp]);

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
