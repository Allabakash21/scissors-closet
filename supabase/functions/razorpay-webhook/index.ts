import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

serve(async (req) => {
  try {
    const signature = req.headers.get("x-razorpay-signature");
    const webhookSecret = Deno.env.get("RAZORPAY_WEBHOOK_SECRET");
    if (!signature || !webhookSecret) {
      return new Response("Missing webhook configuration", { status: 400 });
    }

    const rawBody = await req.text();
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      enc.encode(webhookSecret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sigBuf = await crypto.subtle.sign("HMAC", key, enc.encode(rawBody));
    const expected = Array.from(new Uint8Array(sigBuf))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");

    if (expected !== signature) {
      return new Response("Invalid signature", { status: 401 });
    }

    const event = JSON.parse(rawBody);
    const adminClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    if (event.event === "payment.captured") {
      const paymentEntity = event.payload.payment.entity;
      const { data: payRow } = await adminClient
        .from("payments")
        .select("id, order_id, status")
        .eq("gateway_order_id", paymentEntity.order_id)
        .maybeSingle();

      if (payRow && payRow.status !== "captured") {
        // Deduct inventory atomically if frontend verification hasn't already done so
        const { data: orderItems } = await adminClient
          .from("order_items")
          .select("variant_id, quantity")
          .eq("order_id", payRow.order_id);

        for (const item of orderItems || []) {
          if (item.variant_id) {
            await adminClient.rpc("decrement_inventory_atomic", {
              p_variant_id: item.variant_id,
              p_qty: item.quantity,
            });
          }
        }

        await adminClient
          .from("payments")
          .update({
            transaction_id: paymentEntity.id,
            method: paymentEntity.method,
            status: "captured",
            raw_payload: paymentEntity,
            verified_at: new Date().toISOString(),
          })
          .eq("id", payRow.id);

        await adminClient
          .from("orders")
          .update({ status: "Order Confirmed", updated_at: new Date().toISOString() })
          .eq("id", payRow.order_id)
          .eq("status", "Payment Pending");
      }
    } else if (event.event === "payment.failed") {
      const paymentEntity = event.payload.payment.entity;
      await adminClient
        .from("payments")
        .update({
          transaction_id: paymentEntity.id,
          method: paymentEntity.method,
          status: "failed",
          raw_payload: paymentEntity,
        })
        .eq("gateway_order_id", paymentEntity.order_id)
        .neq("status", "captured");
    }

    return new Response(JSON.stringify({ received: true }), { status: 200 });
  } catch (err) {
    return new Response((err as Error).message, { status: 500 });
  }
});
