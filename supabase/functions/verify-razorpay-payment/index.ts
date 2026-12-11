import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function timingSafeHexEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function computeHmacSha256Hex(secret: string, message: string) {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", key, encoder.encode(message));
  return Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim() ?? "";

    if (!supabaseUrl || !serviceRoleKey || !keySecret) {
      return new Response(JSON.stringify({ error: "Payment verification unavailable" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const orderCode = String(body?.orderCode ?? "").trim();
    const rzpOrderId = String(body?.razorpay_order_id ?? "").trim();
    const rzpPaymentId = String(body?.razorpay_payment_id ?? "").trim();
    const rzpSignature = String(body?.razorpay_signature ?? "").trim().toLowerCase();

    if (!orderCode || !rzpOrderId || !rzpPaymentId || !rzpSignature) {
      return new Response(JSON.stringify({ error: "Missing Razorpay verification fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: booking, error: fetchError } = await adminClient
      .from("bookings")
      .select("id, order_code, total, items, customer, status, payment_status, razorpay_order_id")
      .eq("order_code", orderCode)
      .single();

    if (fetchError || !booking) {
      return new Response(JSON.stringify({ error: "Booking not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (booking.razorpay_order_id !== rzpOrderId) {
      return new Response(JSON.stringify({ error: "Order ID mismatch" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const expectedSig = await computeHmacSha256Hex(keySecret, `${rzpOrderId}|${rzpPaymentId}`);
    if (!timingSafeHexEqual(expectedSig, rzpSignature)) {
      return new Response(JSON.stringify({ error: "Invalid payment signature" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const customer = (booking.customer || {}) as Record<string, unknown>;
    const items = Array.isArray(booking.items) ? booking.items : [];
    const isKundaliOnly = items.length > 0 && items.every((i: { type?: string }) => i?.type === "kundali");
    const paidAmount = Number(customer.payableNow ?? booking.total ?? 0);
    const nextStatus = isKundaliOnly
      ? "completed"
      : booking.status === "new"
        ? "confirmed"
        : booking.status;

    const { error: updateError } = await adminClient
      .from("bookings")
      .update({
        payment_status: "paid",
        razorpay_payment_id: rzpPaymentId,
        paid_amount: paidAmount,
        paid_at: new Date().toISOString(),
        status: nextStatus,
        customer: {
          ...customer,
          paymentMode: "razorpay",
          upiTxnRef: rzpPaymentId,
        },
      })
      .eq("id", booking.id);

    if (updateError) {
      return new Response(JSON.stringify({ error: updateError.message }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let billNumber: string | null = null;
    try {
      const billRes = await fetch(`${supabaseUrl}/functions/v1/send-payment-bill-email`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${serviceRoleKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ bookingId: booking.id }),
      });
      const billData = await billRes.json().catch(() => ({}));
      billNumber = billData?.billNumber ?? null;
    } catch {
      // Payment stays verified even if email dispatch is pending
    }

    return new Response(
      JSON.stringify({
        verified: true,
        orderCode: booking.order_code,
        paymentId: rzpPaymentId,
        paidAmount,
        status: nextStatus,
        billNumber,
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Verification error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
