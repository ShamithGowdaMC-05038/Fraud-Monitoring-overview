import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifyRiskScore,
  evaluateTransactionRules,
  mergeHybridAnalysis,
  validateTransactionInput,
} from './fraudEngine';
import { createSyntheticDemoTransactions } from '../data/syntheticTransactions';
import { computeDashboardStats, filterAndSortTransactions } from './analytics';
import type { TransactionInput } from '../types/fraud';

test('classifyRiskScore maps prototype risk bands accurately', () => {
  assert.equal(classifyRiskScore(0), 'LOW');
  assert.equal(classifyRiskScore(29), 'LOW');
  assert.equal(classifyRiskScore(30), 'MEDIUM');
  assert.equal(classifyRiskScore(69), 'MEDIUM');
  assert.equal(classifyRiskScore(70), 'HIGH');
  assert.equal(classifyRiskScore(100), 'HIGH');
});

test('does NOT automatically classify routine large corporate transactions as fraud', () => {
  const routineLargeWire: TransactionInput = {
    transactionId: 'TXN-TEST-CORP-1',
    amount: 18500,
    senderId: 'ACC-CORP-100',
    receiverId: 'SUPPLIER-VERIFIED-MFG',
    transactionType: 'Wire Transfer',
    location: 'Boston, USA',
    timestamp: '2026-12-07T11:00:00Z',
    deviceInfo: 'Corporate Workstation · Verified MFA',
    previousTransactionInfo: 'Recurring regular supplier wire $18,000 monthly; verified vendor; consistent with history',
  };

  const result = evaluateTransactionRules(routineLargeWire, []);
  assert.equal(result.riskLevel, 'LOW');
  assert.ok(result.ruleScore <= 29, `Expected LOW score <= 29, got ${result.ruleScore}`);
});

test('flags high-risk convergence of amount spike, unfamiliar location, VPN device, and late night', () => {
  const suspiciousTx: TransactionInput = {
    transactionId: 'TXN-TEST-HIGH-1',
    amount: 15000,
    senderId: 'ACC-RETAIL-99',
    receiverId: 'EXT-OFFSHORE-991',
    transactionType: 'International Transfer',
    location: 'Lagos, Nigeria',
    timestamp: '2026-12-07T02:30:00Z',
    deviceInfo: 'Unrecognized Linux Browser · VPN Proxy',
    previousTransactionInfo: 'Domestic only user based in Chicago; average spend $200; first international transfer',
  };

  const result = evaluateTransactionRules(suspiciousTx, []);
  assert.equal(result.riskLevel, 'HIGH');
  assert.ok(result.ruleScore >= 70, `Expected HIGH score >= 70, got ${result.ruleScore}`);
  assert.ok(result.signals.length >= 3);
});

test('mergeHybridAnalysis gracefully retains rule-based analysis when AI payload is null', () => {
  const tx: TransactionInput = {
    transactionId: 'TXN-TEST-FALLBACK',
    amount: 6400,
    senderId: 'ACC-550',
    receiverId: 'CRYPTO-EX-9',
    transactionType: 'Crypto Exchange',
    location: 'Bucharest, Romania',
    timestamp: '2026-12-07T03:00:00Z',
    deviceInfo: 'Headless Chrome · Unrecognized Device',
    previousTransactionInfo: 'Average spend $150 in Austin; never used crypto; domestic only',
  };

  const ruleResult = evaluateTransactionRules(tx, []);
  const fallback = mergeHybridAnalysis(tx, ruleResult, null, 'Gemini API timeout');

  assert.equal(fallback.analysisSource, 'rule-based-fallback');
  assert.equal(fallback.riskScore, ruleResult.ruleScore);
  assert.equal(fallback.riskLevel, ruleResult.riskLevel);
  assert.equal(fallback.aiError, 'Gemini API timeout');
  assert.ok(fallback.suspiciousIndicators.length > 0);
});

test('validateTransactionInput catches missing required fields and negative amounts', () => {
  const errors = validateTransactionInput({
    transactionId: '',
    amount: -50,
    senderId: '',
    receiverId: 'MERCH-1',
    transactionType: 'Card Purchase',
    location: '',
    timestamp: 'not-a-date',
    deviceInfo: '',
    previousTransactionInfo: '',
  });

  assert.ok(errors.transactionId);
  assert.ok(errors.amount);
  assert.ok(errors.senderId);
  assert.ok(errors.location);
  assert.ok(errors.timestamp);
  assert.ok(errors.deviceInfo);
  assert.ok(errors.previousTransactionInfo);
});

test('synthetic dataset includes at least 30 transactions spanning LOW, MEDIUM, and HIGH risk', () => {
  const demo = createSyntheticDemoTransactions();
  assert.ok(demo.length >= 30, `Expected >= 30 synthetic rows, got ${demo.length}`);
  const stats = computeDashboardStats(demo);
  assert.ok(stats.safeTransactions >= 10, 'Expected legitimate transactions');
  assert.ok(stats.highRiskTransactions >= 5, 'Expected high-risk alerts');
  assert.ok(stats.mediumRiskTransactions >= 3, 'Expected medium-risk alerts');
  assert.equal(stats.totalTransactions, demo.length);

  const sortedHighAmount = filterAndSortTransactions(demo, {
    search: '',
    transactionType: 'ALL',
    riskLevel: 'ALL',
    sortBy: 'amount',
    sortDir: 'desc',
  });
  assert.ok(sortedHighAmount[0].amount >= sortedHighAmount[sortedHighAmount.length - 1].amount);
});
