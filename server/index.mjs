import "dotenv/config";
import express from "express";
import cors from "cors";
import { GoogleGenAI } from "@google/genai";

const app = express();
app.use(cors());
app.use(express.json({ limit: "100kb" }));

const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

function fallbackCV(details) {
  const fields = {};
  let key = "";

  for (const line of details.split("\n")) {
    const match = line.match(
      /^(name|title|email|phone|location|website|summary|experience|education|skills|certifications):\s*(.*)$/i
    );
    if (match) {
      key = match[1].toLowerCase();
      fields[key] = match[2].trim();
    } else if (key && line.trim()) {
      fields[key] += "\n" + line.trim();
    }
  }

  const split = value =>
    (value || "").split(/[,;\n]/).map(s => s.trim()).filter(Boolean);

  return {
    name: fields.name || "",
    title: fields.title || "",
    email: fields.email || "",
    phone: fields.phone || "",
    location: fields.location || "",
    website: fields.website || "",
    summary: fields.summary || "",
    skills: split(fields.skills),
    experience: fields.experience ? [{
      role: "",
      company: "",
      dates: "",
      description: fields.experience
    }] : [],
    education: fields.education ? [{
      degree: fields.education,
      school: "",
      dates: ""
    }] : [],
    certifications: split(fields.certifications)
  };
}

app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    provider: "Gemini",
    model,
    configured: Boolean(ai)
  });
});

app.post("/api/generate", async (req, res) => {
  const details = req.body?.details;

  if (typeof details !== "string" || !details.trim()) {
    return res.status(400).json({
      error: "Enter your details first."
    });
  }

  const fallback = fallbackCV(details.slice(0, 15000));

  if (!ai) {
    return res.json({ cv: fallback, mode: "local" });
  }

  let timer;

  try {
    console.log("Generating CV with", model);

    const result = await Promise.race([
      ai.models.generateContent({
        model,
        contents: `
Create a professional, concise, ATS-friendly CV.
Use only the information supplied.
Never invent employers, qualifications, dates or achievements.
Improve grammar and wording where appropriate.
Return valid JSON only, using this structure:

{
  "name":"",
  "title":"",
  "email":"",
  "phone":"",
  "location":"",
  "website":"",
  "summary":"",
  "skills":[],
  "experience":[
    {"role":"","company":"","dates":"","description":""}
  ],
  "education":[
    {"degree":"","school":"","dates":""}
  ],
  "certifications":[],
  "sectionOrder":["summary","experience","education","skills","certifications"]
}

Use empty arrays for missing sections.
Choose sectionOrder using only these values:
summary, experience, education, skills, certifications.
For students and graduates, put education before experience.
For experienced professionals, put experience before education.
Include each section exactly once.
User information:
${details.slice(0, 15000)}
`,
        config: {
          responseMimeType: "application/json",
          maxOutputTokens: 2500,
          temperature: 0.3,
          abortSignal: AbortSignal.timeout(18000)
        }
      }),
      new Promise((_, reject) => {
        timer = setTimeout(() =>
          reject(new Error("AI timeout")), 20000);
      })
    ]);

    const cv = JSON.parse(result.text || "{}");

    if (!cv || typeof cv !== "object" || !Object.keys(cv).length) {
      throw new Error("Empty AI response");
    }

    console.log("CV generated successfully");
    return res.json({ cv, mode: "ai" });

  } catch (error) {
    console.error("AI ERROR:", error.message);
    console.log("Using local CV fallback");

    return res.json({
      cv: fallback,
      mode: "local"
    });
  } finally {
    clearTimeout(timer);
  }
});


app.post("/api/followup", async (req, res) => {
  const { field, answer, answers } = req.body || {};

  const allowed = ["experience", "education", "skills", "summary"];

  if (!ai || !allowed.includes(field) ||
      typeof answer !== "string" || !answer.trim()) {
    return res.json({ question: null });
  }

  try {
    const result = await ai.models.generateContent({
      model,
      contents: `
You are a professional CV interview assistant.
The current field is: ${field}

User answer:
${answer.slice(0, 3000)}

Previous answers:
${JSON.stringify(answers || {}).slice(0, 6000)}

Ask ONE short, useful follow-up question only if important
information is missing. Do not repeat an answered question.
Do not invent facts. Do not request sensitive information.
If the answer is sufficient, return {"question":null}.
Otherwise return {"question":"Your short question"}.
Return JSON only.
`,
      config: {
        responseMimeType: "application/json",
        maxOutputTokens: 180,
        temperature: 0.2,
        abortSignal: AbortSignal.timeout(7000)
      }
    });

    const data = JSON.parse(result.text || "{}");
    const question = typeof data.question === "string"
      ? data.question.trim().slice(0, 250) : null;

    return res.json({ question });
  } catch (error) {
    console.log("Follow-up unavailable:", error.message);
    return res.json({ question: null });
  }
});

app.listen(3002, "0.0.0.0", () => {
  console.log("CVs API running on port 3002");
  console.log("Model:", model);
});
