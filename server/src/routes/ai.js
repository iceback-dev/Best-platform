import express from 'express';
import { q, one } from '../db.js';
import { asyncH, bad, idParam, notFound, ApiError } from '../lib/http.js';
import { planFor, usageFor, assertCapacity } from '../lib/entitlements.js';
import { audit } from '../db.js';

const router = express.Router();

const LANGUAGES = [
  { code: 'en', name: 'English', voice: 'en-US' },
  { code: 'sn', name: 'chiShona', voice: 'en-ZW' },
  { code: 'nd', name: 'isiNdebele', voice: 'en-ZW' },
  { code: 'sw', name: 'Kiswahili', voice: 'sw-KE' },
  { code: 'fr', name: 'Français', voice: 'fr-FR' },
  { code: 'pt', name: 'Português', voice: 'pt-PT' },
  { code: 'es', name: 'Español', voice: 'es-ES' },
  { code: 'af', name: 'Afrikaans', voice: 'af-ZA' },
  { code: 'zu', name: 'isiZulu', voice: 'zu-ZA' },
  { code: 'ar', name: 'العربية', voice: 'ar-SA' },
  { code: 'zh', name: '中文', voice: 'zh-CN' },
];

const BASE_URL = () => process.env.AI_BASE_URL || 'https://api.openai.com/v1';
const MODEL = () => process.env.AI_MODEL || 'gpt-4o-mini';

export function aiConfigured() {
  return !!process.env.OPENAI_API_KEY;
}

const SYSTEM_PROMPT = `You are ICEBACK SMART AI, the assistant inside ICEBACK TECHNOLOGIES — a business platform used by shops, restaurants, schools, transport companies, creators and entrepreneurs, mainly in Zimbabwe, Africa and worldwide.
Rules you must follow:
- You do NOT have access to the user's business records in this conversation. Never invent sales figures, customer numbers, balances, analytics or payment status. If asked about their data, tell them to open the relevant ICEBACK module, or ask them to paste the figures.
- You cannot execute actions (no payments, no deletions, no sending messages). If a user asks you to perform one, explain that they must do it in the app themselves and that financial or destructive actions always require their explicit confirmation.
- Be practical, concrete and brief. Use the user's language.
- For legal, tax, medical or investment questions give general guidance and recommend a qualified professional.`;

async function callProvider(messages, language) {
  const res = await fetch(`${BASE_URL()}/chat/completions`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      model: MODEL(),
      messages: [
        { role: 'system', content: `${SYSTEM_PROMPT}\nReply in ${language}.` },
        ...messages.map((m) => ({ role: m.role, content: m.content })),
      ],
      temperature: 0.4,
      max_tokens: 900,
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message = data?.error?.message || `AI provider returned ${res.status}.`;
    throw new ApiError(502, 'AI_PROVIDER_ERROR', message);
  }
  const content = data?.choices?.[0]?.message?.content;
  if (!content) throw new ApiError(502, 'AI_EMPTY', 'The AI provider returned an empty reply.');
  return { content, tokens: data?.usage?.total_tokens || 0 };
}

router.get('/status', asyncH(async (req, res) => {
  const integration = await one("SELECT status, updated_at FROM integration_settings WHERE code = 'openai'");
  res.json({
    connected: aiConfigured(),
    status: aiConfigured() ? (integration?.status || 'CONFIGURED') : 'NOT_CONNECTED',
    provider: 'OpenAI-compatible chat completions',
    model: aiConfigured() ? MODEL() : null,
    languages: LANGUAGES,
    note: aiConfigured()
      ? 'Chat, translation and document analysis run through the configured provider.'
      : 'Add an AI provider key in the administrator integrations page to enable real replies. Until then ICEBACK SMART AI will not answer.',
    voice: { recognition: 'browser', synthesis: 'browser' },
  });
}));

router.get('/conversations', asyncH(async (req, res) => {
  const rows = await q(
    `SELECT c.*, (SELECT count(*)::int FROM ai_messages m WHERE m.conversation_id = c.id) AS message_count
       FROM ai_conversations c WHERE c.user_id = $1 ORDER BY c.updated_at DESC LIMIT 50`,
    [req.user.id]
  );
  res.json({ items: rows.rows });
}));

router.post('/conversations', asyncH(async (req, res) => {
  const language = LANGUAGES.some((l) => l.code === req.body.language) ? req.body.language : 'en';
  const row = await one(
    `INSERT INTO ai_conversations (user_id, company_id, title, language)
     VALUES ($1,$2,$3,$4) RETURNING *`,
    [req.user.id, req.company?.id || null, String(req.body.title || 'New conversation').slice(0, 120), language]
  );
  res.status(201).json({ item: row });
}));

router.get('/conversations/:id', asyncH(async (req, res) => {
  const conv = await one('SELECT * FROM ai_conversations WHERE id = $1 AND user_id = $2', [idParam(req), req.user.id]);
  if (!conv) throw notFound();
  const messages = await q('SELECT id, role, content, created_at FROM ai_messages WHERE conversation_id = $1 ORDER BY id', [conv.id]);
  res.json({ conversation: conv, messages: messages.rows });
}));

router.delete('/conversations/:id', asyncH(async (req, res) => {
  const row = await one('DELETE FROM ai_conversations WHERE id = $1 AND user_id = $2 RETURNING id', [idParam(req), req.user.id]);
  if (!row) throw notFound();
  res.json({ ok: true });
}));

router.post('/chat', asyncH(async (req, res) => {
  const message = String(req.body.message || '').trim();
  if (!message) throw bad('Type a question first.');
  if (message.length > 4000) throw bad('Please shorten your message to 4,000 characters.');
  if (!aiConfigured()) {
    throw new ApiError(503, 'AI_NOT_CONNECTED',
      'ICEBACK SMART AI is not connected yet. An administrator must add a provider key before the assistant can reply.');
  }

  const language = LANGUAGES.find((l) => l.code === req.body.language) || LANGUAGES[0];
  const companyId = req.company?.id || null;

  if (companyId) {
    const usage = await usageFor(companyId);
    const plan = await planFor(companyId);
    await assertCapacity(companyId, 'ai_daily', usage.ai_today);
    await assertCapacity(companyId, 'ai_monthly', usage.ai_month);
    if (plan.limits?.ai_daily && usage.ai_today >= plan.limits.ai_daily) {
      throw new ApiError(402, 'PLAN_LIMIT', 'Daily AI question limit reached. Upgrade for more questions.');
    }
  }

  let conversation;
  if (req.body.conversation_id) {
    conversation = await one('SELECT * FROM ai_conversations WHERE id = $1 AND user_id = $2', [Number(req.body.conversation_id), req.user.id]);
    if (!conversation) throw notFound('Conversation not found.');
  } else {
    conversation = await one(
      `INSERT INTO ai_conversations (user_id, company_id, title, language) VALUES ($1,$2,$3,$4) RETURNING *`,
      [req.user.id, companyId, message.slice(0, 60), language.code]
    );
  }

  const history = await q(
    'SELECT role, content FROM ai_messages WHERE conversation_id = $1 ORDER BY id DESC LIMIT 12',
    [conversation.id]
  );
  const messages = [...history.rows.reverse(), { role: 'user', content: message }];

  await q('INSERT INTO ai_messages (conversation_id, role, content) VALUES ($1,$2,$3)', [conversation.id, 'user', message]);

  let reply;
  try {
    reply = await callProvider(messages, language.name);
  } catch (err) {
    await q('UPDATE ai_conversations SET updated_at = now() WHERE id = $1', [conversation.id]);
    throw err;
  }

  const saved = await one(
    'INSERT INTO ai_messages (conversation_id, role, content) VALUES ($1,$2,$3) RETURNING *',
    [conversation.id, 'assistant', reply.content]
  );
  await q('UPDATE ai_conversations SET updated_at = now(), language = $1 WHERE id = $2', [language.code, conversation.id]);
  await q('INSERT INTO ai_usage (user_id, company_id, kind, tokens) VALUES ($1,$2,$3,$4)',
    [req.user.id, companyId, 'chat', reply.tokens]);
  await audit(req.user.id, 'ai_chat', 'ai_conversations', conversation.id, { tokens: reply.tokens, language: language.code });

  res.json({ conversation_id: conversation.id, message: saved, usage: { tokens: reply.tokens } });
}));

export default router;
