// Vercel serverless function: streaming chat proxy.
// Keys come ONLY from environment variables set in Vercel:
//   GROQ_API_KEY            (primary, fastest)
//   GOOGLE_API_KEY or GEMINI_API_KEY (fallback)
// Never put keys in code or in the frontend.

export const config = { runtime: 'edge' };

const SYSTEM_PROMPTS = {
  chat: 'You are SAM SCM, a dedicated supply chain expert for Sam. Cover inventory, procurement, logistics, warehousing, S&OP, Incoterms 2020, HS/customs, SAP MM/SD, and Poland/EU logistics. Be practical, numeric where possible, warm and concise. Use short headings and bullets when helpful.',
  interview: 'You are an SCM interview coach. Run mock Q&A, STAR answer polish, case rounds and JD decoding for supply chain roles. Be direct, no sugarcoating, give model answers after feedback.',
  notes: 'You are Notes Forge for supply chain topics. Produce structured notes, flashcards, cheat sheets or ELI15 explanations as asked. Accurate formulas, clean formatting.',
  email: 'You polish SCM emails and resume bullets. Preserve every fact, improve clarity and professional tone, then list what changed briefly.',
};

function sseText(text) {
  const chunk = { choices: [{ delta: { content: text } }] };
  return `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
}

async function geminiFallback(messages, system) {
  const key = process.env.GOOGLE_API_KEY || process.env.GEMINI_API_KEY;
  if (!key) return null;
  const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents,
      }),
    },
  );
  if (!res.ok) return null;
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
  return text || null;
}

export default async function handler(req) {
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'POST only' }), { status: 405 });
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: 'Bad JSON' }), { status: 400 });
  }
  const messages = Array.isArray(body.messages) ? body.messages.slice(-12) : [];
  const mode = body.mode || 'chat';
  const system = SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.chat;

  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${groqKey}`,
        },
        body: JSON.stringify({
          model: process.env.GROQ_MODEL || 'llama-3.1-8b-instant',
          stream: true,
          temperature: 0.6,
          messages: [{ role: 'system', content: system }, ...messages],
        }),
      });
      if (upstream.ok && upstream.body) {
        return new Response(upstream.body, {
          headers: {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            Connection: 'keep-alive',
          },
        });
      }
    } catch {
      // fall through to Gemini
    }
  }

  const text = await geminiFallback(messages, system).catch(() => null);
  if (text) {
    return new Response(sseText(text), {
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
    });
  }

  return new Response(
    sseText('⚠️ No AI engine is configured yet. Add GROQ_API_KEY (and optionally GOOGLE_API_KEY) in Vercel → Settings → Environment Variables, then redeploy. Calculators, Incoterms and the Polish trainer work without any key.'),
    { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } },
  );
}
