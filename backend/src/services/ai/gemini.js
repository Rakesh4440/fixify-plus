/**
 * Minimal Google Gemini REST client (no SDK needed).
 * The API key lives only on the server — it is never shipped to the browser.
 *
 * Env:
 *   GEMINI_API_KEY  – required to enable AI (get one free at https://aistudio.google.com/apikey)
 *   GEMINI_MODEL    – optional, defaults to gemini-3.5-flash-lite (stable, has a free tier)
 */
const API_ROOT = 'https://generativelanguage.googleapis.com/v1beta/models';
const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const TIMEOUT_MS = Number(process.env.AI_TIMEOUT_MS || 25000);

export class AIError extends Error {
  constructor(message, status = 502) {
    super(message);
    this.name = 'AIError';
    this.status = status;
  }
}

export function isAIEnabled() {
  return Boolean(process.env.GEMINI_API_KEY);
}

export function getModelName() {
  return process.env.GEMINI_MODEL || DEFAULT_MODEL;
}

function toContents(messages) {
  return messages
    .filter((m) => m && m.content)
    .map((m) => ({
      role: m.role === 'assistant' || m.role === 'model' ? 'model' : 'user',
      parts: [{ text: String(m.content) }]
    }));
}

async function callGemini({ system, messages, temperature = 0.4, json = false }) {
  if (!isAIEnabled()) throw new AIError('AI is not configured', 503);

  const body = {
    contents: toContents(messages),
    generationConfig: {
      temperature,
      ...(json ? { responseMimeType: 'application/json' } : {})
    }
  };
  if (system) body.systemInstruction = { parts: [{ text: system }] };

  let response;
  try {
    response = await fetch(`${API_ROOT}/${encodeURIComponent(getModelName())}:generateContent`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': process.env.GEMINI_API_KEY
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
  } catch (err) {
    throw new AIError(err?.name === 'TimeoutError' ? 'AI request timed out' : 'Could not reach the AI service');
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const apiMessage = data?.error?.message || response.statusText;
    console.error('[ai] Gemini error', response.status, apiMessage);
    if (response.status === 429) throw new AIError('AI is busy right now (quota reached). Please try again in a minute.', 429);
    throw new AIError('The AI service returned an error');
  }

  const parts = data?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .filter((part) => !part.thought && typeof part.text === 'string')
    .map((part) => part.text)
    .join('')
    .trim();

  if (!text) {
    const reason = data?.promptFeedback?.blockReason || data?.candidates?.[0]?.finishReason || 'empty';
    throw new AIError(`AI returned no answer (${reason})`);
  }

  return text;
}

export function parseJSON(text) {
  const cleaned = String(text)
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim();
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new AIError('AI returned malformed data');
  }
}

export async function generateText({ system, prompt, messages, temperature }) {
  return callGemini({ system, messages: messages || [{ role: 'user', content: prompt }], temperature });
}

export async function generateJSON({ system, prompt, messages, temperature = 0.2 }) {
  const text = await callGemini({
    system,
    messages: messages || [{ role: 'user', content: prompt }],
    temperature,
    json: true
  });
  return parseJSON(text);
}
