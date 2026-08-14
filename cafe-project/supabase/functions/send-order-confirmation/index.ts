// supabase/functions/send-order-confirmation/index.ts
// @ts-ignore
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
// @ts-ignore
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// @ts-ignore
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
// @ts-ignore
const FROM_EMAIL = Deno.env.get("FROM_EMAIL");
// @ts-ignore
const APP_URL = Deno.env.get("APP_URL");
// @ts-ignore
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
// @ts-ignore
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

serve(async (req: Request) => {
  // Handle CORS preflight
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    // Validate required env vars
    if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
      console.error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
      return new Response(
        JSON.stringify({ error: "Server configuration error" }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    const payload = await req.json();
    const payment = payload.record; // ini row dari tabel payments yang baru berubah

    if (!payment || !payment.order_id) {
      return new Response(
        JSON.stringify({ error: "Invalid payload: missing payment record" }),
        { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Hanya kirim email kalau status payment jadi "paid"
    if (payment.status !== "paid") {
      return new Response(
        JSON.stringify({ skipped: true, reason: "not paid" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Ambil data order terkait (nama, email, invoice, total, tracking_token)
    const { data: order, error } = await supabase
      .from("orders")
      .select("*")
      .eq("id", payment.order_id)
      .single();

    if (error || !order) {
      console.error("Order not found:", error);
      return new Response(
        JSON.stringify({ error: "order not found" }),
        { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    if (!order.customer_email) {
      return new Response(
        JSON.stringify({ skipped: true, reason: "no email" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // Check for Resend API configuration
    if (!RESEND_API_KEY || !FROM_EMAIL || !APP_URL) {
      console.warn("Email sending skipped: missing RESEND_API_KEY, FROM_EMAIL, or APP_URL");
      return new Response(
        JSON.stringify({ skipped: true, reason: "email service not configured" }),
        { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const trackingUrl = `${APP_URL}/track/${order.tracking_token}`;

    const emailHtml = `
      <div style="font-family: sans-serif; max-width: 480px; margin: auto;">
        <h2>Pesanan Kamu Berhasil! ☕</h2>
        <p>Halo ${order.customer_name || 'Pelanggan'},</p>
        <p>Terima kasih sudah memesan. Nomor invoice kamu:</p>
        <p style="font-size:18px; font-weight:bold;">${order.invoice_no}</p>
        <p>Total: <strong>Rp${Number(order.total).toLocaleString("id-ID")}</strong></p>
        <p>Pantau status pesanan kamu secara real-time di link berikut:</p>
        <a href="${trackingUrl}" style="display:inline-block; padding:10px 20px; background:#111; color:#fff; text-decoration:none; border-radius:6px;">
          Lacak Pesanan
        </a>
      </div>
    `;

    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: order.customer_email,
        subject: `Pesanan ${order.invoice_no} Berhasil Dibuat`,
        html: emailHtml,
      }),
    });

    const result = await res.json();

    if (!res.ok) {
      console.error("Resend API error:", result);
    }

    return new Response(JSON.stringify(result), {
      status: res.ok ? 200 : 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err: any) {
    console.error("Function error:", err);
    return new Response(
      JSON.stringify({ error: err.message || "Unknown error" }),
      { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  }
});