import { supabase } from '../lib/supabase';

let razorpayScriptPromise = null;

export function loadRazorpayCheckoutScript() {
  if (typeof window === 'undefined') {
    return Promise.reject(new Error('Razorpay Checkout is only available in the browser.'));
  }
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve, reject) => {
    const existing = document.querySelector('script[data-razorpay-checkout="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve(window.Razorpay));
      existing.addEventListener('error', () => reject(new Error('Could not load Razorpay Checkout.')));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.razorpayCheckout = 'true';
    script.onload = () => {
      if (window.Razorpay) {
        resolve(window.Razorpay);
      } else {
        razorpayScriptPromise = null;
        reject(new Error('Razorpay SDK failed to initialize.'));
      }
    };
    script.onerror = () => {
      razorpayScriptPromise = null;
      reject(new Error('Could not load Razorpay Checkout. Please check your internet connection.'));
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export async function runRazorpayCheckout({ orderCode, description }) {
  if (!supabase) {
    throw new Error('Payment service is not connected.');
  }
  if (!orderCode) {
    throw new Error('Order code is missing for payment.');
  }

  const { data, error } = await supabase.functions.invoke('create-razorpay-order', {
    body: { orderCode }
  });
  if (error) {
    throw new Error(error.message || 'Could not start online payment.');
  }
  if (data?.error) {
    throw new Error(data.error);
  }
  if (data?.alreadyPaid) {
    return { status: 'already_paid', orderCode };
  }
  if (!data?.configured) {
    return { status: 'not_configured', reason: data?.reason || 'RAZORPAY_KEYS_NOT_CONFIGURED' };
  }

  const RazorpayConstructor = await loadRazorpayCheckoutScript();

  return new Promise((resolve, reject) => {
    let settled = false;

    const rzp = new RazorpayConstructor({
      key: data.keyId,
      amount: data.amount,
      currency: data.currency || 'INR',
      name: 'Maa Rajrajeshwari Puja',
      description: description || `Booking ${orderCode}`,
      order_id: data.orderId,
      prefill: data.prefill || {},
      notes: {
        order_code: orderCode
      },
      theme: {
        color: '#8E1238'
      },
      modal: {
        ondismiss() {
          if (!settled) {
            settled = true;
            resolve({ status: 'dismissed', orderCode });
          }
        }
      },
      async handler(response) {
        try {
          const { data: verifyData, error: verifyError } = await supabase.functions.invoke('verify-razorpay-payment', {
            body: {
              orderCode,
              razorpay_order_id: response.razorpay_order_id,
              razorpay_payment_id: response.razorpay_payment_id,
              razorpay_signature: response.razorpay_signature
            }
          });
          if (verifyError) throw verifyError;
          if (!verifyData?.verified) {
            throw new Error(verifyData?.error || 'Payment verification failed.');
          }
          if (!settled) {
            settled = true;
            resolve({
              status: 'paid',
              orderCode,
              paymentId: verifyData.paymentId,
              paidAmount: verifyData.paidAmount,
              bookingStatus: verifyData.status
            });
          }
        } catch (err) {
          if (!settled) {
            settled = true;
            reject(err instanceof Error ? err : new Error('Payment verification failed.'));
          }
        }
      }
    });

    rzp.on('payment.failed', (failure) => {
      if (!settled) {
        settled = true;
        reject(new Error(failure?.error?.description || 'Payment failed or was declined.'));
      }
    });

    rzp.open();
  });
}
