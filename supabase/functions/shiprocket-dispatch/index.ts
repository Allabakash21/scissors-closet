import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

function mapShiprocketStatusToOrderStatus(srStatus: string): string | null {
  const s = srStatus.toUpperCase();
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

async function resolvePickupLocation(token: string): Promise<string> {
  const configured = Deno.env.get("SHIPROCKET_PICKUP_LOCATION");
  if (configured) return configured;

  try {
    const res = await fetch("https://apiv2.shiprocket.in/v1/external/settings/company/pickup", {
      headers: { Authorization: `Bearer ${token}` },
    });
    const json = await res.json();
    const list = json?.data?.shipping_address as Array<{ pickup_location?: string; is_primary_location?: number }> | undefined;
    if (Array.isArray(list) && list.length > 0) {
      const primary = list.find((p) => p.is_primary_location === 1) || list[0];
      if (primary?.pickup_location) return primary.pickup_location;
    }
  } catch {
    // Fallback to Primary
  }
  return "Primary";
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userErr } = await userClient.auth.getUser();
    if (userErr || !user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: roleRow } = await adminClient
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .maybeSingle();

    if (roleRow?.role !== "owner") {
      return new Response(JSON.stringify({ error: "Owner access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { order_id, action } = await req.json();
    if (!order_id) {
      return new Response(JSON.stringify({ error: "order_id is required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const srEmail = Deno.env.get("SHIPROCKET_EMAIL");
    const srPassword = Deno.env.get("SHIPROCKET_PASSWORD");
    if (!srEmail || !srPassword) {
      return new Response(
        JSON.stringify({
          error: "Shiprocket credentials are not configured on Supabase Edge Functions yet.",
        }),
        { status: 503, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const authRes = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: srEmail, password: srPassword }),
    });
    const authJson = await authRes.json();
    if (!authRes.ok || !authJson.token) {
      return new Response(
        JSON.stringify({ error: authJson.message || "Shiprocket authentication failed" }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const { data: order } = await adminClient
      .from("orders")
      .select("*, order_items(*), shipments(*)")
      .eq("id", order_id)
      .single();

    if (!order) {
      return new Response(JSON.stringify({ error: "Order not found" }), {
        status: 404,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const existingShipment = Array.isArray(order.shipments) ? order.shipments[0] : order.shipments;

    // Action: sync tracking from Shiprocket by AWB
    if (action === "sync_tracking") {
      if (!existingShipment?.awb_number) {
        return new Response(
          JSON.stringify({ error: "No AWB number assigned to this shipment yet." }),
          { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const trackRes = await fetch(
        `https://apiv2.shiprocket.in/v1/external/courier/track/awb/${encodeURIComponent(existingShipment.awb_number)}`,
        { headers: { Authorization: `Bearer ${authJson.token}` } }
      );
      const trackJson = await trackRes.json();
      const trackingData = trackJson?.tracking_data;
      const latestStatus = trackingData?.shipment_track?.[0]?.current_status;
      const latestActivity = trackingData?.shipment_track_activities?.[0];

      if (latestStatus && existingShipment) {
        await adminClient
          .from("shipments")
          .update({
            current_status: latestStatus,
            courier_name: trackingData?.shipment_track?.[0]?.courier_name || existingShipment.courier_name,
            estimated_delivery: trackingData?.etd ? String(trackingData.etd).slice(0, 10) : existingShipment.estimated_delivery,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existingShipment.id);

        const mappedOrderStatus = mapShiprocketStatusToOrderStatus(latestStatus);
        if (mappedOrderStatus) {
          await adminClient
            .from("orders")
            .update({ status: mappedOrderStatus, updated_at: new Date().toISOString() })
            .eq("id", order.id);
        }

        const noteText = latestActivity?.activity || `Synced from Shiprocket: ${latestStatus}`;
        const { data: dupCheck } = await adminClient
          .from("shipment_events")
          .select("id")
          .eq("shipment_id", existingShipment.id)
          .eq("status", latestStatus)
          .eq("note", noteText)
          .limit(1);

        if (!dupCheck || dupCheck.length === 0) {
          await adminClient.from("shipment_events").insert({
            shipment_id: existingShipment.id,
            status: latestStatus,
            location: latestActivity?.location || "Courier Hub",
            note: noteText,
          });
        }
      }

      return new Response(JSON.stringify({ ok: true, tracking: trackJson }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Default Action: create order/shipment on Shiprocket (+ request AWB if not auto-assigned)
    const pickupLocation = await resolvePickupLocation(authJson.token);
    const addr = (order.shipping_address || {}) as Record<string, string>;
    const createRes = await fetch("https://apiv2.shiprocket.in/v1/external/orders/create/adhoc", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authJson.token}`,
      },
      body: JSON.stringify({
        order_id: order.order_number,
        order_date: new Date(order.created_at).toISOString().slice(0, 16).replace("T", " "),
        pickup_location: pickupLocation,
        billing_customer_name: addr.full_name || order.customer_name,
        billing_last_name: "",
        billing_address: addr.line1 || "",
        billing_address_2: addr.line2 || "",
        billing_city: addr.city || "",
        billing_pincode: addr.pincode || "",
        billing_state: addr.state || "",
        billing_country: addr.country || "India",
        billing_email: order.customer_email,
        billing_phone: String(addr.phone || order.customer_phone || "").replace(/\D/g, "").slice(-10),
        shipping_is_billing: true,
        order_items: (order.order_items || []).map((it: Record<string, unknown>) => ({
          name: it.product_name,
          sku: `${it.product_id}-${it.size}`,
          units: it.quantity,
          selling_price: it.unit_price,
        })),
        payment_method: "Prepaid",
        sub_total: order.total_amount,
        length: 30,
        breadth: 25,
        height: 10,
        weight: 0.8,
      }),
    });

    const createJson = await createRes.json();
    if (!createRes.ok || !createJson.shipment_id) {
      return new Response(
        JSON.stringify({ error: createJson.message || "Shiprocket shipment creation failed", details: createJson }),
        { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    let awb = createJson.awb_code || existingShipment?.awb_number || null;
    let courierName = createJson.courier_name || existingShipment?.courier_name || null;

    // Attempt AWB assignment if Shiprocket did not auto-assign one
    if (!awb) {
      try {
        const awbRes = await fetch("https://apiv2.shiprocket.in/v1/external/courier/assign/awb", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${authJson.token}`,
          },
          body: JSON.stringify({ shipment_id: createJson.shipment_id }),
        });
        const awbJson = await awbRes.json();
        const assigned = awbJson?.response?.data;
        if (assigned?.awb_code) {
          awb = assigned.awb_code;
          courierName = assigned.courier_name || courierName;
        }
      } catch {
        // Leave AWB null honestly if courier assignment requires manual selection or balance
      }
    }

    const nextStatus = awb ? "Shipped" : "Processing";
    const { data: savedShipment } = await adminClient
      .from("shipments")
      .upsert(
        {
          order_id: order.id,
          provider: "shiprocket",
          external_shipment_id: String(createJson.shipment_id),
          courier_name: courierName,
          awb_number: awb,
          tracking_url: awb ? `https://shiprocket.co/tracking/${awb}` : null,
          current_status: nextStatus,
        },
        { onConflict: "order_id" }
      )
      .select()
      .single();

    await adminClient
      .from("orders")
      .update({ status: nextStatus, updated_at: new Date().toISOString() })
      .eq("id", order.id);

    if (savedShipment) {
      await adminClient.from("shipment_events").insert({
        shipment_id: savedShipment.id,
        status: nextStatus,
        location: "scissors.closet Atelier",
        note: `Shiprocket Shipment #${createJson.shipment_id} created${awb ? ` (AWB: ${awb})` : " — awaiting courier AWB"}`,
      });
    }

    return new Response(JSON.stringify({ ok: true, shipment: savedShipment }), {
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
