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

// Request guardrails (exported via __internals for tests).
const MAX_MESSAGES = 12;
const MAX_MESSAGE_CHARS = 4000;
const MAX_TOTAL_CHARS = 20000;
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const UPSTREAM_TIMEOUT_MS = 10_000;
const STREAM_IDLE_TIMEOUT_MS = 10_000;
// Origin lock: only the production site (and local dev) may spend the
// provider keys. A missing/unparseable/foreign Origin is rejected (403),
// so Postman/scripts/other websites cannot use this as a free AI proxy.
const ALLOWED_ORIGINS = new Set(['https://sam-scm-web.vercel.app']);
const LOCAL_HOSTNAMES = new Set(['localhost', '127.0.0.1', '[::1]', '::1']);

function isAllowedOrigin(origin) {
  if (!origin || typeof origin !== 'string') return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  try {
    const url = new URL(origin);
    return (url.protocol === 'http:' || url.protocol === 'https:')
      && LOCAL_HOSTNAMES.has(url.hostname)
      && url.origin === origin;
  } catch {
    return false;
  }
}

function getOrigin(req) {
  const h = req?.headers;
  if (!h) return '';
  return (typeof h.get === 'function' ? h.get('origin') : h.origin) || '';
}

function validateMode(raw) {
  if (raw === undefined) return { mode: 'chat' };
  if (typeof raw !== 'string' || !Object.hasOwn(SYSTEM_PROMPTS, raw)) {
    return { status: 400, error: `Unknown mode. Allowed modes: ${Object.keys(SYSTEM_PROMPTS).join(', ')}` };
  }
  return { mode: raw };
}

// fetch with a hard 10s ceiling on time-to-response-headers. The timer is
// cleared once headers arrive so a healthy token stream is not cut off;
// stalls *inside* the stream are handled by guardedSseStream below.
async function fetchWithTimeout(url, options = {}, timeoutMs = UPSTREAM_TIMEOUT_MS) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (err?.name === 'AbortError') {
      const timeout = new Error(`Upstream timed out after ${timeoutMs}ms`);
      timeout.name = 'TimeoutError';
      timeout.code = 'UPSTREAM_TIMEOUT';
      throw timeout;
    }
    throw err;
  } finally {
    clearTimeout(timer);
  }
}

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
    models: ['openai/gpt-oss-20b', 'llama-3.3-70b-versatile'],
    extraHeaders: {},
  },
  {
    name: 'cerebras',
    label: 'Cerebras',
    url: 'https://api.cerebras.ai/v1/chat/completions',
    keyPattern: /^cerebras(?:_api)?(?:_?key)?_?\d*$/i,
    modelEnv: 'CEREBRAS_MODEL',
    models: ['gpt-oss-120b', 'llama-3.3-70b'],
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
    ],
    extraHeaders: { 'X-Title': 'ORBIT SCM' },
  },
];

const GEMINI_KEY_PATTERN = /^(?:google|gemini)(?:_api)?(?:_?key)?_?\d*$/i;
const GEMINI_MODELS = ['gemini-2.5-flash', 'gemini-2.5-flash-lite'];

function sseText(text) {
  const chunk = { choices: [{ delta: { content: text } }] };
  return `data: ${JSON.stringify(chunk)}\n\ndata: [DONE]\n\n`;
}

function sseResponse(body) {
  return new Response(body, {
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' },
  });
}

// Forward an upstream SSE stream defensively: if it drops mid-sentence,
// stalls past the idle ceiling, or ends without [DONE], terminate with a
// graceful in-band error chunk + [DONE] instead of a broken stream the
// frontend cannot recover from.
function guardedSseStream(body, idleTimeoutMs = STREAM_IDLE_TIMEOUT_MS) {
  if (!body || typeof body.getReader !== 'function') return body;
  const reader = body.getReader();
  const encoder = new TextEncoder();
  const decoder = new TextDecoder();
  let tail = '';
  let finished = false;
  const finish = (controller, note) => {
    if (finished) return;
    finished = true;
    if (note) controller.enqueue(encoder.encode(sseText(note)));
    else if (!tail.includes('[DONE]')) controller.enqueue(encoder.encode('data: [DONE]\n\n'));
    controller.close();
  };
  return new ReadableStream({
    async pull(controller) {
      if (finished) return;
      let timer;
      try {
        const { done, value } = await Promise.race([
          reader.read(),
          new Promise((_, reject) => {
            timer = setTimeout(() => {
              const err = new Error('Upstream stream stalled');
              err.code = 'UPSTREAM_TIMEOUT';
              reject(err);
            }, idleTimeoutMs);
          }),
        ]);
        if (done) { finish(controller); return; }
        tail = (tail + decoder.decode(value, { stream: true })).slice(-64);
        controller.enqueue(value);
      } catch (err) {
        console.error(`[stream] upstream stream failed: ${err?.message || err}`);
        try { await reader.cancel(); } catch { /* already closed */ }
        finish(controller, '\n\n⚠️ The AI stream was interrupted. Please send that again.');
      } finally {
        clearTimeout(timer);
      }
    },
    async cancel() {
      finished = true;
      try { await reader.cancel(); } catch { /* already closed */ }
    },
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
function collectKeys(pattern, env = process.env) {
  const names = Object.keys(env)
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
    const value = env[name];
    if (!value) continue;
    for (const part of String(value).split(',')) {
      const key = cleanEnv(part);
      if (key && !keys.includes(key)) keys.push(key);
    }
  }
  return keys;
}

// Validate + sanitise client messages. Only user/assistant roles are
// accepted — a client-supplied system/developer/tool message is prompt
// injection against the server-owned system prompt, so it is rejected
// (400), not silently dropped. Size caps return 413. Extra fields on a
// message are stripped so nothing else reaches the upstream provider.
// Returns { messages } on success or { status, error } on failure.
function validateMessages(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    return { status: 400, error: 'messages must be a non-empty array' };
  }
  if (raw.length > MAX_MESSAGES) {
    return { status: 413, error: `Too many messages: max ${MAX_MESSAGES}` };
  }
  const messages = [];
  let totalChars = 0;
  for (const m of raw) {
    if (!m || typeof m !== 'object' || (m.role !== 'user' && m.role !== 'assistant')) {
      return { status: 400, error: 'Only user and assistant roles are allowed' };
    }
    if (typeof m.content !== 'string' || m.content.trim() === '') {
      return { status: 400, error: 'Each message content must be a non-empty string' };
    }
    if (m.content.length > MAX_MESSAGE_CHARS) {
      return { status: 413, error: `Message too long: max ${MAX_MESSAGE_CHARS} characters each` };
    }
    totalChars += m.content.length;
    if (totalChars > MAX_TOTAL_CHARS) {
      return { status: 413, error: `Messages too long: max ${MAX_TOTAL_CHARS} characters total` };
    }
    messages.push({ role: m.role, content: m.content });
  }
  return { messages };
}

// Per-IP fixed-window rate limit, in memory. On Vercel Edge this is
// per-isolate best effort (a cold start / another isolate resets it) —
// it blunts casual abuse of the shared provider keys, it is not a
// distributed quota. IP comes from x-forwarded-for (first entry, set by
// Vercel's proxy); x-real-ip is the fallback, then a shared bucket.
const rateLimitStore = new Map();

function getClientIp(req) {
  const header = (name) => {
    const h = req?.headers;
    if (!h) return '';
    return (typeof h.get === 'function' ? h.get(name) : h[name]) || '';
  };
  const forwarded = String(header('x-forwarded-for')).split(',')[0].trim();
  const ip = forwarded || String(header('x-real-ip')).trim() || 'unknown';
  return ip.slice(0, 128);
}

function checkRateLimit(ip, now = Date.now(), store = rateLimitStore) {
  // Opportunistic sweep so the map cannot grow without bound.
  if (store.size > 10_000) {
    for (const [key, entry] of store) {
      if (now >= entry.resetAt) store.delete(key);
    }
  }
  let entry = store.get(ip);
  if (!entry || now >= entry.resetAt) {
    entry = { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
    store.set(ip, entry);
  }
  entry.count += 1;
  const allowed = entry.count <= RATE_LIMIT_MAX;
  return {
    allowed,
    remaining: Math.max(0, RATE_LIMIT_MAX - entry.count),
    retryAfterMs: allowed ? 0 : Math.max(0, entry.resetAt - now),
  };
}

// Configured providers for GET ?status=1: names + key counts ONLY.
// Key values never leave the server.
function providerStatus(env = process.env) {
  const providers = OPENAI_PROVIDERS.map((p) => ({
    name: p.name,
    keyCount: collectKeys(p.keyPattern, env).length,
  }));
  providers.push({ name: 'gemini', keyCount: collectKeys(GEMINI_KEY_PATTERN, env).length });
  return providers.filter((p) => p.keyCount > 0);
}

function jsonResponse(payload, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...extraHeaders },
  });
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
        const upstream = await fetchWithTimeout(provider.url, {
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
          const contentType = upstream.headers?.get?.('content-type') || '';
          // Some providers answer 200 with a JSON error/completion instead
          // of SSE. Extract text if present; otherwise treat as a failure
          // and fall through to the next model/key/provider.
          if (contentType.includes('application/json')) {
            const data = await upstream.json().catch(() => null);
            const text = data?.choices?.[0]?.message?.content
              || data?.choices?.[0]?.delta?.content || '';
            if (text) return sseResponse(sseText(text));
            console.error(
              `[${provider.name}] key #${keyIndex + 1}/${keys.length} non-SSE JSON without content model=${model}`,
            );
            lastError = { status: 'non-sse', model };
            continue;
          }
          if (keyIndex > 0 || tried.length) {
            console.error(
              `[${provider.name}] key #${keyIndex + 1} succeeded after earlier failure(s)`,
            );
          }
          return sseResponse(guardedSseStream(upstream.body));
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
        lastError = { status: err?.code === 'UPSTREAM_TIMEOUT' ? 'timeout' : 'network', model };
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
        const res = await fetchWithTimeout(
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
        lastError = { status: err?.code === 'UPSTREAM_TIMEOUT' ? 'timeout' : 'network', model };
      }
    }
  }
  tried.push({ label: 'Gemini', keysTried, keysConfigured: keys.length, ...lastError });
  return null;
}

export default async function handler(req) {
  if (!isAllowedOrigin(getOrigin(req))) {
    return jsonResponse({ error: 'Forbidden origin' }, 403);
  }
  // Honest UI status: which providers actually have keys configured
  // (names + counts only, never values). Cheap, so not rate-limited.
  if (req.method === 'GET') {
    let status = null;
    try {
      status = new URL(req.url).searchParams.get('status');
    } catch { /* unparseable URL: fall through to 405 */ }
    if (status === '1') return jsonResponse({ providers: providerStatus() });
    return jsonResponse({ error: 'POST only (or GET ?status=1)' }, 405, { Allow: 'GET, POST' });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'POST only' }, 405, { Allow: 'GET, POST' });
  }
  const limit = checkRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return jsonResponse(
      { error: `Rate limit exceeded: max ${RATE_LIMIT_MAX} requests per minute` },
      429,
      { 'Retry-After': String(Math.max(1, Math.ceil(limit.retryAfterMs / 1000))) },
    );
  }
  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: 'Bad JSON' }, 400);
  }
  const validated = validateMessages(body?.messages);
  if (!validated.messages) {
    return jsonResponse({ error: validated.error }, validated.status);
  }
  const messages = validated.messages;
  const modeCheck = validateMode(body?.mode);
  if (!modeCheck.mode) return jsonResponse({ error: modeCheck.error }, modeCheck.status);
  const system = SYSTEM_PROMPTS[modeCheck.mode];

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

// Internals exported for node --test only; Vercel uses the default export
// (and `config`) above, so this does not change the deployed handler.
export const __internals = {
  validateMessages,
  validateMode,
  isAllowedOrigin,
  getOrigin,
  fetchWithTimeout,
  guardedSseStream,
  checkRateLimit,
  getClientIp,
  providerStatus,
  resetRateLimits: () => rateLimitStore.clear(),
  limits: { MAX_MESSAGES, MAX_MESSAGE_CHARS, MAX_TOTAL_CHARS, RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS, UPSTREAM_TIMEOUT_MS, STREAM_IDLE_TIMEOUT_MS },
  models: {
    groq: OPENAI_PROVIDERS.find((p) => p.name === 'groq').models,
    cerebras: OPENAI_PROVIDERS.find((p) => p.name === 'cerebras').models,
    openrouter: OPENAI_PROVIDERS.find((p) => p.name === 'openrouter').models,
    gemini: GEMINI_MODELS,
  },
};
