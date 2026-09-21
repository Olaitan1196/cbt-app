import { GoogleGenerativeAI } from "https://esm.sh/@google/generative-ai";

const genAI = new GoogleGenerativeAI(Deno.env.get("GEMINI_API_KEY")!);

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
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
    const { questionText, options, correctAnswer, studentAnswer } =
      await req.json();

    if (!questionText || !correctAnswer) {
      return new Response(
        JSON.stringify({ error: "Missing required fields" }),
        { status: 400, headers: corsHeaders }
      );
    }

    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash" });

    const prompt = studentAnswer
      ? `You are a patient Nigerian tutor explaining exam questions to secondary school students.

A student got this question wrong:

QUESTION: ${questionText}

OPTIONS:
A. ${options?.A || ""}
B. ${options?.B || ""}
C. ${options?.C || ""}
D. ${options?.D || ""}

CORRECT ANSWER: ${correctAnswer}
STUDENT'S ANSWER: ${studentAnswer}

Provide a clear, simple explanation in plain English that:
1. Explains why the correct answer is right
2. Explains why the student's answer was wrong
3. Provides a related concept they might have missed
4. Gives a similar example to help them understand

Keep it SHORT and easy to understand. Use simple words.`
      : `You are a patient Nigerian tutor explaining exam questions to secondary school students.

QUESTION: ${questionText}

OPTIONS:
A. ${options?.A || ""}
B. ${options?.B || ""}
C. ${options?.C || ""}
D. ${options?.D || ""}

CORRECT ANSWER: ${correctAnswer}

Provide a clear, simple explanation in plain English that:
1. Explains why the correct answer is right
2. Briefly explains why each other option is wrong
3. Uses a related example if it helps understanding

Keep it SHORT and easy to understand. Use simple words. This will be stored
permanently as the official explanation for this question, so do not
reference any particular student's answer.`;

    const result = await model.generateContent(prompt);
    const explanation = result.response.text();

    return new Response(
      JSON.stringify({ explanation }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      status: 500,
      headers: corsHeaders,
    });
  }
});