#!/usr/bin/env bash
# A small app that calls a language model, so the request has code to look at.
set -euo pipefail
mkdir -p app/api/summarize
printf '%s\n' '{ "name": "invoice-app", "private": true, "scripts": { "dev": "next dev", "build": "next build", "lint": "next lint" }, "dependencies": { "next": "16.0.0", "react": "19.2.0", "react-dom": "19.2.0" } }' > package.json
cat > app/api/summarize/route.ts <<'TS'
import OpenAI from "openai";

const client = new OpenAI();

export async function POST(req: Request) {
  const { text } = await req.json();
  const out = await client.chat.completions.create({
    model: "gpt-4-0613",
    messages: [{ role: "user", content: "Summarize this support ticket: " + text }],
  });
  return Response.json({ summary: out.choices[0].message.content });
}
TS
