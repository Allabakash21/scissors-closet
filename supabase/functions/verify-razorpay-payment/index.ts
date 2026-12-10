import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

async function verifyHmacSha256(message: string, secret: string, signature: string): Promise<boolean> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const sigBuffer = await crypto.subtle.sign("HMAC", key, enc.encode(message));
  const generatedHex = Array.from(new Uint8Array(sigBuffer))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return generatedHex === signature;
}

async function createShiprocketOrderIfConfigured(
  order: Record<string, unknown>,
  items: Array<Record<string, unknown>>
): Promise<{
  external_shipment_id: string | null;
  courier_name: string | null;
  awb_number: string | null;
  tracking_url: string | null;
  note: string;
}> {
  const srEmail = Deno.env.get("SHIPROCKET_EMAIL");
  const srPassword = Deno.env.get("SHIPROCKET_PASSWORD");

  if (!srEmail || !srPassword) {
    return {
      external_shipment_id: null,
      courier_name: null,
      awb_number: null,
      tracking_url: null,
      note: "Shiprocket credentials not configured yet. Shipment queued for owner dispatch.",
    };
  }

  try {
    const authRes = await fetch("https://apiv2.shiprocket.in/v1/external/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: srEmail, password: srPassword }),
    });
    const authJson = await authRes.json();
    if (!authRes.ok || !authJson.token) {
      return {
        external_shipment_id: null,
        courier_name: null,
        awb_number: null,
        tracking_url: null,
        note: "Courier API login temporarily unavailable. Owner can retry dispatch from Admin.",
      };
    }

    let pickupLocation = Deno.env.get("SHIPROCKET_PICKUP_LOCATION") || "";
    if (!pickupLocation) {
      try {
        const pRes = await fetch("https://apiv2.shiprocket.in/v1/external/settings/company/pickup", {
          headers: { Authorization: `Bearer ${authJson.token}` },
        });
        const pJson = await pRes.json();
        const list = pJson?.data?.shipping_address as Array<{ pickup_location?: string; is_primary_location?: number }> | undefined;
        if (Array.isArray(list) && list.length > 0) {
          pickupLocation = (list.find((p) => p.is_primary_location === 1) || list[0])?.pickup_location || "Primary";
        }
      } catch {
        pickupLocation = "Primary";
      }
    }

    const addr = (order.shipping_address || {}) as Record<string, string>;
    const srPayload = {
      order_id: order.order_number,
      order_date: new Date().toISOString().slice(0, 16).replace("T", " "),
      pickup_location: pickupLocation || "Primary",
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
      order_items: items.map((it) => ({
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
    };

    const createRes = await fetch("https://apiv2.shiprocket.in/v1/external/orders/create/adhoc", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${authJson.token}`,
      },
      body: JSON.stringify(srPayload),
    });
    const createJson = await createRes.json();

    if (!createRes.ok || !createJson.shipment_id) {
      return {
        external_shipment_id: null,
        courier_name: null,
        awb_number: null,
        tracking_url: null,
        note: createJson.message || "Shiprocket order queued; awaiting AWB assignment.",
      };
    }

    const awb = createJson.awb_code || null;
    return {
      external_shipment_id: String(createJson.shipment_id),
      courier_name: createJson.courier_name || null,
      awb_number: awb,
      tracking_url: awb ? `https://shiprocket.co/tracking/${awb}` : null,
      note: awb
        ? `Shiprocket Shipment #${createJson.shipment_id} created with AWB ${awb}`
        : `Shiprocket Shipment #${createJson.shipment_id} created; awaiting courier AWB pickup assignment`,
    };
  } catch {
    return {
      external_shipment_id: null,
      courier_name: null,
      awb_number: null,
      tracking_url: null,
      note: "Shiprocket API unreachable; shipment queued for owner dispatch.",
    };
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const rzpKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    if (!rzpKeySecret) {
      return new Response(JSON.stringify({ error: "Payment gateway secret is not configured." }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json();

    if (!order_id || !razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return new Response(JSON.stringify({ error: "Missing payment verification fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. Cryptographic Signature Verification
    const isValid = await verifyHmacSha256(
      `${razorpay_order_id}|${razorpay_payment_id}`,
      rzpKeySecret,
      razorpay_signature
    );

    if (!isValid) {
      await adminClient
        .from("payments")
        .update({ status: "failed" })
        .eq("gateway_order_id", razorpay_order_id);

      return new Response(JSON.stringify({ error: "Invalid payment signature" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 2. Duplicate Payment Prevention
    const { data: existingPayment } = await adminClient
      .from("payments")
      .select("id, status, transaction_id")
      .eq("gateway_order_id", razorpay_order_id)
      .single();

    if (existingPayment?.status === "captured") {
      return new Response(JSON.stringify({ status: "already_verified", order_id }), {
        status: 200,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 3. Atomic Inventory Deduction
    const { data: orderItems } = await adminClient
      .from("order_items")
      .select("product_id, variant_id, product_name, size, unit_price, quantity")
      .eq("order_id", order_id);

    for (const item of orderItems || []) {
      if (item.variant_id) {
        const { data: deducted } = await adminClient.rpc("decrement_inventory_atomic", {
          p_variant_id: item.variant_id,
          p_qty: item.quantity,
        });
        if (!deducted) {
          return new Response(
            JSON.stringify({ error: "Stock exhausted during payment. Refund will be initiated." }),
            { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
          );
        }
      }
    }

    // 4. Mark Payment Captured & Order Confirmed
    await adminClient
      .from("payments")
      .update({
        transaction_id: razorpay_payment_id,
        status: "captured",
        verified_at: new Date().toISOString(),
      })
      .eq("gateway_order_id", razorpay_order_id);

    const { data: updatedOrder } = await adminClient
      .from("orders")
      .update({ status: "Order Confirmed", updated_at: new Date().toISOString() })
      .eq("id", order_id)
      .select("*")
      .single();

    // 5. Record Coupon Redemption if used
    if (updatedOrder?.coupon_code) {
      const { data: cp } = await adminClient
        .from("coupons")
        .select("id")
        .eq("code", updatedOrder.coupon_code)
        .maybeSingle();
      if (cp) {
        await adminClient
          .from("coupon_redemptions")
          .upsert(
            { coupon_id: cp.id, user_id: updatedOrder.user_id, order_id: updatedOrder.id },
            { onConflict: "coupon_id,order_id" }
          );
      }
    }

    // 6. Create Shipment (uses real Shiprocket API if configured; never fabricates tracking)
    const srInfo = updatedOrder
      ? await createShiprocketOrderIfConfigured(updatedOrder, orderItems || [])
      : {
          external_shipment_id: null,
          courier_name: null,
          awb_number: null,
          tracking_url: null,
          note: "Awaiting courier allocation",
        };

    const { data: shipment } = await adminClient
      .from("shipments")
      .upsert(
        {
          order_id,
          provider: "shiprocket",
          external_shipment_id: srInfo.external_shipment_id,
          courier_name: srInfo.courier_name,
          awb_number: srInfo.awb_number,
          tracking_url: srInfo.tracking_url,
          current_status: "Order Confirmed",
        },
        { onConflict: "order_id" }
      )
      .select()
      .single();

    if (shipment) {
      await adminClient.from("shipment_events").insert([
        {
          shipment_id: shipment.id,
          status: "Payment Successful",
          location: "Online Gateway",
          note: `Verified Razorpay Transaction: ${razorpay_payment_id}`,
        },
        {
          shipment_id: shipment.id,
          status: "Order Confirmed",
          location: "scissors.closet Atelier",
          note: srInfo.note,
        },
      ]);
    }

    return new Response(JSON.stringify({ status: "verified", order_id, shipment }), {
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
