import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Copy, QrCode } from 'lucide-react';

function buildUpiPaymentUrl({ upiId, payeeName = 'Maa Rajrajeshwari Puja', amount, note = 'Pooja & Kundali' }) {
  const cleanUpi = String(upiId || '').trim();
  const numericAmount = Number(amount);
  if (!cleanUpi || !Number.isFinite(numericAmount) || numericAmount <= 0) return '';
  const formattedAmount = Number.isInteger(numericAmount)
    ? String(numericAmount)
    : numericAmount.toFixed(2);
  return `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(String(payeeName || 'Maa Rajrajeshwari Puja').trim())}&am=${encodeURIComponent(formattedAmount)}&cu=INR&tn=${encodeURIComponent(String(note || '').trim().slice(0, 80))}`;
}

export default function UpiQrCode({
  upiId,
  payeeName = 'Maa Rajrajeshwari Puja',
  amount,
  note = 'Kundali Consultation',
  title = 'Scan & Pay Exact Amount via UPI'
}) {
  const [qrState, setQrState] = useState({ upiHref: '', dataUrl: '' });
  const [copiedUpi, setCopiedUpi] = useState(false);

  const cleanUpi = String(upiId || '').trim();
  const numericAmount = Number(amount) || 0;
  const upiHref = buildUpiPaymentUrl({ upiId: cleanUpi, payeeName, amount: numericAmount, note });
  const qrDataUrl = qrState.upiHref === upiHref ? qrState.dataUrl : '';

  useEffect(() => {
    let cancelled = false;
    if (!upiHref) return undefined;

    QRCode.toDataURL(upiHref, {
      width: 220,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#3b1d14',
        light: '#ffffff'
      }
    })
      .then((url) => {
        if (!cancelled) setQrState({ upiHref, dataUrl: url });
      })
      .catch(() => {
        if (!cancelled) setQrState({ upiHref, dataUrl: '' });
      });

    return () => {
      cancelled = true;
    };
  }, [upiHref]);

  if (!cleanUpi || !upiHref) return null;

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(cleanUpi);
    setCopiedUpi(true);
    setTimeout(() => setCopiedUpi(false), 2000);
  };

  return (
    <div className="space-y-2.5 rounded-xl border border-amber-300 bg-white p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#7c261c]">
          <QrCode className="h-3.5 w-3.5 text-[#A83200]" />
          <span>{title}</span>
        </span>
        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10px] font-extrabold text-emerald-900">
          Locked: ₹{numericAmount.toLocaleString('en-IN')}
        </span>
      </div>

      {qrDataUrl && (
        <div className="flex flex-col items-center gap-1.5 rounded-xl border border-amber-200 bg-[#fffaf0] p-3">
          <img
            src={qrDataUrl}
            alt={`UPI QR Code for ₹${numericAmount.toLocaleString('en-IN')} to ${payeeName}`}
            className="h-44 w-44 rounded-lg border border-amber-300/80 bg-white p-1.5 shadow-sm"
          />
          <p className="text-center text-[10px] font-semibold text-stone-700">
            PhonePe / GPay / Paytm से स्कैन करें — राशि <strong>₹{numericAmount.toLocaleString('en-IN')}</strong> स्वतः भरी रहेगी
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-2.5 py-1.5">
        <span className="font-mono text-[11px] font-bold text-rose-950">{cleanUpi}</span>
        <button
          type="button"
          onClick={handleCopyUpi}
          className="inline-flex items-center gap-1 rounded border border-amber-400 bg-white px-2 py-1 text-[10px] font-bold text-rose-950 hover:bg-amber-100"
        >
          <Copy className="h-3 w-3" /> {copiedUpi ? 'Copied' : 'Copy UPI'}
        </button>
      </div>

      <a
        href={upiHref}
        className="btn-primary w-full justify-center py-2 text-[11px]"
      >
        UPI App से ₹{numericAmount.toLocaleString('en-IN')} भुगतान करें
      </a>
    </div>
  );
}
