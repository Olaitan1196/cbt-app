import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

Deno.serve(async (req) => {
  try {
    const { studentId } = await req.json();

    if (!studentId) {
      return new Response(JSON.stringify({ error: "studentId is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

    // Confirm this is a real, registered student before giving a credit.
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", studentId)
      .single();

    if (profileError || !profile) {
      return new Response(JSON.stringify({ error: "Student not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    // Add one credit. If the student has no row yet, create one with 1 credit.
    const { data: existing } = await supabase
      .from("ai_unlock_credits")
      .select("credits")
      .eq("user_id", studentId)
      .single();

    const newCredits = (existing?.credits ?? 0) + 1;

    const { error: upsertError } = await supabase
      .from("ai_unlock_credits")
      .upsert(
        { user_id: studentId, credits: newCredits, updated_at: new Date().toISOString() },
        { onConflict: "user_id" }
      );

    if (upsertError) {
      return new Response(JSON.stringify({ error: "Failed to record credit" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ success: true, credits: newCredits }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: "Unexpected error" }), {
      status: 500,
      headers: { "Content-Type": "application/json" },
    });
  }
});