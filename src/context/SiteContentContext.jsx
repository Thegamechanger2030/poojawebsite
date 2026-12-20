/* oxlint-disable react/only-export-components */
import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { PUJAS, POOJA_CATEGORIES, UPCOMING_FESTIVALS } from '../data/pujas';
import { PRODUCTS } from '../data/products';
import { SERVICES } from '../data/services';
import { REVIEWS } from '../data/reviews';
import { isSupabaseConfigured, supabase } from '../lib/supabase';
import { calculateOrderPaymentBreakdown } from '../utils/bookingPayment';
import { DEFAULT_KUNDALI_PRICING } from '../utils/kundaliPricing';

const DEFAULT_CONTENT = {
  pujas: PUJAS,
  pujaCategories: POOJA_CATEGORIES,
  festivals: UPCOMING_FESTIVALS,
  products: PRODUCTS,
  services: SERVICES,
  reviews: REVIEWS
};

const DEFAULT_SITE_SETTINGS = {
  announcement_ticker: '॥ जय गौ माता • जय गोपाल • जय महामायी ॥',
  daily_panchang: null,
  upi_payment: null,
  kundali_pricing: DEFAULT_KUNDALI_PRICING
};

const REMOVED_PUJA_IDS = new Set(['annaprashan', 'mundan', 'pitru-tarpan']);

function filterRemovedPujas(pujas) {
  return pujas.filter(puja => (
    !REMOVED_PUJA_IDS.has(String(puja.id))
    && !REMOVED_PUJA_IDS.has(String(puja.slug))
  ));
}

function mergeRecordsById(defaultRecords, savedRecords) {
  const merged = new Map(defaultRecords.map(record => [String(record.id), record]));
  savedRecords.forEach(record => {
    const key = String(record.id);
    merged.set(key, { ...merged.get(key), ...record });
  });
  return [...merged.values()];
}

function mergeCategories(baseCategories, pujas) {
  const seen = new Set(Array.isArray(baseCategories) ? baseCategories : ['All']);
  if (!seen.has('All')) seen.add('All');
  for (const puja of pujas || []) {
    if (puja?.isActive !== false && puja?.category) {
      seen.add(String(puja.category));
    }
  }
  return [...seen];
}

function mergeCollection(key, savedValue) {
  if (key === 'pujas' || key === 'products') {
    return mergeRecordsById(DEFAULT_CONTENT[key], savedValue);
  }
  return savedValue;
}

async function fetchSavedContent() {
  const { data, error } = await supabase
    .from('site_content')
    .select('content_key, value');

  if (error) throw new Error(`Could not load saved site content: ${error.message}`);

  const savedContent = {};
  for (const row of data || []) {
    if (!(row.content_key in DEFAULT_CONTENT)) continue;
    if (!isValidCollection(row.content_key, row.value)) {
      throw new Error(`Saved content "${row.content_key}" has an invalid format.`);
    }
    const value = mergeCollection(row.content_key, row.value);
    savedContent[row.content_key] = row.content_key === 'pujas'
      ? filterRemovedPujas(value)
      : value;
  }
  return savedContent;
}

const SiteContentContext = createContext(null);

function isValidCollection(key, value) {
  if (!Array.isArray(value)) return false;
  if (key === 'pujaCategories') {
    return value.every(item => typeof item === 'string') && value.includes('All');
  }
  return value.every(item => (
    item
    && typeof item === 'object'
    && !Array.isArray(item)
    && (typeof item.id === 'string' || typeof item.id === 'number')
  ));
}

export function SiteContentProvider({ children }) {
  const [content, setContent] = useState(DEFAULT_CONTENT);
  const [loadError, setLoadError] = useState('');
  const [siteSettings, setSiteSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [homepageInstructions, setHomepageInstructions] = useState([]);
  const [siteUpdatesError, setSiteUpdatesError] = useState('');

  const refreshContent = useCallback(async () => {
    if (!supabase) throw new Error('Website content is not connected to Supabase.');
    try {
      const savedContent = await fetchSavedContent();
      setContent(current => ({ ...current, ...savedContent }));
      setLoadError('');
    } catch (error) {
      setLoadError(error.message);
      throw error;
    }
  }, []);

  const refreshSiteUpdates = useCallback(async () => {
    if (!supabase) return;

    const [settingsResult, instructionsResult] = await Promise.all([
      supabase.from('site_settings').select('setting_key, value'),
      supabase
        .from('important_instructions')
        .select('id, title, body, priority')
        .eq('is_active', true)
        .eq('show_on_homepage', true)
        .order('created_at', { ascending: false })
    ]);
    if (settingsResult.error) throw new Error(`Could not load website settings: ${settingsResult.error.message}`);
    if (instructionsResult.error) throw new Error(`Could not load homepage notices: ${instructionsResult.error.message}`);

    setSiteSettings({
      ...DEFAULT_SITE_SETTINGS,
      ...Object.fromEntries((settingsResult.data || []).map(row => [row.setting_key, row.value]))
    });
    setHomepageInstructions(instructionsResult.data || []);
    setSiteUpdatesError('');
  }, []);

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    async function loadContent() {
      try {
        const savedContent = await fetchSavedContent();
        if (active) {
          setContent(current => ({ ...current, ...savedContent }));
          setLoadError('');
        }
      } catch (error) {
        if (active) setLoadError(error.message);
      }
    }

    loadContent();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!supabase) return undefined;
    let active = true;

    async function loadSiteUpdates() {
      try {
        const [settingsResult, instructionsResult] = await Promise.all([
          supabase.from('site_settings').select('setting_key, value'),
          supabase
            .from('important_instructions')
            .select('id, title, body, priority')
            .eq('is_active', true)
            .eq('show_on_homepage', true)
            .order('created_at', { ascending: false })
        ]);
        if (!active) return;
        if (settingsResult.error) throw new Error(`Could not load website settings: ${settingsResult.error.message}`);
        if (instructionsResult.error) throw new Error(`Could not load homepage notices: ${instructionsResult.error.message}`);

        setSiteSettings({
          ...DEFAULT_SITE_SETTINGS,
          ...Object.fromEntries((settingsResult.data || []).map(row => [row.setting_key, row.value]))
        });
        setHomepageInstructions(instructionsResult.data || []);
        setSiteUpdatesError('');
      } catch (error) {
        if (!active) return;
        setSiteUpdatesError(error.message);
        console.error('Could not load homepage settings and notices.', error);
      }
    }

    loadSiteUpdates();
    return () => { active = false; };
  }, []);

  const resolvedContent = useMemo(() => ({
    ...content,
    pujaCategories: mergeCategories(content.pujaCategories, content.pujas)
  }), [content]);

  const value = useMemo(() => ({
    content: resolvedContent,
    defaults: DEFAULT_CONTENT,
    loadError,
    siteSettings,
    homepageInstructions,
    siteUpdatesError,
    isConfigured: isSupabaseConfigured,
    refreshContent,
    refreshSiteUpdates,
    async saveCollection(key, value) {
      if (!supabase) throw new Error('Admin content editing is unavailable.');
      if (!(key in DEFAULT_CONTENT)) throw new Error('Unknown content collection.');
      if (!isValidCollection(key, value)) {
        throw new Error('Each record must be an object with an ID, and puja categories must include "All".');
      }
      const mergedValue = mergeCollection(key, value);
      const savedValue = key === 'pujas' ? filterRemovedPujas(mergedValue) : mergedValue;

      const { error } = await supabase.from('site_content').upsert({
        content_key: key,
        value: savedValue,
        updated_at: new Date().toISOString()
      });
      if (error) throw error;
      setContent(current => ({ ...current, [key]: savedValue }));
    },
    async submitPartnerApplication(application) {
      if (!supabase) throw new Error('Partner registration is unavailable right now.');

      const normalizePhone = (phone) => {
        const digits = String(phone || '').replace(/\D/g, '');
        if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
        if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
        return digits;
      };
      const normalized = {
        role: application.role,
        fullName: String(application.fullName || '').trim(),
        phone: normalizePhone(application.phone),
        email: String(application.email || '').trim(),
        city: String(application.city || '').trim(),
        experience: String(application.experience || '').trim(),
        specialization: String(application.specialization || '').trim(),
        address: String(application.address || '').trim(),
        documentPath: application.documentPath || null,
        documentName: application.documentName || null,
        documentSize: application.documentSize || null
      };

      if (!['pandit', 'astrologer', 'supplier'].includes(normalized.role)) {
        throw new Error('Please select a valid partner role.');
      }
      if (normalized.fullName.length < 2) throw new Error('Please enter your full name.');
      if (!/^[6-9][0-9]{9}$/.test(normalized.phone)) throw new Error('Please enter a valid 10-digit Indian mobile number.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(normalized.email)) throw new Error('Please enter a valid email address.');
      if (normalized.city.length < 2) throw new Error('Please enter your city.');
      if (normalized.address.length < 8) throw new Error('Please enter your complete address.');
      if (!normalized.experience) throw new Error('Please select your experience.');
      if (!normalized.specialization) throw new Error('Please enter your specialization.');

      const { data, error } = await supabase.rpc('submit_partner_application', {
        p_role: normalized.role,
        p_full_name: normalized.fullName,
        p_phone: normalized.phone,
        p_email: normalized.email,
        p_city: normalized.city,
        p_experience: normalized.experience,
        p_specialization: normalized.specialization,
        p_address: normalized.address,
        p_document_path: normalized.documentPath,
        p_document_name: normalized.documentName,
        p_document_size: normalized.documentSize
      });
      if (error) throw new Error(error.message || 'Partner registration could not be saved.');
      if (!data) throw new Error('Partner registration did not return confirmation.');
      return data;
    },
    async createBooking(order) {
      if (!supabase) throw new Error('Online booking is not set up yet. Please contact us by phone to place your order.');
      if (!Array.isArray(order?.items) || order.items.length === 0) {
        throw new Error('Your cart is empty. Please add a puja or product before booking.');
      }

      const customer = order.customer || {};
      const normalizePhone = (phone) => {
        const digits = String(phone || '').replace(/\D/g, '');
        if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
        if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
        return digits;
      };
      const phone = normalizePhone(customer.phone);
      const email = String(customer.email || '').trim();
      const name = String(customer.name || '').trim();

      if (name.length < 2) throw new Error('Please enter your full name.');
      if (!/^[6-9][0-9]{9}$/.test(phone)) throw new Error('Please enter a valid 10-digit Indian mobile number.');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Error('Please enter a valid email address.');
      const breakdown = calculateOrderPaymentBreakdown(order.items);
      const isKundaliOnly = breakdown.isKundaliOnly;
      const todayParts = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kolkata'
      }).formatToParts(new Date());
      const todayValues = Object.fromEntries(todayParts.map(({ type, value }) => [type, value]));
      const todayInIndia = `${todayValues.year}-${todayValues.month}-${todayValues.day}`;
      const bookingDate = String(customer.date || todayInIndia).trim();

      if (isKundaliOnly) {
        if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(String(customer.dob || ''))) {
          throw new Error('Please enter a valid date of birth.');
        }
        if (String(customer.tob || '').trim().length < 4) {
          throw new Error('Please enter a valid time of birth.');
        }
        if (String(customer.pob || '').trim().length < 2) {
          throw new Error('Please enter your place of birth.');
        }
        if (customer.paymentMode !== 'upi') {
          throw new Error('Kundali bookings use Direct UPI / WhatsApp payment verification.');
        }
        const isDetailedKundali = Array.isArray(order.items) && order.items.some(item => item?.id === 'pandit-whatsapp-detailed');
        if (isDetailedKundali) {
          if (!String(customer.house || '').trim()) throw new Error('House or flat details are required for Detailed Kundali delivery.');
          if (!String(customer.address || '').trim() || customer.address.trim().length < 8) {
            throw new Error('Complete delivery street address is required for Detailed Kundali.');
          }
          if (!String(customer.locality || '').trim() || !String(customer.city || '').trim()) {
            throw new Error('Locality and city are required for Detailed Kundali delivery.');
          }
          if (!/^[1-9][0-9]{5}$/.test(String(customer.pincode || '').trim())) {
            throw new Error('A valid 6-digit PIN code is required for Detailed Kundali delivery.');
          }
        }
      } else {
        if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(bookingDate)) {
          throw new Error('Please select a valid booking date.');
        }
        if (bookingDate < todayInIndia) {
          throw new Error('Past booking dates are not allowed.');
        }
        if (!String(customer.timeSlot || '').trim()) throw new Error('Please select a time slot.');
        if (!['Hindi (हिंदी)', 'Sanskrit (संस्कृत)', 'English'].includes(customer.language)) {
          throw new Error('Please select Hindi, Sanskrit, or English as the pandit language preference.');
        }
        if (!['razorpay', 'upi', 'cash'].includes(customer.paymentMode)) throw new Error('Please select a payment method.');

        const hasPuja = breakdown.hasPuja;
        if (customer.paymentMode === 'razorpay' && !breakdown.isPujaOnly) {
          throw new Error('Razorpay online payment is available for Pooja bookings only. Please choose Direct UPI.');
        }
        if (hasPuja && !['razorpay', 'upi'].includes(customer.paymentMode)) {
          throw new Error('Pooja bookings require ₹1,100 advance online payment; remaining balance is payable on the pooja day.');
        }
        if (hasPuja && !['in-person', 'online'].includes(customer.pujaMode)) {
          throw new Error('Please select whether the puja is at your location or online.');
        }
        if (customer.pujaMode === 'in-person' || !hasPuja) {
          if (!String(customer.house || '').trim()) throw new Error('House or flat details are required.');
          if (!String(customer.address || '').trim() || customer.address.trim().length < 8) {
            throw new Error('A complete street address or landmark is required.');
          }
          if (!String(customer.locality || '').trim()) throw new Error('Locality or area is required.');
          if (!String(customer.city || '').trim()) throw new Error('City is required.');
          if (!/^[1-9][0-9]{5}$/.test(String(customer.pincode || '').trim())) {
            throw new Error('A valid 6-digit PIN code is required.');
          }
        } else if (!String(customer.city || '').trim()) {
          throw new Error('City and country are required for an online puja.');
        }
      }

      const calculatedTotal = breakdown.total;
      if (!Number.isFinite(calculatedTotal) || Math.abs(calculatedTotal - Number(order.total)) > 0.01) {
        throw new Error('The cart total could not be verified. Please reopen your cart and try again.');
      }

      const normalizedCustomer = {
        ...customer,
        date: bookingDate,
        name,
        phone,
        email,
        advanceAmount: breakdown.advanceAmount,
        balanceOnPoojaDay: breakdown.balanceOnPoojaDay,
        payableNow: breakdown.payableNow,
        upiTxnRef: String(customer.upiTxnRef || '').trim()
      };
      const { data, error } = await supabase.rpc('submit_booking', {
        p_order_code: order.orderId,
        p_items: order.items,
        p_total: calculatedTotal,
        p_customer: normalizedCustomer,
        p_booking_date: `${bookingDate}T12:00:00+05:30`
      });
      if (error) throw new Error(error.message || 'The booking could not be saved. Please try again.');
      if (!data || typeof data !== 'string') {
        throw new Error('Booking submission returned an unexpected result. Please contact support.');
      }
      supabase.functions.invoke('send-booking-confirmation-email', {
        body: { orderCode: data }
      }).catch(() => {});
      return data;
    }
  }), [resolvedContent, homepageInstructions, loadError, refreshContent, refreshSiteUpdates, siteSettings, siteUpdatesError]);

  return (
    <SiteContentContext.Provider value={value}>
      {children}
    </SiteContentContext.Provider>
  );
}

export function useSiteContent() {
  const value = useContext(SiteContentContext);
  if (!value) throw new Error('useSiteContent must be used within SiteContentProvider.');
  return value;
}
