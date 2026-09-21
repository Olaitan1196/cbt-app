import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai";
import { getUserTier, checkTokenQuota, recordTokenUsage, checkAdGateCredits, consumeAdGateCredit } from "../_shared/aiQuota.ts";

const genAI = new GoogleGenerativeAI(Deno.env.get("GEMINI_API_KEY")!);

const MIN_ATTEMPTS_FOR_RANKING = 2;
const STRONG_THRESHOLD = 85;
const STRUGGLING_THRESHOLD = 45;
const STALE_DAYS = 5;

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405 });
  }

  try {
    const { studentPerformanceData, subject, examBody, studentId } = await req.json();

    if (!studentPerformanceData || !Array.isArray(studentPerformanceData.topics)) {
      return new Response(
        JSON.stringify({ error: "Missing or malformed performance data" }),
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

    const { overallAverage, totalSessions } = studentPerformanceData;
    const allTopics = studentPerformanceData.topics;
    const topics = subject ? allTopics.filter((t: any) => t.subject === subject) : allTopics;

    if (totalSessions === 0 || topics.length === 0) {
      return new Response(
        JSON.stringify({
          main_recommendation:
            "You haven't practiced enough yet for me to guide you — start with any topic and come back once you've done a few sessions.",
          daily_focus: null,
          weak_topics: [],
          strong_topics: [],
          resurface_topics: [],
          study_tips: [],
        }),
        { headers: { "Content-Type": "application/json" } }
      );
    }

    const ranked = topics.filter((t: any) => t.attempts >= MIN_ATTEMPTS_FOR_RANKING);

    const weakTopics = [...ranked]
      .sort((a: any, b: any) => a.averageScore - b.averageScore)
      .slice(0, 3);

    const strongTopics = topics
      .filter((t: any) => t.averageScore >= STRONG_THRESHOLD)
      .sort((a: any, b: any) => b.averageScore - a.averageScore)
      .slice(0, 3);

    const resurfaceTopics = topics
      .filter((t: any) => t.daysSincePracticed >= STALE_DAYS)
      .sort((a: any, b: any) => b.daysSincePracticed - a.daysSincePracticed)
      .slice(0, 3);

    const strugglingTopics = topics.filter((t: any) => t.averageScore <= STRUGGLING_THRESHOLD);

    const overlap = weakTopics.find((w: any) =>
      resurfaceTopics.some((r: any) => r.subject === w.subject && r.topic === w.topic)
    );
    const dailyFocus = overlap || weakTopics[0] || null;

    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

    const prompt = `You are Master Ajasa, an all-knowing, warm but no-nonsense Nigerian exam tutor speaking directly to a student preparing for ${examBody || "their exam"}.

Here is what has ALREADY been calculated about the student — do not recompute or contradict these numbers, just phrase them in your voice:

OVERALL AVERAGE: ${overallAverage}%
TOTAL SESSIONS: ${totalSessions}

WEAKEST TOPICS:
${JSON.stringify(weakTopics)}

STRONG TOPICS (85%+, candidate to advance/skip ahead):
${JSON.stringify(strongTopics)}

TOPICS UNTOUCHED FOR 5+ DAYS:
${JSON.stringify(resurfaceTopics)}

STRUGGLING TOPICS (45% or below):
${JSON.stringify(strugglingTopics)}

TODAY'S RECOMMENDED FOCUS:
${JSON.stringify(dailyFocus)}

Write:
1. "main_recommendation" — 1-2 sentences in Master Ajasa's voice.
2. "study_tips" — 2-3 short, specific tips grounded in the actual topics above.

Return ONLY valid JSON, no extra text, no markdown fences:
{
  "main_recommendation": "...",
  "study_tips": ["...", "..."]
}`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);

    let mainRecommendation = "Keep practicing — every session sharpens you further.";
    let studyTips: string[] = [];

    if (jsonMatch) {
      try {
        const parsed = JSON.parse(jsonMatch[0]);
        if (typeof parsed.main_recommendation === "string") {
          mainRecommendation = parsed.main_recommendation;
        }
        if (Array.isArray(parsed.study_tips)) {
          studyTips = parsed.study_tips.filter((t: any) => typeof t === "string");
        }
      } catch (_e) {
        // Fall through to defaults — threshold data is still valid regardless
      }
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
        main_recommendation: mainRecommendation,
        daily_focus: dailyFocus,
        weak_topics: weakTopics,
        strong_topics: strongTopics,
        resurface_topics: resurfaceTopics,
        study_tips: studyTips,
      }),
      { headers: { "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
});