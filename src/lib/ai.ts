import { GoogleGenAI } from "@google/genai";
import Groq from "groq-sdk";

export interface DualLLMResult {
  text: string;
  provider: "gemini" | "groq";
}

// Calls Gemini 2.5 Flash first and automatically falls back to Groq Llama 3.3 70B on errors or 429 limits
export async function generateJsonWithFallback(
  systemPrompt: string,
  userPrompt: string
): Promise<DualLLMResult> {
  try {
    const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY! });
    const res = await ai.models.generateContent({
      model: "gemini-2.5-flash",
      contents: userPrompt,
      config: {
        systemInstruction: systemPrompt,
        responseMimeType: "application/json",
        temperature: 0.1,
      },
    });
    const text = res.text?.trim();
    if (!text) throw new Error("Empty Gemini response");
    return { text, provider: "gemini" };
  } catch (err) {
    console.warn("Gemini failed, switching to Groq fallback:", err);
    if (!process.env.GROQ_API_KEY) throw err;

    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
    const res = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      temperature: 0.1,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
    });
    const text = res.choices[0]?.message?.content?.trim();
    if (!text) throw new Error("Empty Groq response");
    return { text, provider: "groq" };
  }
}
