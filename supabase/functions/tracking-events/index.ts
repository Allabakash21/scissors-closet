import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-api-key",
};

function mapCourierStatusToOrderStatus(rawStatus: string): string | null {
  const s = rawStatus.toUpperCase();
  if (s.includes("DELIVERED") && !s.includes("OUT FOR") && !s.includes("RTO") && !s.includes("UNDELIVERED")) {
    return "Delivered";
  }
  if (s.includes("OUT FOR DELIVERY") || s === "OFD") return "Out for Delivery";
  if (s.includes("IN TRANSIT") || s.includes("SHIPPED") || s.includes("PICKED UP") || s.includes("DISPATCHED")) {
    return "Shipped";
  }
  if (s.includes("RTO") || s.includes("RETURN")) return "Returned";
  if (s.includes("CANCEL")) return "Cancelled";
  return null;
}

serve(async (req) => {
  if (req.method === "OPTIONS" || req.method === "GET" || req.method === "HEAD") {
    return new Response(JSON.stringify({ ok: true, service: "tracking-events" }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }

  try {
    const token =
      req.headers.get("x-api-key") ||
      req.headers.get("x-shiprocket-token") ||
      req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    const expectedToken = Deno.env.get("SHIPROCKET_WEBHOOK_TOKEN");

    if (token && expectedToken && token !== expectedToken) {
      return new Response(JSON.stringify({ error: "Unauthorized webhook" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const rawText = await req.text();
    if (!rawText.trim()) {
      return new Response(JSON.stringify({ ok: true, ping: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawText);
    } catch {
      return new Response(JSON.stringify({ ok: true, ping: true }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const awb = payload.awb ? String(payload.awb) : "";
    const currentStatus = payload.current_status ? String(payload.current_status) : "";

    if (!awb || !currentStatus) {
      return new Response(JSON.stringify({ ok: true, message: "Test ping acknowledged" }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (!expectedToken || token !== expectedToken) {
      return new Response(JSON.stringify({ error: "Unauthorized webhook" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    const { data: shipment } = await adminClient
      .from("shipments")
      .select("id, order_id")
      .eq("awb_number", awb)
      .maybeSingle();

    if (shipment) {
      await adminClient
        .from("shipments")
        .update({
          current_status: currentStatus,
          courier_name: payload.courier_name ? String(payload.courier_name) : undefined,
          estimated_delivery: payload.etd ? String(payload.etd).slice(0, 10) : undefined,
          tracking_url: `https://shiprocket.co/tracking/${awb}`,
          updated_at: new Date().toISOString(),
        })
        .eq("id", shipment.id);

      const mappedOrderStatus = mapCourierStatusToOrderStatus(currentStatus);
      if (mappedOrderStatus) {
        await adminClient
          .from("orders")
          .update({ status: mappedOrderStatus, updated_at: new Date().toISOString() })
          .eq("id", shipment.order_id);
      }

      const scans = Array.isArray(payload.scans) ? (payload.scans as Array<Record<string, unknown>>) : [];
      await adminClient.from("shipment_events").insert({
        shipment_id: shipment.id,
        status: currentStatus,
        location: String(payload.current_location || scans[0]?.location || "In Transit"),
        note: String(scans[0]?.activity || `Courier update: ${currentStatus}`),
      });
    }

    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
