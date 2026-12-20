require("dotenv").config({
  path: process.env.HOME + "/relay/server/.env"
});

const OpenAI = require("openai");

async function test() {
  try {
    if (!process.env.OPENAI_API_KEY) {
      throw new Error("OpenAI API key not found");
    }

    const client = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
      timeout: 30000,
      maxRetries: 1
    });

    const result = await client.responses.create({
      model: "gpt-4.1-mini",
      input: "Reply with exactly: CVS AI CONNECTION SUCCESS"
    });

    console.log("\nAI RESPONSE:", result.output_text);
  } catch (error) {
    console.error("\nAI ERROR:", error.message);
  }
}

test();
