import React, { useState } from 'react';
import { Clock, Download, FileText, LoaderCircle } from 'lucide-react';
import { downloadKundaliReport } from '../utils/kundaliReportDownload';

export default function KundaliReportBox({ booking, compact = false }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState('');

  if (!booking || booking.payment_status !== 'paid') return null;

  const customer = booking.customer || {};
  const hasReport = Boolean(customer.hasKundaliReport || customer.kundaliReportPath);
  const reportName = customer.kundaliReportName || 'Kundali-Report.pdf';
  const uploadedAtText = customer.kundaliReportUploadedAt
    ? new Date(customer.kundaliReportUploadedAt).toLocaleString('en-IN', {
        dateStyle: 'medium',
        timeStyle: 'short'
      })
    : '';

  const handleDownload = async () => {
    setDownloadError('');
    setDownloading(true);
    try {
      await downloadKundaliReport({
        orderCode: booking.order_code,
        phone: customer.phone || ''
      });
    } catch (err) {
      setDownloadError(err.message || 'रिपोर्ट डाउनलोड नहीं हो सकी। कृपया पुनः प्रयास करें।');
    } finally {
      setDownloading(false);
    }
  };

  if (hasReport) {
    return (
      <div className={`rounded-xl border border-emerald-500/60 bg-emerald-50 ${compact ? 'p-3' : 'p-3.5'} text-xs text-emerald-950 space-y-2`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <FileText className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
            <div className="min-w-0">
              <p className="font-bold text-emerald-950">आपकी कुंडली रिपोर्ट तैयार है! (Ready for Download)</p>
              <p className="truncate text-[11px] text-emerald-800">
                {reportName}{uploadedAtText ? ` · Uploaded ${uploadedAtText}` : ''}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#166534] px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-[#15803D] disabled:opacity-60"
          >
            {downloading ? <LoaderCircle className="h-3.5 w-3.5 animate-spin" /> : <Download className="h-3.5 w-3.5" />}
            {downloading ? 'Downloading…' : 'Download Kundali Report'}
          </button>
        </div>
        {downloadError && (
          <p role="alert" className="text-[11px] font-semibold text-rose-700">
            {downloadError}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="flex items-start gap-2 rounded-xl border border-amber-300/80 bg-amber-50 p-3 text-[11px] font-medium text-amber-950">
      <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-700" />
      <span>
        आचार्य अंकित मिश्रा जी आपकी कुंडली PDF रिपोर्ट तैयार कर रहे हैं — अपलोड होते ही यहीं{' '}
        <strong>Download</strong> बटन अपने आप दिख जाएगा (WhatsApp पर भी भेजी जाएगी)।
      </span>
    </div>
  );
}
