/* oxlint-disable react/only-export-components */
import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { PUJAS, POOJA_CATEGORIES, UPCOMING_FESTIVALS } from '../data/pujas';
import { PRODUCTS } from '../data/products';
import { SERVICES } from '../data/services';
import { REVIEWS } from '../data/reviews';
import { isSupabaseConfigured, supabase } from '../lib/supabase';

const DEFAULT_CONTENT = {
  pujas: PUJAS,
  pujaCategories: POOJA_CATEGORIES,
  festivals: UPCOMING_FESTIVALS,
  products: PRODUCTS,
  services: SERVICES,
  reviews: REVIEWS
};

const REMOVED_PUJA_IDS = new Set(['annaprashan', 'mundan', 'pitru-tarpan']);

function filterRemovedPujas(pujas) {
  return pujas.filter(puja => (
    !REMOVED_PUJA_IDS.has(String(puja.id))
    && !REMOVED_PUJA_IDS.has(String(puja.slug))
  ));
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

  useEffect(() => {
    if (!supabase) return;

    let active = true;

    async function loadContent() {
      const { data, error } = await supabase
        .from('site_content')
        .select('content_key, value');

      if (error) {
        if (active) setLoadError(`Could not load saved site content: ${error.message}`);
        return;
      }

      const savedContent = {};
      for (const row of data) {
        if (!(row.content_key in DEFAULT_CONTENT)) continue;
        if (!isValidCollection(row.content_key, row.value)) {
          if (active) setLoadError(`Saved content "${row.content_key}" has an invalid format.`);
          return;
        }
        savedContent[row.content_key] = row.content_key === 'pujas'
          ? filterRemovedPujas(row.value)
          : row.value;
      }

      if (active) {
        setContent(current => ({ ...current, ...savedContent }));
        setLoadError('');
      }
    }

    loadContent();
    return () => {
      active = false;
    };
  }, []);

  const value = useMemo(() => ({
    content,
    defaults: DEFAULT_CONTENT,
    loadError,
    isConfigured: isSupabaseConfigured,
    async saveCollection(key, value) {
      if (!supabase) throw new Error('Admin content editing is unavailable.');
      if (!(key in DEFAULT_CONTENT)) throw new Error('Unknown content collection.');
      if (!isValidCollection(key, value)) {
        throw new Error('Each record must be an object with an ID, and puja categories must include "All".');
      }
      const savedValue = key === 'pujas' ? filterRemovedPujas(value) : value;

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
      if (!/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(customer.date || '')) {
        throw new Error('Please select a valid booking date.');
      }
      const todayParts = new Intl.DateTimeFormat('en-CA', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        timeZone: 'Asia/Kolkata'
      }).formatToParts(new Date());
      const todayValues = Object.fromEntries(todayParts.map(({ type, value }) => [type, value]));
      const todayInIndia = `${todayValues.year}-${todayValues.month}-${todayValues.day}`;
      if (customer.date < todayInIndia) {
        throw new Error('Past booking dates are not allowed.');
      }
      if (!String(customer.timeSlot || '').trim()) throw new Error('Please select a time slot.');
      if (!String(customer.language || '').trim()) throw new Error('Please select a language preference.');
      if (!['upi', 'cash'].includes(customer.paymentMode)) throw new Error('Please select a payment method.');

      const hasPuja = order.items.some(item => item.type === 'puja');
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

      const calculatedTotal = order.items.reduce(
        (total, item) => total + (Number(item.price) * (Number(item.quantity) || 1)),
        0
      );
      if (!Number.isFinite(calculatedTotal) || Math.abs(calculatedTotal - Number(order.total)) > 0.01) {
        throw new Error('The cart total could not be verified. Please reopen your cart and try again.');
      }

      const normalizedCustomer = {
        ...customer,
        name,
        phone,
        email
      };
      const { data, error } = await supabase.rpc('submit_booking', {
        p_order_code: order.orderId,
        p_items: order.items,
        p_total: calculatedTotal,
        p_customer: normalizedCustomer,
        p_booking_date: `${customer.date}T12:00:00+05:30`
      });
      if (error) throw new Error(error.message || 'The booking could not be saved. Please try again.');
      if (!data || data !== order.orderId) {
        throw new Error('Booking submission returned an unexpected result. Please contact support.');
      }
      return data;
    }
  }), [content, loadError]);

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
