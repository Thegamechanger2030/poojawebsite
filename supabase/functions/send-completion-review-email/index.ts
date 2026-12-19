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

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing authorization header" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Supabase environment unavailable" }), {
        status: 500,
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

    const body = await req.json();
    const bookingId = String(body?.bookingId ?? "").trim();
    const siteOrigin = String(body?.origin ?? Deno.env.get("SITE_URL") ?? "https://maarajrajeshwaripooja.in")
      .replace(/\/+$/, "");
    if (!bookingId) {
      return new Response(JSON.stringify({ error: "bookingId is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: booking, error: fetchError } = await adminClient
      .from("bookings")
      .select("id, order_code, status, customer, items, review_token, review_email_sent_at")
      .eq("id", bookingId)
      .single();

    if (fetchError || !booking) {
      return new Response(JSON.stringify({ error: "Booking not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const customer = (booking.customer || {}) as Record<string, string>;
    const toEmail = String(customer.email ?? "").trim();
    const customerName = String(customer.name ?? "यजमान").trim() || "यजमान";
    const items = Array.isArray(booking.items) ? booking.items : [];
    const serviceNames = items.map((i: { name?: string }) => i?.name).filter(Boolean).join(", ") || "Vedic Service";

    let token = String(booking.review_token ?? "").trim();
    if (!token) {
      token = crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
      await adminClient.from("bookings").update({ review_token: token }).eq("id", booking.id);
    }

    const reviewUrl = `${siteOrigin}/?rate=${encodeURIComponent(booking.order_code)}&token=${encodeURIComponent(token)}#reviews-section`;
    const subject = `🙏 अपनी पूजा / सेवा अनुभव की रेटिंग दें — ${booking.order_code}`;
    const textBody = [
      `प्रणाम ${customerName} जी,`,
      ``,
      `माँ राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र (आचार्य अंकित मिश्रा) के माध्यम से आपकी सेवा (${serviceNames} · ${booking.order_code}) सफलतापूर्वक पूर्ण हुई।`,
      ``,
      `कृपया नीचे दिए गए लिंक पर क्लिक करके 1–5 स्टार रेटिंग और अपना अनुभव साझा करें:`,
      reviewUrl,
      ``,
      `धन्यवाद एवं सद्भाव सहित,`,
      `आचार्य अंकित मिश्रा · बरेली (+91 9410202087 · contact@maarajrajeshwaripooja.in)`,
    ].join("\n");

    const resendKey = Deno.env.get("RESEND_API_KEY");
    const fromEmail = Deno.env.get("REVIEW_FROM_EMAIL") || "Maa Rajrajeshwari Puja <onboarding@resend.dev>";

    if (!resendKey) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: "RESEND_API_KEY_NOT_CONFIGURED",
          to: toEmail,
          subject,
          textBody,
          reviewUrl,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    if (!toEmail) {
      return new Response(
        JSON.stringify({
          sent: false,
          reason: "CUSTOMER_EMAIL_MISSING",
          subject,
          textBody,
          reviewUrl,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    const htmlBody = `
      <div style="font-family: Georgia, serif; background:#FFF8EE; padding:24px; color:#382820;">
        <div style="max-width:560px; margin:0 auto; background:#FFFFFF; border:2px solid #D6A13C; border-radius:16px; padding:24px;">
          <h2 style="color:#8E1238; margin:0 0 12px;">॥ श्री गणेशाय नमः ॥</h2>
          <p>प्रणाम <strong>${escapeHtml(customerName)}</strong> जी,</p>
          <p>माँ राजराजेश्वरी ज्योतिष एवं राशि रत्न केंद्र के माध्यम से आपकी सेवा <strong>${escapeHtml(serviceNames)}</strong> (ऑर्डर: <strong>${escapeHtml(booking.order_code)}</strong>) पूर्ण हुई।</p>
          <p>कृपया अपना कीमती अनुभव व 1–5 स्टार रेटिंग साझा करें:</p>
          <p style="margin:24px 0; text-align:center;">
            <a href="${escapeHtml(reviewUrl)}" style="background:#A83200; color:#FFFFFF; text-decoration:none; padding:12px 24px; border-radius:999px; font-weight:bold; display:inline-block;">
              ★ अभी रेटिंग दें (Rate Us)
            </a>
          </p>
          <p style="font-size:12px; color:#6D5960;">यदि बटन काम न करे तो यह लिंक खोलें: <br/><a href="${escapeHtml(reviewUrl)}">${escapeHtml(reviewUrl)}</a></p>
          <hr style="border:none; border-top:1px solid #E4D4B8; margin:20px 0;"/>
          <p style="font-size:12px; color:#7A1E2D; margin:0;">आचार्य अंकित मिश्रा · बरेली (+91 9410202087 · contact@maarajrajeshwaripooja.in)</p>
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
        reply_to: "support@maarajrajeshwaripooja.in",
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
          to: toEmail,
          subject,
          textBody,
          reviewUrl,
        }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } },
      );
    }

    await adminClient
      .from("bookings")
      .update({ review_email_sent_at: new Date().toISOString() })
      .eq("id", booking.id);

    return new Response(
      JSON.stringify({
        sent: true,
        to: toEmail,
        reviewUrl,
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
