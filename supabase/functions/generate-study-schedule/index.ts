import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai";
import { getUserTier, checkTokenQuota, recordTokenUsage, checkAdGateCredits, consumeAdGateCredit } from "../_shared/aiQuota.ts";

const genAI = new GoogleGenerativeAI(Deno.env.get("GEMINI_API_KEY")!);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405 });
  }

  try {
    const { daysUntilExam, subjects, weakAreas, examBody, studentId } = await req.json();

    if (!daysUntilExam || !subjects) {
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

    const prompt = `Create a personalized ${daysUntilExam}-day study plan for a ${examBody} student.

EXAM BODY: ${examBody}
DAYS UNTIL EXAM: ${daysUntilExam}
SUBJECTS: ${subjects.join(", ")}
WEAK AREAS: ${weakAreas ? weakAreas.join(", ") : "None identified"}

Generate a realistic week-by-week study schedule as JSON:
{
  "weekly_plans": [
    {
      "week": 1,
      "theme": "Foundation Review",
      "daily_schedule": [
        {
          "day": "Monday",
          "focus": "English Language",
          "tasks": ["Review grammar rules", "Do 20 practice questions"],
          "duration_hours": 2
        }
      ]
    }
  ],
  "daily_tips": ["Tip 1", "Tip 2", "Tip 3"],
  "final_week_strategy": "Revision and mock exams"
}`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const jsonMatch = responseText.match(/\{[\s\S]*\}/s);

    if (!jsonMatch) {
      return new Response(
        JSON.stringify({ error: "Failed to parse AI response" }),
        { status: 500 }
      );
    }

    const schedule = JSON.parse(jsonMatch[0]);

    if (studentId) {
      const tokensUsed = result.response.usageMetadata?.totalTokenCount || 0;
      await recordTokenUsage(studentId, tokensUsed);
      if (studentTier === "FREE") {
        await consumeAdGateCredit(studentId);
      }
    }

    return new Response(JSON.stringify(schedule), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
    });
  }
});