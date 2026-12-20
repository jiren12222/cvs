import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

const key = process.env.GEMINI_API_KEY?.trim();

if (!key) {
  console.log("ERROR: Gemini key missing");
  process.exit(1);
}

console.log("API key loaded");

try {
  const ai = new GoogleGenAI({ apiKey: key });

  const result = await ai.models.generateContent({
    model: "gemini-3.8-flash",
    contents: "Reply exactly: CVS AI CONNECTION SUCCESS"
  });

  console.log("AI RESPONSE:", result.text);
} catch (error) {
  console.log("AI ERROR:", error.message);
}
