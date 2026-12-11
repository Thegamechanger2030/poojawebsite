import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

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
  if (req.method !== "POST") {
    return new Response("Method Not Allowed", { status: 405 });
  }

  try {
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET")?.trim() ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!webhookSecret || !supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Webhook not configured" }), { status: 500 });
    }

    const signature = req.headers.get("x-razorpay-signature")?.trim().toLowerCase() ?? "";
    const rawBody = await req.text();
    const expectedSig = await computeHmacSha256Hex(webhookSecret, rawBody);

    if (!signature || !timingSafeHexEqual(expectedSig, signature)) {
      return new Response(JSON.stringify({ error: "Invalid webhook signature" }), { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const eventType = String(event?.event ?? "");
    const paymentEntity = event?.payload?.payment?.entity;
    const rzpOrderId = String(paymentEntity?.order_id ?? "").trim();
    const rzpPaymentId = String(paymentEntity?.id ?? "").trim();

    if (!rzpOrderId) {
      return new Response(JSON.stringify({ ok: true, ignored: "No order_id" }), { status: 200 });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: booking } = await adminClient
      .from("bookings")
      .select("id, total, items, customer, status, payment_status")
      .eq("razorpay_order_id", rzpOrderId)
      .maybeSingle();

    if (!booking) {
      return new Response(JSON.stringify({ ok: true, ignored: "Booking not matched" }), { status: 200 });
    }

    if (eventType === "payment.captured" || eventType === "order.paid") {
      if (booking.payment_status !== "paid") {
        const customer = (booking.customer || {}) as Record<string, unknown>;
        const items = Array.isArray(booking.items) ? booking.items : [];
        const isKundaliOnly = items.length > 0 && items.every((i: { type?: string }) => i?.type === "kundali");
        const paidAmount = paymentEntity?.amount
          ? Number(paymentEntity.amount) / 100
          : Number(customer.payableNow ?? booking.total ?? 0);

        await adminClient
          .from("bookings")
          .update({
            payment_status: "paid",
            razorpay_payment_id: rzpPaymentId || undefined,
            paid_amount: paidAmount,
            paid_at: new Date().toISOString(),
            status: isKundaliOnly ? "completed" : booking.status === "new" ? "confirmed" : booking.status,
            customer: {
              ...customer,
              paymentMode: "razorpay",
              upiTxnRef: rzpPaymentId || customer.upiTxnRef || "",
            },
          })
          .eq("id", booking.id);

        try {
          await fetch(`${supabaseUrl}/functions/v1/send-payment-bill-email`, {
            method: "POST",
            headers: {
              Authorization: `Bearer ${serviceRoleKey}`,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ bookingId: booking.id }),
          });
        } catch {
          // Bill creation/email retry can also be triggered from Admin Dashboard
        }
      }
    } else if (eventType === "refund.processed") {
      await adminClient
        .from("bookings")
        .update({ payment_status: "refunded" })
        .eq("id", booking.id);
    }

    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Webhook error" }),
      { status: 500 },
    );
  }
});
