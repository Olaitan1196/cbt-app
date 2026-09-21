import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai";
import { getUserTier, checkTokenQuota, recordTokenUsage, checkAdGateCredits, consumeAdGateCredit } from "../_shared/aiQuota.ts";

const genAI = new GoogleGenerativeAI(Deno.env.get("GEMINI_API_KEY")!);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405 });
  }

  try {
    const { practiceQuestionsData, examBody, targetScore, studentId } = await req.json();

    if (!practiceQuestionsData || !examBody) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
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

    const prompt = `You are an exam score prediction expert for Nigerian secondary school exams.

Based on this student's practice performance, predict their score if they sat for the ${examBody} exam TODAY:

PRACTICE DATA (Last 50 questions):
${JSON.stringify(practiceQuestionsData, null, 2)}

EXAM BODY: ${examBody}
TARGET SCORE: ${targetScore || "No specific target"}

Calculate and return JSON with:
{
  "predicted_score": 245,
  "score_range": "240-250",
  "confidence_level": "80%",
  "subjects_weakness": ["Subject 1", "Subject 2"],
  "subjects_strength": ["Subject 1", "Subject 2"],
  "gap_to_target": "15 points needed",
  "improvement_strategy": "Focus on Math and Physics for next 2 weeks"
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

    const prediction = JSON.parse(jsonMatch[0]);

    if (studentId) {
      const tokensUsed = result.response.usageMetadata?.totalTokenCount || 0;
      await recordTokenUsage(studentId, tokensUsed);
      if (studentTier === "FREE") {
        await consumeAdGateCredit(studentId);
      }
    }

    return new Response(JSON.stringify(prediction), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }
});