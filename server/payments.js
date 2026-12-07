'use strict';
const crypto = require('node:crypto');
const { db } = require('./db');

const PREFIX = { subscription: 'SUB', ad: 'AD', verification: 'VER', order: 'ORD' };

/** Payment providers are only reported connected when real credentials are configured. */
function providersStatus() {
  const stripeKey = Boolean(process.env.STRIPE_SECRET_KEY);
  return [
    {
      code: 'manual', name: 'Manual payment reference', connected: true, mode: 'manual',
      note: 'Pay by EcoCash, OneMoney or bank transfer using your reference, then an ICEBACK administrator confirms it. No gateway is connected and no money is taken automatically.',
    },
    {
      code: 'stripe', name: 'Stripe card payments', connected: stripeKey, mode: 'gateway',
      note: stripeKey
        ? 'Stripe credentials are configured on the server.'
        : 'NOT CONNECTED — no Stripe secret key is configured, so cards cannot be charged yet.',
    },
    {
      code: 'ecocash', name: 'EcoCash API', connected: false, mode: 'gateway',
      note: 'NOT CONNECTED — merchant verification is required before the EcoCash API can be used.',
    },
    {
      code: 'onemoney', name: 'OneMoney API', connected: false, mode: 'gateway',
      note: 'NOT CONNECTED — merchant verification is required before the OneMoney API can be used.',
    },
  ];
}

function nextReference(kind) {
  const prefix = PREFIX[kind] || 'PAY';
  return `IBK-${prefix}-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
}

/**
 * Creates a real payment record in a pending state. Nothing is marked paid here:
 * only a verified gateway callback or an administrator confirmation can confirm it.
 */
function createPayment({ userId, kind, amount, entity, entityId, method = 'manual', note }) {
  const reference = nextReference(kind);
  const id = Number(
    db
      .prepare('INSERT INTO payments (user_id, kind, reference, amount, method, status, provider, entity, entity_id, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(userId, kind, reference, Math.round(Number(amount) * 100) / 100, method, 'pending', method === 'manual' ? 'manual' : method, entity || null, entityId || null, note || null)
      .lastInsertRowid
  );
  return { id, reference, amount: Math.round(Number(amount) * 100) / 100, status: 'pending' };
}

function paymentDto(p) {
  return {
    id: p.id, kind: p.kind, reference: p.reference, amount: p.amount, currency: p.currency,
    method: p.method, status: p.status, provider: p.provider, note: p.note,
    entity: p.entity, entityId: p.entity_id, createdAt: p.created_at, confirmedAt: p.confirmed_at,
  };
}

module.exports = { providersStatus, createPayment, paymentDto };
