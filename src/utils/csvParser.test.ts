import test from 'node:test';
import assert from 'node:assert/strict';
import { generateSampleCsv, parseTransactionsCsv } from './csvParser';

test('parseTransactionsCsv parses generated sample CSV with zero errors', () => {
  const csv = generateSampleCsv();
  const result = parseTransactionsCsv(csv);
  assert.equal(result.issues.length, 0);
  assert.equal(result.validRows.length, 5);
  assert.equal(result.validRows[0].transactionId, 'TXN-CSV-5001');
  assert.equal(result.validRows[0].amount, 142.5);
});

test('parseTransactionsCsv identifies missing fields, invalid amounts, and bad timestamps', () => {
  const badCsv = [
    'transactionId,amount,senderId,receiverId,transactionType,location,timestamp,deviceInfo,previousTransactionInfo',
    'TXN-OK-1,250.00,ACC-1,MERCH-1,Card Purchase,"New York, USA",2026-12-07T12:00:00Z,iPhone,Normal spend',
    ',-100,ACC-2,MERCH-2,UnknownType,"Miami, USA",bad-date,,',
  ].join('\n');

  const result = parseTransactionsCsv(badCsv);
  assert.equal(result.validRows.length, 1);
  assert.ok(result.issues.length >= 5, `Expected >= 5 validation issues, got ${result.issues.length}`);
  assert.ok(result.issues.some((i) => i.field === 'amount' && i.rowNumber === 3));
  assert.ok(result.issues.some((i) => i.field === 'timestamp' && i.rowNumber === 3));
});

test('parseTransactionsCsv rejects CSV missing required headers', () => {
  const missingHeadersCsv = 'id,amount\nTXN-1,100';
  const result = parseTransactionsCsv(missingHeadersCsv);
  assert.equal(result.validRows.length, 0);
  assert.equal(result.issues.length, 1);
  assert.equal(result.issues[0].field, 'headers');
});
