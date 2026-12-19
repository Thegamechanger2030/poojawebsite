import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function escapeHtml(value: string) {
  return value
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
    const authHeader = req.headers.get("Authorization") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Supabase environment unavailable" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const token = authHeader.replace(/^Bearer\s+/i, "").trim();
    const isInternalServiceCall = Boolean(token && token === serviceRoleKey);

    if (!isInternalServiceCall) {
      if (!authHeader) {
        return new Response(JSON.stringify({ error: "Missing authorization header" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const callerClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData, error: userError } = await callerClient.auth.getUser();
      if (userError || !userData?.user) {
        return new Response(JSON.stringify({ error: "Invalid user session" }), {
          status: 401,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
      const { data: isAdmin, error: adminErr } = await callerClient.rpc("is_site_admin");
      if (adminErr || !isAdmin) {
        return new Response(JSON.stringify({ error: "Admin access required" }), {
          status: 403,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }
    }

    const body = await req.json();
    const bookingId = String(body?.bookingId ?? "").trim();
    const forceResend = Boolean(body?.forceResend);
    if (!bookingId) {
      return new Response(JSON.stringify({ error: "bookingId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: bill, error: billError } = await adminClient.rpc("ensure_payment_bill", {
      p_booking_id: bookingId,
    });
    if (billError || !bill) {
      return new Response(JSON.stringify({ error: billError?.message || "Could not create bill" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (bill.emailed_at && !forceResend) {
      return new Response(
        JSON.stringify({
          sent: true,
          alreadySent: true,
          billNumber: bill.bill_number,
          to: bill.customer_email,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const toEmail = String(bill.customer_email ?? "").trim();
    const items = Array.isArray(bill.items) ? bill.items : [];
    const istDate = new Intl.DateTimeFormat("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
      timeZone: "Asia/Kolkata",
    }).format(new Date(bill.updated_at || bill.created_at || Date.now()));

    const isKundaliOrder = items.some((item: { type?: string }) => item?.type === "kundali");
    const isPanditWhatsappKundali = items.some((item: { id?: string }) => String(item?.id || "").startsWith("pandit-whatsapp-"));
    const subject = `✅ Your Payment is Confirmed — Receipt ${bill.bill_number} (${bill.order_code})`;
    const itemLines = items.map((item: { name?: string; packageName?: string; quantity?: number; price?: number }) => {
      const qty = Math.max(1, Number(item?.quantity) || 1);
      const lineTotal = Number(item?.price || 0) * qty;
      return `• ${item?.name || "Service"}${item?.packageName ? ` (${item.packageName})` : ""} × ${qty} — ${formatInr(lineTotal)}`;
    });

    const kundaliDeliveryNote = isPanditWhatsappKundali
      ? "⏳ आचार्य अंकित मिश्रा जी आपकी संपूर्ण हस्तलिखित/वैदिक कुंडली (गैर-AI, गहन विश्लेषण) तैयार कर रहे हैं — यह कम से कम 7 दिनों के भीतर आपके WhatsApp नंबर पर भेजी जाएगी।"
      : isKundaliOrder
        ? "✨ आपकी प्राथमिक वैदिक कुंडली वेबसाइट पर अनलॉक हो चुकी है, तथा आचार्य अंकित मिश्रा जी द्वारा तैयार हस्त-समीक्षित संपूर्ण कुंडली अगले 6 घंटे के भीतर आपके WhatsApp नंबर पर भेजी जाएगी।"
        : "";

    const textBody = [
      `॥ श्री गणेशाय नमः ॥`,
      `✅ Your Payment is Confirmed — Official Receipt / Bill`,
      `माँ राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र (आचार्य अंकित मिश्रा, बरेली)`,
      ``,
      `Bill No.: ${bill.bill_number}`,
      `Order Code: ${bill.order_code}`,
      `Date (IST): ${istDate}`,
      `Customer: ${bill.customer_name} (${bill.customer_phone})`,
      ``,
      `Items:`,
      ...itemLines,
      ``,
      `Total Amount: ${formatInr(bill.total_amount)}`,
      `Amount Paid: ${formatInr(bill.paid_amount)}`,
      ...(Number(bill.balance_amount) > 0 ? [`Balance Due on Pooja Day: ${formatInr(bill.balance_amount)}`] : []),
      `Payment Mode: ${String(bill.payment_mode || "online").toUpperCase()}`,
      ...(bill.payment_ref ? [`Transaction / Ref ID: ${bill.payment_ref}`] : []),
      ...(kundaliDeliveryNote ? [``, kundaliDeliveryNote] : []),
      ``,
      `Track Booking / Reminder: https://maarajrajeshwaripooja.in/my-bookings`,
      `संपर्क: +91 9410202087 · booking@maarajrajeshwaripooja.in · support@maarajrajeshwaripooja.in`,
    ].join("\n");

    const resendKey = Deno.env.get("RESEND_API_KEY")?.trim() ?? "";
    const fromEmail = Deno.env.get("REVIEW_FROM_EMAIL")?.trim() || "Maa Rajrajeshwari Puja <onboarding@resend.dev>";

    if (!resendKey) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: "RESEND_API_KEY_NOT_CONFIGURED",
          billNumber: bill.bill_number,
          to: toEmail,
          subject,
          textBody,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!toEmail) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: "CUSTOMER_EMAIL_MISSING",
          billNumber: bill.bill_number,
          subject,
          textBody,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const htmlRows = items.map((item: { name?: string; packageName?: string; quantity?: number; price?: number }) => {
      const qty = Math.max(1, Number(item?.quantity) || 1);
      const lineTotal = Number(item?.price || 0) * qty;
      return `
        <tr>
          <td style="padding:8px 0; border-bottom:1px solid #EFE4D3;">
            <strong>${escapeHtml(String(item?.name || "Service"))}</strong>
            ${item?.packageName ? `<br/><span style="font-size:12px; color:#7A1E2D;">${escapeHtml(String(item.packageName))}</span>` : ""}
          </td>
          <td style="padding:8px 0; border-bottom:1px solid #EFE4D3; text-align:center;">${qty}</td>
          <td style="padding:8px 0; border-bottom:1px solid #EFE4D3; text-align:right; font-weight:bold;">${formatInr(lineTotal)}</td>
        </tr>
      `;
    }).join("");

    const htmlBody = `
      <div style="font-family: Georgia, serif; background:#FFF8EE; padding:24px; color:#382820;">
        <div style="max-width:600px; margin:0 auto; background:#FFFFFF; border:2px solid #D6A13C; border-radius:16px; padding:24px;">
          <div style="border-bottom:1px solid #E4D4B8; padding-bottom:14px; margin-bottom:16px;">
            <p style="margin:0; font-size:12px; font-weight:bold; color:#A83200; letter-spacing:1px;">॥ श्री गणेशाय नमः ॥</p>
            <div style="margin-top:8px; display:inline-block; background:#DCFCE7; color:#166534; padding:4px 10px; border-radius:999px; font-size:12px; font-weight:bold;">✅ Your Payment is Confirmed</div>
            <h2 style="margin:8px 0 4px; color:#8E1238;">Official Payment Receipt / Bill</h2>
            <p style="margin:0; font-size:13px; color:#6D5960;">माँ राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र · आचार्य अंकित मिश्रा, बरेली</p>
          </div>
          <table style="width:100%; font-size:13px; margin-bottom:16px; border-collapse:collapse;">
            <tr><td><strong>Bill No.:</strong> ${escapeHtml(String(bill.bill_number))}</td><td style="text-align:right;"><strong>Date:</strong> ${escapeHtml(istDate)}</td></tr>
            <tr><td><strong>Order Code:</strong> ${escapeHtml(String(bill.order_code))}</td><td style="text-align:right;"><strong>Mode:</strong> ${escapeHtml(String(bill.payment_mode || "online").toUpperCase())}</td></tr>
            <tr><td colspan="2" style="padding-top:6px;"><strong>Devotee:</strong> ${escapeHtml(String(bill.customer_name))} · ${escapeHtml(String(bill.customer_phone))}</td></tr>
            ${bill.payment_ref ? `<tr><td colspan="2" style="padding-top:4px;"><strong>Payment Ref ID:</strong> <span style="font-family:monospace;">${escapeHtml(String(bill.payment_ref))}</span></td></tr>` : ""}
          </table>
          <table style="width:100%; font-size:13px; border-collapse:collapse; margin-bottom:16px;">
            <thead>
              <tr style="border-bottom:2px solid #D6A13C; color:#7A1E2D;">
                <th style="text-align:left; padding:6px 0;">Service / Item</th>
                <th style="text-align:center; padding:6px 0;">Qty</th>
                <th style="text-align:right; padding:6px 0;">Amount</th>
              </tr>
            </thead>
            <tbody>${htmlRows}</tbody>
          </table>
          <div style="background:#FFF8EE; border:1px solid #E4D4B8; border-radius:12px; padding:12px 16px; font-size:13px;">
            <div style="display:flex; justify-content:space-between; margin-bottom:6px;"><span>Total Order Value:</span><strong>${formatInr(bill.total_amount)}</strong></div>
            <div style="display:flex; justify-content:space-between; color:#166534; font-size:15px;"><span><strong>Amount Paid:</strong></span><strong>${formatInr(bill.paid_amount)}</strong></div>
            ${Number(bill.balance_amount) > 0 ? `<div style="display:flex; justify-content:space-between; color:#A83200; margin-top:6px;"><span>Balance Due on Pooja Day:</span><strong>${formatInr(bill.balance_amount)}</strong></div>` : ""}
          </div>
          ${kundaliDeliveryNote ? `<div style="margin-top:14px; background:#FEF3C7; border:1px solid #F59E0B; border-radius:10px; padding:12px; font-size:12px; color:#78350F;"><strong>WhatsApp Kundali Update:</strong> ${escapeHtml(kundaliDeliveryNote)}</div>` : ""}
          <p style="margin-top:14px; font-size:12px;">Track your booking &amp; reminder anytime: <a href="https://maarajrajeshwaripooja.in/my-bookings" style="color:#8E1238; font-weight:bold;">My Bookings &amp; Tracker</a></p>
          <p style="margin-top:12px; font-size:12px; color:#6D5960;">किसी भी सहायता के लिए संपर्क करें: +91 9410202087 · booking@maarajrajeshwaripooja.in · support@maarajrajeshwaripooja.in</p>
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
        subject,
        html: htmlBody,
        text: textBody,
      }),
    });

    const mailData = await mailRes.json().catch(() => ({}));
    if (!mailRes.ok) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: "EMAIL_PROVIDER_ERROR",
          detail: mailData?.message || `HTTP ${mailRes.status}`,
          billNumber: bill.bill_number,
          to: toEmail,
          subject,
          textBody,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    await adminClient
      .from("payment_bills")
      .update({ emailed_at: new Date().toISOString() })
      .eq("id", bill.id);

    return new Response(
      JSON.stringify({
        sent: true,
        billNumber: bill.bill_number,
        to: toEmail,
        emailId: mailData?.id ?? null,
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
