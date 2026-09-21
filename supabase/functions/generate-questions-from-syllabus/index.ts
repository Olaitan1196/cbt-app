import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai";

const genAI = new GoogleGenerativeAI(Deno.env.get("GEMINI_API_KEY")!);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  // Browsers send this automatically before the real POST — must answer it
  // for CORS to work at all.
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "POST only" }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  try {
    const {
      syllabus,
      examBody,
      subject,
      topic,
      numberOfQuestions,
      difficulty,
    } = await req.json();

    if (!syllabus || !numberOfQuestions) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

    const prompt = `You are an expert exam question generator for Nigerian secondary school exams.

Generate exactly ${numberOfQuestions} multiple-choice questions based on this syllabus:

SYLLABUS:
${syllabus}

Requirements:
- Exam Body: ${examBody}
- Subject: ${subject}
- Topic: ${topic}
- Difficulty Level: ${difficulty || "medium"}
- Format: Multiple choice with options A, B, C, D
- Each question must have a clear correct answer
- Include a detailed explanation for each answer

Return ONLY valid JSON with this exact structure:
{
  "questions": [
    {
      "question_text": "Question here?",
      "option_a": "Option A",
      "option_b": "Option B",
      "option_c": "Option C",
      "option_d": "Option D",
      "correct_option": "A",
      "explanation": "Detailed explanation why this answer is correct and why others are wrong"
    }
  ]
}`;

    const result = await model.generateContent(prompt);
    const responseText = result.response.text();
    const jsonMatch = responseText.match(/\{[\s\S]*\}/);

    if (!jsonMatch) {
      return new Response(
        JSON.stringify({ error: "Failed to parse AI response" }),
        { status: 500, headers: corsHeaders }
      );
    }

    const questionData = JSON.parse(jsonMatch[0]);

    return new Response(JSON.stringify(questionData), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});