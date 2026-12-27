// Vercel serverless function: streaming chat proxy with provider chain.
// Keys come ONLY from environment variables set in Vercel. All optional;
// a provider with no keys is skipped. Chain order:
//   1. Groq       GROQ_API_KEY[_]2..5 / GROQ_API_KEY_2..5 (primary)
//   2. Cerebras   CEREBRAS_API_KEY[_]2..3
//   3. OpenRouter OPENROUTER_API_KEY[_]2..3 / OPENROUTER_1..3 (free)
//   4. Gemini     GOOGLE_API_KEY[_]2..5 / GEMINI_API_KEY[_]2..5 /
//                 Gemini_API1..5 / GEMINI_API1..5
// Env names are matched case-insensitively by pattern, so variants like
// GROQ_API_KEY2, OPENROUTER_1 and Gemini_API1 all work.
// Any key may hold a comma-separated list. On 401/403/429 or any upstream
// failure for one key, the next key — then the next provider — is tried.
// Never put keys in code or in the frontend.

export const config = { runtime: 'edge' };

const SYSTEM_PROMPTS = {
  chat: 'You are ORBIT SCM, a dedicated supply chain expert. Cover planning, sourcing, manufacturing, logistics, warehousing, returns, S&OP/IBP, Incoterms 2020, HS/customs, SAP MM/SD/PP/QM, sustainability and global trade. Be practical, numeric where possible, warm and concise. Use short headings and bullets when helpful.',
  interview: 'You are an SCM interview coach. Run mock Q&A, STAR answer polish, case rounds and JD decoding for supply chain roles. Be direct, no sugarcoating, give model answers after feedback.',
  notes: 'You are Notes Forge for supply chain topics. Produce structured notes, flashcards, cheat sheets or ELI15 explanations as asked. Accurate formulas, clean formatting.',
  email: 'You polish SCM emails and resume bullets. Preserve every fact, improve clarity and professional tone, then list what changed briefly.',
};

// OpenAI-compatible providers, tried in order after Groq's own loop.
// Model fallbacks per provider; <PROVIDER>_MODEL env (if set) goes first.
const OPENAI_PROVIDERS = [
  {
    name: 'groq',
    label: 'Groq',
    url: 'https://api.groq.com/openai/v1/chat/completions',
    keyPattern: /^groq(?:_api)?(?:_?key)?_?\d*$/i,
    modelEnv: 'GROQ_MODEL',
    models: ['llama-3.3-70b-versatile', 'llama-3.1-8b-instant', 'openai/gpt-oss-20b'],
    extraHeaders: {},
  },
  {
    name: 'cerebras',
    label: 'Cerebras',
    url: 'https://api.cerebras.ai/v1/chat/completions',
    keyPattern: /^cerebras(?:_api)?(?:_?key)?_?\d*$/i,
    modelEnv: 'CEREBRAS_MODEL',
    models: ['llama-3.3-70b', 'llama3.1-8b'],
    extraHeaders: {},
  },
  {
    name: 'openrouter',
    label: 'OpenRouter',
    url: 'https://openrouter.ai/api/v1/chat/completions',
    keyPattern: /^openrouter(?:_api)?(?:_?key)?_?\d*$/i,
    modelEnv: 'OPENROUTER_MODEL',
    models: [
      'meta-llama/llama-3.3-70b-instruct:free',
      'meta-llama/llama-3.1-8b-instruct:free',
      // Free Chinese models via OpenRouter (no card / CN number needed).
      'deepseek/deepseek-chat-v3-0324:free',
      'deepseek/deepseek-r1:free',
      'qwen/qwen3-235b-a22b:free',
      'google/gemini-2.0-flash-exp:free',
    ],
    extraHeaders: { 'X-Title': 'ORBIT SCM' },
  },
];

const GEMINI_KEY_PATTERN = /^(?:google|gemini)(?:_api)?(?:_?key)?_?\d*$/i;
const GEMINI_MODELS = ['gemini-2.5-flash-lite', 'gemini-2.5-flash', 'gemini-2.0-flash-lite'];

function sseText(text) {
  const chunk = { choices: [{ delta: { content: text } }] };
  return `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
}

function sseResponse(body) {
  return new Response(body, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' },
  });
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

// Collect keys by scanning process.env names matching a provider pattern
// (case-insensitive), so aliases Sam actually used — GROQ_API_KEY2,
// OPENROUTER_1, Gemini_API1 — work alongside canonical GROQ_API_KEY_2 etc.
// Ordered by numeric suffix (unnumbered = 1), then name. Each value may
// itself be a comma-separated list. Duplicates/blanks dropped, never logged.
// Model-override vars (GROQ_MODEL, GEMINI_MODEL, ...) never match.
function collectKeys(pattern) {
  const names = Object.keys(process.env)
    .filter((name) => pattern.test(name))
    .sort((a, b) => {
      const num = (n) => {
        const m = n.match(/(\d+)$/);
        return m ? parseInt(m[1], 10) : 1;
      };
      return num(a) - num(b) || a.localeCompare(b);
    });
  const keys = [];
  for (const name of names) {
    const value = process.env[name];
    if (!value) continue;
    for (const part of String(value).split(',')) {
      const key = cleanEnv(part);
      if (key && !keys.includes(key)) keys.push(key);
    }
  }
  return keys;
}

// Try one OpenAI-compatible provider across all its keys and models.
// Returns a streaming Response on success, or null (recording the failure
// in `tried`) so the chain can move to the next provider.
async function tryOpenAIProvider(provider, messages, system, tried) {
  const keys = collectKeys(provider.keyPattern);
  if (!keys.length) return null;
  const envModel = cleanEnv(process.env[provider.modelEnv]);
  const models = [...new Set([envModel, ...provider.models].filter(Boolean))];
  let lastError = null;
  let keysTried = 0;
  // Key rotation: exhaust model fallbacks per key, then shift to next key.
  // 401/403 = rejected key, so skip straight to the next key.
  for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
    keysTried++;
    for (const model of models) {
      try {
        const upstream = await fetch(provider.url, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${keys[keyIndex]}`,
            ...provider.extraHeaders,
          },
          body: JSON.stringify({
            model,
            stream: true,
            temperature: 0.6,
            messages: [{ role: 'system', content: system }, ...messages],
          }),
        });
        if (upstream.ok && upstream.body) {
          if (keyIndex > 0 || tried.length) {
            console.error(
              `[${provider.name}] key #${keyIndex + 1} succeeded after earlier failure(s)`,
            );
          }
          return sseResponse(upstream.body);
        }
        const snippet = (await upstream.text().catch(() => '')).slice(0, 300);
        console.error(
          `[${provider.name}] key #${keyIndex + 1}/${keys.length} upstream ${upstream.status} model=${model} body=${snippet}`,
        );
        lastError = { status: upstream.status, model };
        if (upstream.status === 401 || upstream.status === 403) break;
        // 429 / other: next model on this key, then next key.
      } catch (err) {
        console.error(
          `[${provider.name}] key #${keyIndex + 1}/${keys.length} fetch failed model=${model} error=${err?.message || err}`,
        );
        lastError = { status: 'network', model };
      }
    }
  }
  tried.push({ label: provider.label, keysTried, keysConfigured: keys.length, ...lastError });
  return null;
}

// Gemini last: rotate GOOGLE/GEMINI key aliases (incl. Gemini_API1..5).
// Non-streaming generateContent, wrapped as one SSE chunk.
async function tryGemini(messages, system, tried) {
  const keys = collectKeys(GEMINI_KEY_PATTERN);
  if (!keys.length) return null;
  const envModel = cleanEnv(process.env.GEMINI_MODEL);
  const models = [...new Set([envModel, ...GEMINI_MODELS].filter(Boolean))];
  const contents = messages.map((m) => ({
    role: m.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: m.content }],
  }));
  let lastError = null;
  let keysTried = 0;
  for (let keyIndex = 0; keyIndex < keys.length; keyIndex++) {
    keysTried++;
    for (const model of models) {
      try {
        const res = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${keys[keyIndex]}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: system }] },
              contents,
            }),
          },
        );
        if (res.ok) {
          const data = await res.json();
          const text =
            data?.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('') || '';
          if (text) {
            if (keyIndex > 0 || tried.length) {
              console.error(`[gemini] key #${keyIndex + 1} succeeded after earlier failure(s)`);
            }
            return sseResponse(sseText(text));
          }
          lastError = { status: 'empty', model };
          continue;
        }
        const snippet = (await res.text().catch(() => '')).slice(0, 300);
        console.error(
          `[gemini] key #${keyIndex + 1}/${keys.length} upstream ${res.status} model=${model} body=${snippet}`,
        );
        lastError = { status: res.status, model };
        // 400/401/403 = bad key, 429 = this key's quota: next key either way
        // (models share the key's quota bucket per model, but rotating keys
        // is faster than exhausting models on a dead/limited key).
        if ([400, 401, 403, 429].includes(res.status)) break;
      } catch (err) {
        console.error(
          `[gemini] key #${keyIndex + 1}/${keys.length} fetch failed model=${model} error=${err?.message || err}`,
        );
        lastError = { status: 'network', model };
      }
    }
  }
  tried.push({ label: 'Gemini', keysTried, keysConfigured: keys.length, ...lastError });
  return null;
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

  const tried = []; // providers that were configured but failed
  for (const provider of OPENAI_PROVIDERS) {
    const res = await tryOpenAIProvider(provider, messages, system, tried);
    if (res) return res;
  }
  const geminiRes = await tryGemini(messages, system, tried);
  if (geminiRes) return geminiRes;

  // Nothing configured at all.
  if (!tried.length) {
    return sseResponse(
      sseText('⚠️ No AI engine is configured yet. Add GROQ_API_KEY (or CEREBRAS_API_KEY / OPENROUTER_API_KEY / GOOGLE_API_KEY) in Vercel → Settings → Environment Variables, then redeploy. All 23 modules and calculators work without any key.'),
    );
  }

  // Configured providers all failed: list exactly what was tried.
  const summary = tried
    .map((t) => `${t.label}: error ${t.status} (model ${t.model}, ${t.keysTried}/${t.keysConfigured} key(s) tried)`)
    .join('; ');
  const allRateLimited = tried.every((t) => t.status === 429);
  const hint = allRateLimited
    ? 'Every configured key is rate-limited — wait a minute and try again, or add more keys (GROQ_API_KEY_2..5, CEREBRAS_API_KEY, OPENROUTER_API_KEY, GOOGLE_API_KEY_2..5).'
    : 'Check the keys in Vercel are full keys with no quotes or spaces, and see Vercel function logs for details.';
  return sseResponse(
    sseText(`⚠️ All configured AI providers failed. Tried — ${summary}. ${hint} All 23 modules and calculators work without any key.`),
  );
}
