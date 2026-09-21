import { createClient } from "jsr:@supabase/supabase-js@2";

export interface QuotaCheckResult {
  allowed: boolean;
  reason?: string;
  tokensUsedToday?: number;
  dailyLimit?: number;
}

const getSupabaseServiceClient = () =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

// Checks whether a PREMIUM/LIFETIME student still has daily token budget
// left, BEFORE calling Gemini. FREE tier doesn't use this — it's gated by
// the ad-unlock system instead, checked separately.
export async function checkTokenQuota(userId: string, tier: string): Promise<QuotaCheckResult> {
  if (tier !== "PREMIUM" && tier !== "LIFETIME") {
    return { allowed: true };
  }

  const supabase = getSupabaseServiceClient();

  const { data: settings } = await supabase
    .from("ai_quota_settings")
    .select("premium_daily_token_limit, lifetime_daily_token_limit")
    .eq("id", 1)
    .single();

  const dailyLimit =
    tier === "PREMIUM"
      ? settings?.premium_daily_token_limit ?? 100000
      : settings?.lifetime_daily_token_limit ?? 100000;

  const today = new Date().toISOString().split("T")[0];

  const { data: usageRow } = await supabase
    .from("ai_usage_daily")
    .select("tokens_used")
    .eq("user_id", userId)
    .eq("usage_date", today)
    .maybeSingle();

  const tokensUsedToday = usageRow?.tokens_used || 0;

  if (tokensUsedToday >= dailyLimit) {
    return {
      allowed: false,
      reason: `Daily AI token limit reached (${tokensUsedToday}/${dailyLimit}). Try again tomorrow.`,
      tokensUsedToday,
      dailyLimit,
    };
  }

  return { allowed: true, tokensUsedToday, dailyLimit };
}

// Records actual token usage AFTER a Gemini call completes — call this
// with the real usageMetadata.totalTokenCount from the Gemini response.
export async function recordTokenUsage(userId: string, tokensUsed: number): Promise<void> {
  if (!userId || !tokensUsed) return;

  const supabase = getSupabaseServiceClient();
  const today = new Date().toISOString().split("T")[0];

  const { data: existing } = await supabase
    .from("ai_usage_daily")
    .select("id, tokens_used")
    .eq("user_id", userId)
    .eq("usage_date", today)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("ai_usage_daily")
      .update({
        tokens_used: existing.tokens_used + tokensUsed,
        updated_at: new Date().toISOString(),
      })
      .eq("id", existing.id);
  } else {
    await supabase
      .from("ai_usage_daily")
      .insert({ user_id: userId, usage_date: today, tokens_used: tokensUsed });
  }
}

export async function getUserTier(userId: string): Promise<string> {
  const supabase = getSupabaseServiceClient();
  const { data } = await supabase
    .from("profiles")
    .select("subscription_tier")
    .eq("id", userId)
    .maybeSingle();
  return data?.subscription_tier || "FREE";
}

export interface AdGateResult {
  allowed: boolean;
  reason?: string;
}

// Checks whether a FREE-tier student has an ad-earned credit available to
// spend on an AI call. PREMIUM/LIFETIME always pass through — they're
// governed by checkTokenQuota instead. If free_tier_ad_gating_enabled is
// off globally, FREE tier passes through too.
export async function checkAdGateCredits(userId: string, tier: string): Promise<AdGateResult> {
  if (tier === "PREMIUM" || tier === "LIFETIME") {
    return { allowed: true };
  }

  const supabase = getSupabaseServiceClient();

  const { data: settings } = await supabase
    .from("ai_quota_settings")
    .select("free_tier_ad_gating_enabled")
    .eq("id", 1)
    .single();

  if (!settings?.free_tier_ad_gating_enabled) {
    return { allowed: true };
  }

  const { data: creditRow } = await supabase
    .from("ai_unlock_credits")
    .select("credits")
    .eq("user_id", userId)
    .maybeSingle();

  const credits = creditRow?.credits || 0;

  if (credits <= 0) {
    return {
      allowed: false,
      reason: "Watch an ad to unlock this — you're out of free unlocks for now.",
    };
  }

  return { allowed: true };
}

// Spends one ad-earned credit — call this ONLY after a Gemini call has
// already succeeded, so a failed AI call never costs the student a credit.
export async function consumeAdGateCredit(userId: string): Promise<void> {
  const supabase = getSupabaseServiceClient();

  const { data: creditRow } = await supabase
    .from("ai_unlock_credits")
    .select("id, credits")
    .eq("user_id", userId)
    .maybeSingle();

  if (!creditRow || creditRow.credits <= 0) return;

  await supabase
    .from("ai_unlock_credits")
    .update({
      credits: creditRow.credits - 1,
      updated_at: new Date().toISOString(),
    })
    .eq("id", creditRow.id);
}