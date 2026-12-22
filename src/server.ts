
import "dotenv/config";

import { Agent, run } from "@openai/agents";

const apiKey = process.env.OPENAI_API_KEY?.trim();

if (!apiKey) {
  console.error("OPENAI_API_KEY is missing");
  process.exit(1);
}

process.env.OPENAI_API_KEY = apiKey;

const customerSupportAgent = new Agent({
  name: "Customer Support Agent",

  instructions: `
    You are a helpful customer support agent.
    Answer questions clearly and politely.
    Keep your answers simple and accurate.
  `,

  model: "gpt-4o-mini",
});

const result = await run(
  customerSupportAgent,
  "Hi, I need help with my order"
);

console.log(result.finalOutput);
