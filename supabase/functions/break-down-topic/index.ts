import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai";
import { getUserTier, checkTokenQuota, recordTokenUsage, checkAdGateCredits, consumeAdGateCredit } from "../_shared/aiQuota.ts";

const genAI = new GoogleGenerativeAI(Deno.env.get("GEMINI_API_KEY")!);

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), { status: 405 });
  }

  try {
    const { subject, topic, examBody, studentId } = await req.json();

    if (!subject || !topic) {
      return new Response(
        JSON.stringify({ error: "Subject and topic are required" }),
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

    const prompt = `You are an expert Nigerian secondary school tutor, "Master Ajasa", breaking a topic down for a student in STUDY MODE.

SUBJECT: ${subject}
TOPIC: ${topic}
${examBody ? `EXAM BODY: ${examBody} — align the breakdown with the official ${examBody} syllabus coverage for this topic (depth, terminology, and emphasis a ${examBody} candidate would need).` : ""}

Break this topic down into 3 to 5 core sections. Each section should be detailed enough to be taught in a single 15-20 minute study block — not a shallow one-liner, and not an entire chapter crammed in.

For each section, write:
- A short, clear "title" (a few words, naming the sub-concept)
- A "summary" that actually teaches the section: state the core concept/definition plainly, work through one concrete guided example where relevant, and end with something the student can check their own understanding against. Write in simple, encouraging English suitable for a Nigerian secondary school student. Keep it to a few tight paragraphs — teachable in 15-20 minutes, not exhaustive.

Order the sections so they build on each other logically.

Return ONLY valid JSON with this exact structure, no extra text, no markdown fences:
{
  "sections": [
    { "title": "...", "summary": "..." }
  ]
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

    if (!parsed || !Array.isArray(parsed.sections) || parsed.sections.length === 0) {
      return new Response(
        JSON.stringify({ error: "AI response missing sections" }),
        { status: 500 }
      );
    }

    const sections = parsed.sections
      .filter((s: any) => s && typeof s.title === "string" && typeof s.summary === "string")
      .map((s: any) => ({ title: s.title, summary: s.summary }));

    if (sections.length === 0) {
      return new Response(
        JSON.stringify({ error: "AI response sections malformed" }),
        { status: 500 }
      );
    }

    if (studentId) {
      const tokensUsed = result.response.usageMetadata?.totalTokenCount || 0;
      await recordTokenUsage(studentId, tokensUsed);
      if (studentTier === "FREE") {
        await consumeAdGateCredit(studentId);
      }
    }

    return new Response(JSON.stringify({ sections }), {
      headers: { "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), { status: 500 });
  }
});