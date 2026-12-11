import React, { useRef, useState } from 'react';
import { AlertCircle, FileCheck, LockKeyhole, Upload, UserCheck, X } from 'lucide-react';
import confetti from 'canvas-confetti';
import { supabase } from '../lib/supabase';
import { useSiteContent } from '../context/SiteContentContext';
import { useAuth } from '../context/AuthContext';

const normalizeIndianPhone = (phone) => {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length === 12 && digits.startsWith('91')) return digits.slice(2);
  if (digits.length === 11 && digits.startsWith('0')) return digits.slice(1);
  return digits;
};

function InlineError({ field, errors }) {
  if (!errors[field]) return null;
  return (
    <p className="mt-1 flex items-start gap-1 text-[10px] font-semibold text-rose-700" role="alert">
      <AlertCircle className="mt-px h-3 w-3 shrink-0" />
      <span>{errors[field]}</span>
    </p>
  );
}

export default function PartnerModal({ isOpen, onClose, onOpenPartnerPortal }) {
  const { submitPartnerApplication } = useSiteContent();
  const { user, profile } = useAuth();
  const [role, setRole] = useState('pandit');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submissionError, setSubmissionError] = useState('');
  const [errors, setErrors] = useState({});
  const [documentFile, setDocumentFile] = useState(null);
  const submissionLock = useRef(false);

  const [form, setForm] = useState(() => ({
    name: profile?.full_name || user?.user_metadata?.full_name || '',
    phone: profile?.phone || user?.user_metadata?.phone || '',
    email: profile?.email || user?.email || '',
    city: profile?.city || 'Bareilly',
    experience: '5 - 10 Years',
    specialization: 'Ved/Vastu',
    address: profile?.address || ''
  }));

  if (!isOpen) return null;

  const validate = (values, file) => {
    const nextErrors = {};
    const phone = normalizeIndianPhone(values.phone);

    if (values.name.trim().length < 2) nextErrors.name = 'Please enter your full name.';
    if (!/^[6-9]\d{9}$/.test(phone)) {
      nextErrors.phone = 'Enter a valid 10-digit Indian mobile number starting with 6, 7, 8 or 9.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (values.city.trim().length < 2) nextErrors.city = 'Please enter your city.';
    if (values.address.trim().length < 8) {
      nextErrors.address = 'Enter your complete address (minimum 8 characters).';
    }
    if (!values.experience) nextErrors.experience = 'Please select your experience.';
    if (values.specialization.trim().length < 2) {
      nextErrors.specialization = 'Please enter your specialization or products.';
    }
    if (file) {
      if (!['application/pdf', 'image/jpeg', 'image/png'].includes(file.type)) {
        nextErrors.document = 'Upload only PDF, JPG or PNG documents.';
      } else if (file.size > 5 * 1024 * 1024) {
        nextErrors.document = 'Document size must be 5 MB or less.';
      }
    }
    return nextErrors;
  };

  const updateField = (field, value) => {
    setForm(current => ({ ...current, [field]: value }));
    setSubmissionError('');
    setErrors(current => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const handleDocument = (event) => {
    const file = event.target.files?.[0] || null;
    setDocumentFile(file);
    setSubmissionError('');
    setErrors(current => {
      const next = { ...current };
      delete next.document;
      return next;
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (submissionLock.current) return;

    const nextErrors = validate(form, documentFile);
    setErrors(nextErrors);
    setSubmissionError('');
    if (Object.keys(nextErrors).length > 0) {
      document.querySelector('[role="alert"]')?.scrollIntoView({ block: 'center', behavior: 'smooth' });
      return;
    }

    submissionLock.current = true;
    setIsSubmitting(true);
    let uploadedPath = null;
    let documentUploaded = false;

    try {
      if (documentFile) {
        if (!supabase) throw new Error('Secure document upload is unavailable.');
        const randomId = globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const safeName = documentFile.name.replace(/[^a-zA-Z0-9.-]/g, '_');
        uploadedPath = `pending/${randomId}-${safeName}`;
        const { error: uploadError } = await supabase.storage
          .from('partner-documents')
          .upload(uploadedPath, documentFile, {
            cacheControl: '3600',
            upsert: false,
            contentType: documentFile.type
          });
        if (uploadError) throw new Error(`Document upload failed: ${uploadError.message}`);
        documentUploaded = true;
      }

      await submitPartnerApplication({
        role,
        fullName: form.name,
        phone: form.phone,
        email: form.email,
        city: form.city,
        experience: form.experience,
        specialization: form.specialization,
        address: form.address,
        documentPath: uploadedPath,
        documentName: documentFile?.name || null,
        documentSize: documentFile?.size || null
      });
      setSubmitted(true);
      confetti({ particleCount: 60, spread: 60, origin: { y: 0.5 } });
    } catch (error) {
      let cleanupFailed = false;
      if (documentUploaded && uploadedPath && supabase) {
        try {
          const { error: cleanupError } = await supabase.storage
            .from('partner-documents')
            .remove([uploadedPath]);
          cleanupFailed = Boolean(cleanupError);
        } catch {
          cleanupFailed = true;
        }
      }
      const errorMessage = error.message || 'Partner registration could not be saved.';
      setSubmissionError(cleanupFailed
        ? `${errorMessage} The uploaded document could not be removed from private storage. Please contact support.`
        : errorMessage);
    } finally {
      setIsSubmitting(false);
      submissionLock.current = false;
    }
  };

  const fieldClass = (field) => (
    `w-full rounded-xl px-3 py-2.5 text-xs text-stone-900 outline-none transition ${
      errors[field]
        ? 'border border-rose-500 bg-white ring-2 ring-rose-100'
        : 'border border-amber-300 bg-white focus:border-amber-600 focus:ring-2 focus:ring-amber-100'
    }`
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-4 backdrop-blur-sm">
      <div className="my-4 max-h-[94vh] w-full max-w-lg overflow-y-auto rounded-3xl border-2 border-amber-400 bg-amber-50 text-stone-900 shadow-2xl animate-fade-in">
        <div className="sticky top-0 z-10 flex items-center justify-between bg-rose-950 p-5 text-white">
          <div className="flex items-center gap-2">
            <UserCheck className="h-5 w-5 text-amber-400" />
            <h3 className="font-serif text-lg font-bold text-amber-300">Partner With Us</h3>
          </div>
          <button type="button" onClick={onClose} disabled={isSubmitting} className="p-1 text-amber-200 hover:text-white disabled:opacity-50" aria-label="Close partner registration">
            <X className="h-5 w-5" />
          </button>
        </div>

        {submitted ? (
          <div className="space-y-4 p-6 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700">✓</div>
            <h4 className="font-serif text-xl font-bold text-stone-900">पंजीकरण आवेदन सुरक्षित रूप से प्राप्त हुआ</h4>
            <p className="text-xs leading-relaxed text-stone-600">
              Your application is now <strong>pending review</strong>. It has not been marked verified. Our team will contact you after credentials are reviewed.
            </p>
            <button
              onClick={() => { setSubmitted(false); setDocumentFile(null); onClose(); }}
              className="btn-primary w-full justify-center py-2.5 text-xs"
            >
              Close Window
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-4 p-5 text-xs sm:p-6">
            {submissionError && (
              <p role="alert" className="rounded-xl border border-rose-300 bg-rose-50 p-3 font-medium text-rose-900">{submissionError}</p>
            )}

            <div>
              <label className="mb-1.5 block font-semibold text-stone-800">Select Role <span className="text-rose-700">*</span></label>
              <div className="grid grid-cols-3 gap-2 text-center font-medium">
                {[['pandit', 'Pandit (कर्मकांडी)'], ['astrologer', 'Astrologer (ज्योतिषी)'], ['supplier', 'Vendor / Supplier']].map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => setRole(value)}
                    className={`rounded-xl border p-2.5 text-[11px] transition ${role === value ? 'border-rose-900 bg-rose-950 font-bold text-amber-300' : 'border-amber-300 bg-white text-stone-700'}`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-stone-800">Full Name <span className="text-rose-700">*</span></label>
              <input type="text" required autoComplete="name" placeholder="Enter your full name" value={form.name} onChange={e => updateField('name', e.target.value)} className={fieldClass('name')} />
              <InlineError field="name" errors={errors} />
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-stone-800">Mobile / WhatsApp <span className="text-rose-700">*</span></label>
                <input type="tel" required inputMode="numeric" maxLength={14} autoComplete="tel" placeholder="+91 98765 43210" value={form.phone} onChange={e => updateField('phone', e.target.value)} className={fieldClass('phone')} />
                <InlineError field="phone" errors={errors} />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-stone-800">Email Address <span className="text-rose-700">*</span></label>
                <input type="email" required autoComplete="email" placeholder="you@example.com" value={form.email} onChange={e => updateField('email', e.target.value)} className={fieldClass('email')} />
                <InlineError field="email" errors={errors} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-semibold text-stone-800">City <span className="text-rose-700">*</span></label>
                <input type="text" required autoComplete="address-level2" placeholder="Bareilly" value={form.city} onChange={e => updateField('city', e.target.value)} className={fieldClass('city')} />
                <InlineError field="city" errors={errors} />
              </div>
              <div>
                <label className="mb-1 block font-semibold text-stone-800">Experience <span className="text-rose-700">*</span></label>
                <select value={form.experience} onChange={e => updateField('experience', e.target.value)} className={fieldClass('experience')}>
                  <option>1 - 3 Years</option>
                  <option>3 - 5 Years</option>
                  <option>5 - 10 Years</option>
                  <option>10+ Years (Experienced)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block font-semibold text-stone-800">Specialization <span className="text-rose-700">*</span></label>
              <input type="text" required placeholder={role === 'supplier' ? 'Example: Samagri, gemstones, puja kits' : 'Example: Vedic rituals, Vastu, Kundali'} value={form.specialization} onChange={e => updateField('specialization', e.target.value)} className={fieldClass('specialization')} />
              <InlineError field="specialization" errors={errors} />
            </div>

            <div>
              <label className="mb-1 block font-semibold text-stone-800">Complete Address <span className="text-rose-700">*</span></label>
              <textarea required rows="2" autoComplete="street-address" placeholder="House, street, locality, city and PIN code" value={form.address} onChange={e => updateField('address', e.target.value)} className={fieldClass('address')} />
              <InlineError field="address" errors={errors} />
            </div>

            <div className="rounded-2xl border border-dashed border-amber-400 bg-white/70 p-3">
              <div className="flex items-center gap-2">
                <Upload className="h-4 w-4 text-amber-700" />
                <label htmlFor="partner-document" className="font-semibold text-stone-800">Supporting Document (optional)</label>
              </div>
              <p className="mt-1 text-[10px] text-stone-500">PDF, JPG or PNG · Maximum 5 MB · Stored privately</p>
              <input id="partner-document" type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" onChange={handleDocument} className="mt-2 block w-full text-[11px] file:mr-3 file:rounded-lg file:border-0 file:bg-amber-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-rose-950" />
              {documentFile && (
                <p className="mt-2 flex items-center gap-1 text-[10px] font-semibold text-emerald-700"><FileCheck className="h-3.5 w-3.5" /> {documentFile.name}</p>
              )}
              <InlineError field="document" errors={errors} />
            </div>

            <button type="submit" disabled={isSubmitting} className="btn-gold mt-2 w-full justify-center py-3 text-xs shadow-lg disabled:cursor-not-allowed disabled:opacity-60">
              {isSubmitting ? (
                <>
                  <LockKeyhole className="h-3.5 w-3.5 animate-pulse" />
                  <span>Submitting securely…</span>
                </>
              ) : (
                <span>Submit Partner Registration</span>
              )}
            </button>
            {onOpenPartnerPortal && (
              <div className="pt-1 text-center">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenPartnerPortal();
                  }}
                  className="text-[11px] font-semibold text-rose-900 underline underline-offset-2 hover:text-amber-800"
                >
                  Already registered or approved? Open Partner Portal
                </button>
              </div>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
