import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function computeAuthoritativePayableNow(booking: {
  total?: number;
  items?: Array<{ type?: string; price?: number; quantity?: number }>;
  customer?: { payableNow?: number };
}) {
  const stored = Number(booking?.customer?.payableNow);
  if (Number.isFinite(stored) && stored > 0) return stored;

  const items = Array.isArray(booking?.items) ? booking.items : [];
  let poojaSubtotal = 0;
  let otherSubtotal = 0;
  for (const item of items) {
    const qty = Math.max(1, Number(item?.quantity) || 1);
    const lineTotal = Math.max(0, Number(item?.price) || 0) * qty;
    if (item?.type === "puja") poojaSubtotal += lineTotal;
    else otherSubtotal += lineTotal;
  }
  const advance = poojaSubtotal > 0 ? Math.min(poojaSubtotal, 1100) : 0;
  const computed = advance + otherSubtotal;
  return computed > 0 ? computed : Math.max(0, Number(booking?.total) || 0);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Supabase environment unavailable" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const orderCode = String(body?.orderCode ?? "").trim();
    if (!orderCode || orderCode.length < 6) {
      return new Response(JSON.stringify({ error: "Valid orderCode is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const keyId = Deno.env.get("RAZORPAY_KEY_ID")?.trim() ?? "";
    const keySecret = Deno.env.get("RAZORPAY_KEY_SECRET")?.trim() ?? "";
    if (!keyId || !keySecret) {
      return new Response(
        JSON.stringify({
          configured: false,
          reason: "RAZORPAY_KEYS_NOT_CONFIGURED",
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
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

    if (booking.payment_status === "paid") {
      return new Response(JSON.stringify({ alreadyPaid: true, orderCode: booking.order_code }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (booking.status === "cancelled") {
      return new Response(JSON.stringify({ error: "Cancelled bookings cannot be paid." }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const items = Array.isArray(booking?.items) ? booking.items : [];
    const isPoojaOnlyOrder = items.length > 0 && items.every((item: { type?: string }) => item?.type === "puja");
    if (!isPoojaOnlyOrder) {
      return new Response(
        JSON.stringify({
          error: "Online Razorpay payments are enabled only for Pooja bookings. Please use Direct UPI / WhatsApp for Kundali consultations.",
        }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const payableNow = computeAuthoritativePayableNow(booking);
    const amountPaise = Math.round(payableNow * 100);
    if (amountPaise < 100) {
      return new Response(JSON.stringify({ error: "Invalid payable amount" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const basicAuth = btoa(`${keyId}:${keySecret}`);
    const customer = (booking.customer || {}) as Record<string, unknown>;

    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: `Basic ${basicAuth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: amountPaise,
        currency: "INR",
        receipt: booking.order_code,
        notes: {
          booking_id: booking.id,
          order_code: booking.order_code,
          payment_schedule: String(customer.paymentSchedule ?? "standard"),
        },
      }),
    });

    const rzpData = await rzpRes.json().catch(() => ({}));
    if (!rzpRes.ok || !rzpData?.id) {
      return new Response(
        JSON.stringify({
          error: rzpData?.error?.description || "Could not initialize Razorpay order",
        }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    await adminClient
      .from("bookings")
      .update({ razorpay_order_id: rzpData.id })
      .eq("id", booking.id);

    const rawPhone = String(customer.phone ?? "").replace(/\D/g, "");
    const contactPhone = rawPhone.length === 10 ? `+91${rawPhone}` : rawPhone;

    return new Response(
      JSON.stringify({
        configured: true,
        keyId,
        orderId: rzpData.id,
        amount: rzpData.amount,
        currency: rzpData.currency || "INR",
        bookingCode: booking.order_code,
        payableNow,
        prefill: {
          name: String(customer.name ?? ""),
          email: String(customer.email ?? ""),
          contact: contactPhone,
        },
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unexpected error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
