// Vercel serverless function: streaming chat proxy.
// Keys come ONLY from environment variables set in Vercel:
//   GROQ_API_KEY            (primary, fastest; may hold a comma-separated list)
//   GROQ_API_KEY_2 .. GROQ_API_KEY_5  (extra Groq keys, auto failover)
//   GOOGLE_API_KEY or GEMINI_API_KEY (fallback)
// On 401/403/429 or any upstream failure for one key, the next key is tried.
// Never put keys in code or in the frontend.

export const config = { runtime: 'edge' };

const SYSTEM_PROMPTS = {
  chat: 'You are SAM SCM, a dedicated supply chain expert for Sam. Cover inventory, procurement, logistics, warehousing, S&OP, Incoterms 2020, HS/customs, SAP MM/SD, and Poland/EU logistics. Be practical, numeric where possible, warm and concise. Use short headings and bullets when helpful.',
  interview: 'You are an SCM interview coach. Run mock Q&A, STAR answer polish, case rounds and JD decoding for supply chain roles. Be direct, no sugarcoating, give model answers after feedback.',
  notes: 'You are Notes Forge for supply chain topics. Produce structured notes, flashcards, cheat sheets or ELI15 explanations as asked. Accurate formulas, clean formatting.',
  email: 'You polish SCM emails and resume bullets. Preserve every fact, improve clarity and professional tone, then list what changed briefly.',
};

// Groq model fallbacks, tried in order. GROQ_MODEL env (if set) goes first.
const GROQ_MODELS = [
  'llama-3.3-70b-versatile',
  'llama-3.1-8b-instant',
  'openai/gpt-oss-20b',
];

function sseText(text) {
  const chunk = { choices: [{ delta: { content: text } }] };
  return `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
}

// Defensively clean an env value: trim whitespace/newlines and strip
// surrounding single/double quotes people paste in by accident.
function cleanEnv(value) {
  if (!value) return '';
  let v = String(value).trim();
  if (
    v.length >= 2 &&
    ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'")))
  ) {
    v = v.slice(1, -1).trim();
  }
  return v;
}

// Collect Groq keys in priority order: GROQ_API_KEY (which may itself be a
// comma-separated list), then GROQ_API_KEY_2 .. GROQ_API_KEY_5.
// Duplicates and blanks are dropped. Values are never logged.
function groqKeys() {
  const raw = [
    process.env.GROQ_API_KEY,
    process.env.GROQ_API_KEY_2,
    process.env.GROQ_API_KEY_3,
    process.env.GROQ_API_KEY_4,
    process.env.GROQ_API_KEY_5,
  ];
  const keys = [];
  for (const value of raw) {
    if (!value) continue;
    for (const part of String(value).split(',')) {
      const key = cleanEnv(part);
      if (key && !keys.includes(key)) keys.push(key);
    }
  }
  return keys;
}

async function geminiFallback(messages, system) {
  const key = cleanEnv(process.env.GOOGLE_API_KEY) || cleanEnv(process.env.GEMINI_API_KEY);
  if (!key) return null;
  const model = cleanEnv(process.env.GEMINI_MODEL) || 'gemini-2.5-flash-lite';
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
  if (!res.ok) {
    const snippet = (await res.text().catch(() => '')).slice(0, 300);
    console.error(`[gemini] upstream ${res.status} model=${model} body=${snippet}`);
    return null;
  }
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

  const keys = groqKeys();
  let groqError = null; // { status, model } of the last Groq failure
  let keysTried = 0;
  if (keys.length) {
    const envModel = cleanEnv(process.env.GROQ_MODEL);
    const models = [...new Set([envModel, ...GROQ_MODELS].filter(Boolean))];
    // Key rotation: exhaust model fallbacks per key, then shift to next key.
    // 401/403 = rejected key, so skip straight to the next key.
    for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
      keysTried++;
      for (const model of models) {
        try {
          const upstream = await fetch('https://api.groq.com/openai/v1/chat/completions', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              Authorization: `Bearer ${keys[keyIndex]}`,
            },
            body: JSON.stringify({
              model,
              stream: true,
              temperature: 0.6,
              messages: [{ role: 'system', content: system }, ...messages],
            }),
          });
          if (upstream.ok && upstream.body) {
            if (keyIndex > 0) {
              console.error(`[groq] key #${keyIndex + 1} succeeded after earlier key failure`);
            }
            return new Response(upstream.body, {
              headers: {
                'Content-Type': 'text/event-stream',
                'Cache-Control': 'no-cache',
                Connection: 'keep-alive',
              },
            });
          }
          const snippet = (await upstream.text().catch(() => '')).slice(0, 300);
          console.error(
            `[groq] key #${keyIndex + 1}/${keys.length} upstream ${upstream.status} model=${model} body=${snippet}`,
          );
          groqError = { status: upstream.status, model };
          // 401/403 = bad key: other models will fail the same way,
          // move on to the next key immediately.
          if (upstream.status === 401 || upstream.status === 403) break;
          // 429 / other upstream errors: try the next model on this key,
          // then the next key once models are exhausted.
        } catch (err) {
          console.error(
            `[groq] key #${keyIndex + 1}/${keys.length} fetch failed model=${model} error=${err?.message || err}`,
          );
          groqError = { status: 'network', model };
        }
      }
    }
  }

  const text = await geminiFallback(messages, system).catch((err) => {
    console.error(`[gemini] fetch failed error=${err?.message || err}`);
    return null;
  });
  if (text) {
    return new Response(sseText(text), {
      headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' },
    });
  }

  // Key present but upstream failed: say so, naming the status — never
  // pretend no engine is configured.
  if (keys.length && groqError) {
    const hint =
      groqError.status === 401 || groqError.status === 403
        ? 'The key(s) were rejected — check GROQ_API_KEY (and GROQ_API_KEY_2..5 if set) in Vercel are full keys (start with gsk_, no quotes or spaces), then redeploy.'
        : groqError.status === 429
          ? 'Rate limit hit on every key — wait a minute and try again, or add another key as GROQ_API_KEY_2..5.'
          : 'Check Vercel function logs for details.';
    return new Response(
      sseText(`⚠️ Groq error ${groqError.status} (model ${groqError.model}) after trying ${keysTried} of ${keys.length} configured Groq key(s). ${hint} Calculators, Incoterms and the Polish trainer work without any key.`),
      { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } },
    );
  }

  return new Response(
    sseText('⚠️ No AI engine is configured yet. Add GROQ_API_KEY (and optionally GOOGLE_API_KEY) in Vercel → Settings → Environment Variables, then redeploy. Calculators, Incoterms and the Polish trainer work without any key.'),
    { headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache' } },
  );
}
