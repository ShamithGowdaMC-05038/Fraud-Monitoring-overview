import test from 'node:test';
import assert from 'node:assert/strict';
import { formatHashRoute, parseHashRoute, sanitizeStoredTransactions } from './storage';

test('parseHashRoute handles standard and malformed GitHub Pages hash paths', () => {
  assert.equal(parseHashRoute(''), 'dashboard');
  assert.equal(parseHashRoute('#/dashboard'), 'dashboard');
  assert.equal(parseHashRoute('#/alerts'), 'alerts');
  assert.equal(parseHashRoute('#analyze?preset=1'), 'analyze');
  assert.equal(parseHashRoute('#/reports'), 'reports');
  assert.equal(parseHashRoute('#/unknown-route'), 'dashboard');
  assert.equal(formatHashRoute('history'), '#/history');
});

test('sanitizeStoredTransactions drops invalid entries and normalizes partial records safely', () => {
  assert.equal(sanitizeStoredTransactions('not-an-array'), null);

  const sanitized = sanitizeStoredTransactions([
    null,
    { transactionId: '', amount: 100 },
    { transactionId: 'TXN-BAD-AMT', amount: -5 },
    {
      transactionId: 'TXN-PARTIAL-1',
      amount: 420.5,
      riskScore: 78,
    },
  ]);

  assert.ok(sanitized !== null);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].transactionId, 'TXN-PARTIAL-1');
  assert.equal(sanitized[0].riskLevel, 'HIGH');
  assert.ok(Array.isArray(sanitized[0].ruleSignals));
  assert.ok(Array.isArray(sanitized[0].suspiciousIndicators));
  assert.ok(Array.isArray(sanitized[0].recommendedSteps));
});
