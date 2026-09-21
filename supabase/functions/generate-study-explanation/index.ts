import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai";
import { createClient } from "jsr:@supabase/supabase-js@2";
import { getUserTier, checkTokenQuota, recordTokenUsage, checkAdGateCredits, consumeAdGateCredit } from "../_shared/aiQuota.ts";

const genAI = new GoogleGenerativeAI(Deno.env.get("GEMINI_API_KEY")!);

const getSupabaseServiceClient = () =>
  createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405 });
  }

  try {
    const {
      questionId,
      questionText,
      optionA,
      optionB,
      optionC,
      optionD,
      optionE,
      correctOption,
      studentId,
    } = await req.json();

    if (!questionId || !questionText || !correctOption) {
      return new Response(
        JSON.stringify({ error: "questionId, questionText and correctOption are required" }),
        { status: 400 }
      );
    }

    let studentTier: string | null = null;

if (studentId) {
  studentTier = await getUserTier(studentId);

  const quota = await checkTokenQuota(studentId, studentTier);
  if (!quota.allowed) {
    return new Response(JSON.stringify({ error: quota.reason }), { status: 429 });
  }

  const adGate = await checkAdGateCredits(studentId, studentTier);
  if (!adGate.allowed) {
    return new Response(JSON.stringify({ error: adGate.reason }), { status: 429 });
  }
}

    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

    const prompt = `You are "Master Ajasa", a patient Nigerian tutor explaining an exam question to a secondary school student in STUDY MODE.

QUESTION: ${questionText}

OPTIONS:
A. ${optionA || ""}
B. ${optionB || ""}
C. ${optionC || ""}
D. ${optionD || ""}
${optionE ? `E. ${optionE}` : ""}

CORRECT ANSWER: ${correctOption}

Write TWO versions of the explanation, both in simple, encouraging English:

1. "full_explanation" — for a student who got this question WRONG. Explain clearly why the correct answer is right, briefly explain why each other option is wrong, and mention a related concept or example if it helps understanding. This should be short but complete enough to actually teach the concept.

2. "light_explanation" — for a student who got this question RIGHT. A short 1-2 sentence confirmation of why the answer is correct, to reinforce their understanding without repeating a full lesson.

Do not reference any particular student's own answer in either version — these are stored permanently as the official explanations for this question.

Return ONLY valid JSON with this exact structure, no extra text, no markdown fences:
{
  "full_explanation": "...",
  "light_explanation": "..."
}`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      return new Response(
        JSON.stringify({ error: "Failed to parse AI response" }),
        { status: 500 }
      );
    }

    const parsed = JSON.parse(jsonMatch[0]);

    if (
      !parsed ||
      typeof parsed.full_explanation !== "string" ||
      typeof parsed.light_explanation !== "string"
    ) {
      return new Response(
        JSON.stringify({ error: "AI response missing explanations" }),
        { status: 500 }
      );
    }

    const { full_explanation, light_explanation } = parsed;

    // Save to study_explanations so future students reuse this instead of
    // triggering a fresh Gemini call. Check-then-update/insert, since we
    // don't rely on question_id having a unique constraint.
    const supabase = getSupabaseServiceClient();

    const { data: existingRow } = await supabase
      .from("study_explanations")
      .select("id")
      .eq("question_id", questionId)
      .maybeSingle();

    if (existingRow) {
      await supabase
        .from("study_explanations")
        .update({
          ai_explanation: full_explanation,
          light_explanation: light_explanation,
          is_active: true,
          updated_at: new Date().toISOString(),
        })
        .eq("id", existingRow.id);
    } else {
      await supabase.from("study_explanations").insert({
        question_id: questionId,
        ai_explanation: full_explanation,
        light_explanation: light_explanation,
        is_active: true,
      });
    }

    if (studentId) {
      const tokensUsed = result.response.usageMetadata?.totalTokenCount || 0;
      await recordTokenUsage(studentId, tokensUsed);
      if (studentTier === "FREE") {
        await consumeAdGateCredit(studentId);
      }
    }

    return new Response(
      JSON.stringify({
        success: true,
        full_explanation,
        light_explanation,
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
});