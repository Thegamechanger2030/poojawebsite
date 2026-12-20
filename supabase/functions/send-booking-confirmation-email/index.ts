import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function escapeHtml(value: string) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatInr(value: number | string) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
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

    const body = await req.json().catch(() => ({}));
    const orderCode = String(body?.orderCode ?? "").trim();
    if (!orderCode || orderCode.length < 6 || orderCode.length > 40) {
      return new Response(JSON.stringify({ error: "Valid orderCode is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: booking, error: fetchError } = await adminClient
      .from("bookings")
      .select("id, order_code, total, items, customer, status, payment_status, created_at")
      .eq("order_code", orderCode)
      .single();

    if (fetchError || !booking) {
      return new Response(JSON.stringify({ error: "Booking not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (booking.status === "cancelled") {
      return new Response(
        JSON.stringify({ sent: false, reason: "BOOKING_CANCELLED" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const createdMs = Date.parse(String(booking.created_at ?? ""));
    if (Number.isFinite(createdMs) && Date.now() - createdMs > 15 * 60 * 1000) {
      return new Response(
        JSON.stringify({ sent: false, reason: "BOOKING_WINDOW_EXPIRED" }),
        { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const customer = (booking.customer || {}) as Record<string, unknown>;
    if (customer.bookingEmailSentAt) {
      return new Response(
        JSON.stringify({ sent: true, alreadySent: true, orderCode: booking.order_code }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const toEmail = String(customer.email ?? "").trim();
    if (!toEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(toEmail)) {
      return new Response(
        JSON.stringify({ sent: false, reason: "CUSTOMER_EMAIL_MISSING" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const resendKey = Deno.env.get("RESEND_API_KEY")?.trim() ?? "";
    const fromEmail = Deno.env.get("REVIEW_FROM_EMAIL")?.trim() || "Maa Rajrajeshwari Puja <noreply@maarajrajeshwaripooja.in>";
    const adminNotifyEmail = Deno.env.get("ADMIN_BOOKING_EMAIL")?.trim() || "booking@maarajrajeshwaripooja.in";

    if (!resendKey) {
      return new Response(
        JSON.stringify({ sent: false, reason: "RESEND_API_KEY_NOT_CONFIGURED", orderCode: booking.order_code }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const items = Array.isArray(booking.items) ? booking.items : [];
    const customerName = String(customer.name ?? "Devotee").trim();
    const customerPhone = String(customer.phone ?? "").trim();
    const isKundali = items.some((item: { type?: string }) => item?.type === "kundali");
    const itemLines = items.map((item: { name?: string; packageName?: string; quantity?: number; price?: number }) => {
      const qty = Math.max(1, Number(item?.quantity) || 1);
      const lineTotal = Number(item?.price || 0) * qty;
      return `• ${item?.name || "Service"}${item?.packageName ? ` (${item.packageName})` : ""} × ${qty} — ${formatInr(lineTotal)}`;
    });

    const scheduleLine = isKundali
      ? `जन्म विवरण: ${String(customer.dob || "")} · ${String(customer.tob || "")} · ${String(customer.pob || "")}`
      : `तिथि व मुहूर्त: ${String(customer.date || "")} · ${String(customer.timeSlot || "")}`;

    const addressLine = String(customer.address ?? "").trim()
      ? `पता / डिलीवरी: ${String(customer.address)}`
      : "";

    const subject = `🙏 Booking Received — ID ${booking.order_code} | Maa Rajrajeshwari Puja`;
    const textBody = [
      `॥ श्री गणेशाय नमः ॥`,
      `प्रणाम ${customerName} जी,`,
      `आपका बुकिंग अनुरोध सुरक्षित हो गया है।`,
      ``,
      `Booking ID: ${booking.order_code}`,
      `मोबाइल: ${customerPhone}`,
      `कुल राशि: ${formatInr(booking.total)}`,
      scheduleLine,
      ...(addressLine ? [addressLine] : []),
      ``,
      `चयनित सेवा:`,
      ...itemLines,
      ``,
      `भुगतान पूरा होने के बाद आपकी आधिकारिक रसीद इसी ईमेल पर भेजी जाएगी।`,
      `Live Status व Reminder देखें: https://maarajrajeshwaripooja.in/my-bookings`,
      `संपर्क: +91 9410202087 · booking@maarajrajeshwaripooja.in`,
    ].join("\n");

    const htmlBody = `
      <div style="font-family: Georgia, serif; background:#FFF8EE; padding:24px; color:#382820;">
        <div style="max-width:560px; margin:0 auto; background:#FFFFFF; border:2px solid #D6A13C; border-radius:16px; padding:24px;">
          <h2 style="color:#8E1238; margin:0 0 8px;">॥ श्री गणेशाय नमः ॥</h2>
          <p style="margin:0 0 12px;">प्रणाम <strong>${escapeHtml(customerName)}</strong> जी, आपका बुकिंग अनुरोध सफलतापूर्वक दर्ज हो गया है।</p>
          <div style="background:#FFF8EC; border:1px solid #E4D4B8; border-radius:12px; padding:14px; margin:14px 0;">
            <p style="margin:0 0 6px; font-size:15px;"><strong>Booking ID:</strong> <span style="font-family:monospace; color:#8E1238;">${escapeHtml(booking.order_code)}</span></p>
            <p style="margin:0 0 4px; font-size:13px;"><strong>राशि:</strong> ${escapeHtml(formatInr(booking.total))}</p>
            <p style="margin:0 0 4px; font-size:13px;">${escapeHtml(scheduleLine)}</p>
            ${addressLine ? `<p style="margin:4px 0 0; font-size:12px;">${escapeHtml(addressLine)}</p>` : ""}
          </div>
          <ul style="padding-left:18px; margin:12px 0; font-size:13px;">
            ${items.map((item: { name?: string; packageName?: string; quantity?: number; price?: number }) => {
              const qty = Math.max(1, Number(item?.quantity) || 1);
              return `<li>${escapeHtml(String(item?.name || "Service"))}${item?.packageName ? ` (${escapeHtml(String(item.packageName))})` : ""} × ${qty} — ${escapeHtml(formatInr(Number(item?.price || 0) * qty))}</li>`;
            }).join("")}
          </ul>
          <p style="font-size:13px;">भुगतान सत्यापन के बाद आपकी पक्की रसीद और लाइव रिमाइंडर ईमेल व वेबसाइट पर प्राप्त होंगे।</p>
          <p style="margin:18px 0; text-align:center;">
            <a href="https://maarajrajeshwaripooja.in/my-bookings" style="background:#A83200; color:#FFFFFF; text-decoration:none; padding:10px 20px; border-radius:999px; font-weight:bold; display:inline-block;">
              Booking Status &amp; Countdown देखें
            </a>
          </p>
          <hr style="border:none; border-top:1px solid #E4D4B8; margin:18px 0;"/>
          <p style="font-size:12px; color:#7A1E2D; margin:0;">आचार्य अंकित मिश्रा · बरेली (+91 9410202087 · booking@maarajrajeshwaripooja.in)</p>
        </div>
      </div>
    `;

    const mailRes = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: fromEmail,
        reply_to: "booking@maarajrajeshwaripooja.in",
        to: [toEmail],
        ...(adminNotifyEmail && adminNotifyEmail.toLowerCase() !== toEmail.toLowerCase() ? { bcc: [adminNotifyEmail] } : {}),
        subject,
        html: htmlBody,
        text: textBody,
      }),
    });

    const mailJson = await mailRes.json().catch(() => ({}));
    if (!mailRes.ok) {
      return new Response(
        JSON.stringify({ sent: false, error: mailJson?.message || "Email dispatch failed" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    await adminClient
      .from("bookings")
      .update({
        customer: {
          ...customer,
          bookingEmailSentAt: new Date().toISOString(),
        },
      })
      .eq("id", booking.id);

    return new Response(
      JSON.stringify({ sent: true, orderCode: booking.order_code, emailId: mailJson?.id ?? null }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : "Unexpected error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } },
    );
  }
});
