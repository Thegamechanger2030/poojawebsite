import { supabase } from '../lib/supabase';

/**
 * Requests a short-lived signed URL for a booking's uploaded Kundali report and opens download.
 */
export async function downloadKundaliReport({ orderCode, phone = '' }) {
  if (!supabase) throw new Error('Database connection unavailable.');
  if (!orderCode) throw new Error('Booking ID is required.');

  const { data, error } = await supabase.functions.invoke('get-kundali-report-url', {
    body: { orderCode, phone }
  });
  if (error) {
    let serverMessage = '';
    try {
      const parsed = await error.context?.json?.();
      serverMessage = parsed?.error || '';
    } catch {
      // Ignore parse failure
    }
    throw new Error(serverMessage || error.message || 'Could not fetch Kundali download link.');
  }
  if (data?.error || !data?.downloadUrl) {
    throw new Error(data?.error || 'Kundali report link is not available yet.');
  }

  const link = document.createElement('a');
  link.href = data.downloadUrl;
  link.rel = 'noopener noreferrer';
  link.download = data.fileName || `Kundali-${orderCode}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return data;
}
