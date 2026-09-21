import { createClient } from "jsr:@supabase/supabase-js@2";

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405 });
  }

  try {
    const { code, userId } = await req.json();

    if (!code || !userId) {
      return new Response(
        JSON.stringify({ error: "Missing required fields: code, userId" }),
        { status: 400 }
      );
    }

    const supabaseClient = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
    );

    // Step 1: Find the activation code
    const { data: codeData, error: codeError } = await supabaseClient
      .from("activation_codes")
      .select("*")
      .eq("code", code.trim().toUpperCase())
      .eq("is_active", true)
      .single();

    if (codeError || !codeData) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "Invalid or expired activation code",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Step 2: Check if code is already used
    if (codeData.used_at) {
      return new Response(
        JSON.stringify({
          success: false,
          error: "This activation code has already been used",
        }),
        { status: 400, headers: { "Content-Type": "application/json" } }
      );
    }

    // Step 3: Calculate subscription end date
    let subscriptionEnd = null;
    if (codeData.subscription_tier === "PREMIUM" && codeData.duration_months) {
      subscriptionEnd = new Date();
      subscriptionEnd.setMonth(subscriptionEnd.getMonth() + codeData.duration_months);
    }
    // LIFETIME has no expiry (subscriptionEnd = null)

    // Step 4: Update user's subscription in profiles table
    const { error: updateProfileError } = await supabaseClient
      .from("profiles")
      .update({
        subscription_tier: codeData.subscription_tier,
      })
      .eq("id", userId);

    if (updateProfileError) {
      console.error("Error updating profile:", updateProfileError);
      throw new Error("Failed to update subscription");
    }

    // Step 5: Create/update user_subscription record
    const { error: subscriptionError } = await supabaseClient
      .from("user_subscription")
      .upsert(
        {
          user_id: userId,
          tier: codeData.subscription_tier,
          subscription_start: new Date().toISOString(),
          subscription_end: subscriptionEnd?.toISOString() || null,
          payment_date: new Date().toISOString(),
          payment_reference: code,
          amount_paid: codeData.amount_paid,
          is_active: true,
        },
        { onConflict: "user_id" }
      );

    if (subscriptionError) {
      console.error("Error creating subscription:", subscriptionError);
      throw new Error("Failed to create subscription record");
    }

    // Step 6: Mark code as used
    const { error: markUsedError } = await supabaseClient
      .from("activation_codes")
      .update({
        used_at: new Date().toISOString(),
        used_by_user_id: userId,
      })
      .eq("id", codeData.id);

    if (markUsedError) {
      console.error("Error marking code as used:", markUsedError);
      throw new Error("Failed to mark code as used");
    }

    // Step 7: Return success
    return new Response(
      JSON.stringify({
        success: true,
        message: `Successfully activated ${codeData.subscription_tier} subscription`,
        tier: codeData.subscription_tier,
        subscriptionEnd: subscriptionEnd?.toISOString() || "Never expires",
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(
      JSON.stringify({
        success: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }),
      {
        headers: { "Content-Type": "application/json" },
        status: 500,
      }
    );
  }
});