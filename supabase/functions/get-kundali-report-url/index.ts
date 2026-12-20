import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function normalizeLast10Digits(phone: string) {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length >= 10) return digits.slice(-10);
  return digits;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: "Supabase environment unavailable" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const body = await req.json().catch(() => ({}));
    const orderCode = String(body?.orderCode ?? "").trim().toUpperCase();
    const inputPhone10 = normalizeLast10Digits(String(body?.phone ?? ""));
    if (!orderCode || orderCode.length < 6) {
      return new Response(JSON.stringify({ error: "Valid orderCode is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: booking, error: fetchError } = await adminClient
      .from("bookings")
      .select("id, order_code, user_id, payment_status, status, customer")
      .eq("order_code", orderCode)
      .single();

    if (fetchError || !booking) {
      return new Response(JSON.stringify({ error: "Booking not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let callerIsAdmin = false;
    let callerUserId = "";
    const authHeader = req.headers.get("Authorization") ?? "";
    if (authHeader) {
      const callerClient = createClient(supabaseUrl, anonKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data: userData } = await callerClient.auth.getUser();
      callerUserId = userData?.user?.id ?? "";
      if (callerUserId) {
        const { data: isAdmin } = await callerClient.rpc("is_site_admin");
        callerIsAdmin = Boolean(isAdmin);
      }
    }

    const customer = (booking.customer || {}) as Record<string, unknown>;
    const bookingPhone10 = normalizeLast10Digits(String(customer.phone ?? ""));
    const ownerMatch = Boolean(callerUserId && booking.user_id === callerUserId);
    const phoneMatch = Boolean(inputPhone10.length === 10 && bookingPhone10 === inputPhone10);

    if (!callerIsAdmin && !ownerMatch && !phoneMatch) {
      return new Response(JSON.stringify({ error: "Unauthorized booking lookup" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!callerIsAdmin && booking.payment_status !== "paid") {
      return new Response(JSON.stringify({ error: "Payment verification is required before downloading the Kundali report." }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const reportPath = String(customer.kundaliReportPath ?? "").trim();
    const reportName = String(customer.kundaliReportName ?? `Kundali-${booking.order_code}.pdf`).trim();
    if (!reportPath) {
      return new Response(JSON.stringify({ error: "Kundali report has not been uploaded yet." }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { data: signedData, error: signedError } = await adminClient.storage
      .from("kundali-reports")
      .createSignedUrl(reportPath, 900, { download: reportName });

    if (signedError || !signedData?.signedUrl) {
      return new Response(JSON.stringify({ error: signedError?.message || "Could not create download link" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(
      JSON.stringify({
        downloadUrl: signedData.signedUrl,
        fileName: reportName,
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
