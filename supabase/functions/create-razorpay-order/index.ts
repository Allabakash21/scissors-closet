import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
    const rzpKeyId = Deno.env.get("RAZORPAY_KEY_ID")!;
    const rzpKeySecret = Deno.env.get("RAZORPAY_KEY_SECRET")!;

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) {
      return new Response(JSON.stringify({ error: "Invalid session" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const body = await req.json();
    const { items, address, couponCode } = body;

    if (!Array.isArray(items) || items.length === 0 || !address) {
      return new Response(JSON.stringify({ error: "Cart items and shipping address are required" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // 1. Validate authoritative prices and live stock from PostgreSQL
    let subtotal = 0;
    const validatedItems: Array<{
      product_id: string;
      variant_id: string | null;
      product_name: string;
      size: string;
      color: string;
      unit_price: number;
      quantity: number;
      image_url: string | null;
    }> = [];

    for (const item of items) {
      const { data: product, error: prodErr } = await adminClient
        .from("products")
        .select("id, name, discounted_price, is_published")
        .eq("id", item.product_id)
        .single();

      if (prodErr || !product || !product.is_published) {
        return new Response(JSON.stringify({ error: "One or more products are unavailable" }), {
          status: 400,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const { data: variant } = await adminClient
        .from("product_variants")
        .select("id, price_override, inventory(quantity)")
        .eq("product_id", item.product_id)
        .eq("size", item.size)
        .eq("color", item.color)
        .maybeSingle();

      const qty = Math.max(1, Number(item.quantity || 1));
      const rawInv = (variant as { inventory?: { quantity?: number } | Array<{ quantity?: number }> } | null)?.inventory;
      const availableQty = Array.isArray(rawInv) ? rawInv[0]?.quantity ?? 0 : rawInv?.quantity ?? 0;
      if (!variant || availableQty < qty) {
        return new Response(
          JSON.stringify({ error: `Insufficient stock for ${product.name} (${item.size} / ${item.color})` }),
          { status: 409, headers: { ...corsHeaders, "Content-Type": "application/json" } }
        );
      }

      const unitPrice = variant?.price_override ?? product.discounted_price;
      subtotal += unitPrice * qty;

      const { data: primaryImg } = await adminClient
        .from("product_images")
        .select("image_url")
        .eq("product_id", product.id)
        .order("sort_order", { ascending: true })
        .limit(1)
        .maybeSingle();

      validatedItems.push({
        product_id: product.id,
        variant_id: variant?.id ?? null,
        product_name: product.name,
        size: item.size,
        color: item.color,
        unit_price: unitPrice,
        quantity: qty,
        image_url: primaryImg?.image_url ?? null,
      });
    }

    // 2. Server-side coupon calculation
    let discountAmount = 0;
    let appliedCode: string | null = null;
    if (couponCode) {
      const { data: coupon } = await adminClient
        .from("coupons")
        .select("*")
        .eq("code", String(couponCode).trim().toUpperCase())
        .eq("is_active", true)
        .gt("expires_at", new Date().toISOString())
        .maybeSingle();

      if (coupon && subtotal >= coupon.min_order_amount) {
        appliedCode = coupon.code;
        if (coupon.discount_type === "percent") {
          discountAmount = Math.round((subtotal * coupon.discount_value) / 100);
          if (coupon.max_discount_amount) {
            discountAmount = Math.min(discountAmount, coupon.max_discount_amount);
          }
        } else {
          discountAmount = Math.min(coupon.discount_value, subtotal);
        }
      }
    }

    const shippingCharge = subtotal - discountAmount >= 4999 ? 0 : 199;
    const totalAmount = Math.max(0, subtotal - discountAmount + shippingCharge);
    const orderNumber = `SC-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

    // 3. Create Payment Pending Order
    const { data: order, error: orderErr } = await adminClient
      .from("orders")
      .insert({
        order_number: orderNumber,
        user_id: user.id,
        customer_name: address.full_name,
        customer_email: user.email || address.email || "",
        customer_phone: address.phone,
        shipping_address: address,
        subtotal,
        discount_amount: discountAmount,
        shipping_charge: shippingCharge,
        total_amount: totalAmount,
        coupon_code: appliedCode,
        status: "Payment Pending",
      })
      .select()
      .single();

    if (orderErr || !order) {
      throw new Error(orderErr?.message || "Failed to create order");
    }

    await adminClient.from("order_items").insert(
      validatedItems.map((vi) => ({ ...vi, order_id: order.id }))
    );

    // 4. Create Razorpay Order (amount in paise)
    const authToken = btoa(`${rzpKeyId}:${rzpKeySecret}`);
    const rzpRes = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${authToken}`,
      },
      body: JSON.stringify({
        amount: totalAmount * 100,
        currency: "INR",
        receipt: orderNumber,
        notes: { order_id: order.id, user_id: user.id },
      }),
    });

    const rzpOrder = await rzpRes.json();
    if (!rzpRes.ok) {
      throw new Error(rzpOrder?.error?.description || "Razorpay order creation failed");
    }

    await adminClient.from("payments").insert({
      order_id: order.id,
      gateway: "razorpay",
      gateway_order_id: rzpOrder.id,
      amount: totalAmount,
      currency: "INR",
      status: "pending",
    });

    return new Response(
      JSON.stringify({
        order_id: order.id,
        order_number: orderNumber,
        razorpay_order_id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: "INR",
      }),
      { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
