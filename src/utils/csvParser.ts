import type { CsvParseResult, CsvValidationIssue, TransactionInput, TransactionType } from '../types/fraud';
import { TRANSACTION_TYPES } from './fraudEngine';

const REQUIRED_COLUMNS = [
  'transactionId',
  'amount',
  'senderId',
  'receiverId',
  'transactionType',
  'location',
  'timestamp',
  'deviceInfo',
  'previousTransactionInfo',
] as const;

const HEADER_ALIASES: Record<string, (typeof REQUIRED_COLUMNS)[number]> = {
  transactionid: 'transactionId',
  transaction_id: 'transactionId',
  id: 'transactionId',
  txid: 'transactionId',
  amount: 'amount',
  amount_usd: 'amount',
  senderid: 'senderId',
  sender_id: 'senderId',
  sender: 'senderId',
  receiverid: 'receiverId',
  receiver_id: 'receiverId',
  receiver: 'receiverId',
  transactiontype: 'transactionType',
  transaction_type: 'transactionType',
  type: 'transactionType',
  location: 'location',
  timestamp: 'timestamp',
  transactiontime: 'timestamp',
  transaction_time: 'timestamp',
  date: 'timestamp',
  datetime: 'timestamp',
  deviceinfo: 'deviceInfo',
  device_info: 'deviceInfo',
  device: 'deviceInfo',
  previoustransactioninfo: 'previousTransactionInfo',
  previous_transaction_info: 'previousTransactionInfo',
  previous_info: 'previousTransactionInfo',
  history: 'previousTransactionInfo',
};

/**
 * Parses a single CSV line respecting RFC 4180 double-quoted values and escaped quotes.
 */
export function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      cells.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function normalizeTransactionType(raw: string): TransactionType | null {
  const lower = raw.trim().toLowerCase();
  const exact = TRANSACTION_TYPES.find((t) => t.toLowerCase() === lower);
  if (exact) return exact;

  if (lower.includes('wire')) return 'Wire Transfer';
  if (lower.includes('ach')) return 'ACH Transfer';
  if (lower.includes('p2p') || lower.includes('peer')) return 'P2P Transfer';
  if (lower.includes('atm') || lower.includes('cash')) return 'ATM Withdrawal';
  if (lower.includes('crypto')) return 'Crypto Exchange';
  if (lower.includes('international') || lower.includes('intl')) return 'International Transfer';
  if (lower.includes('online')) return 'Online Payment';
  if (lower.includes('card') || lower.includes('pos') || lower.includes('purchase')) return 'Card Purchase';
  return null;
}

export function parseTransactionsCsv(csvText: string): CsvParseResult {
  const issues: CsvValidationIssue[] = [];
  const validRows: TransactionInput[] = [];

  const rawLines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .filter((l) => l.trim().length > 0);

  if (rawLines.length < 2) {
    issues.push({
      rowNumber: 1,
      field: 'file',
      message: 'CSV file must contain a header row and at least one transaction data row.',
    });
    return { validRows: [], issues, totalRowsRead: 0 };
  }

  const rawHeaders = parseCsvLine(rawLines[0]);
  const columnIndexMap = new Map<(typeof REQUIRED_COLUMNS)[number], number>();

  rawHeaders.forEach((h, idx) => {
    const normalized = h.toLowerCase().replace(/[^a-z0-9_]/g, '');
    const mapped = HEADER_ALIASES[normalized];
    if (mapped && !columnIndexMap.has(mapped)) {
      columnIndexMap.set(mapped, idx);
    }
  });

  const missingHeaders = REQUIRED_COLUMNS.filter((col) => !columnIndexMap.has(col));
  if (missingHeaders.length > 0) {
    issues.push({
      rowNumber: 1,
      field: 'headers',
      message: `Missing required CSV columns: ${missingHeaders.join(', ')}.`,
    });
    return { validRows: [], issues, totalRowsRead: rawLines.length - 1 };
  }

  const seenIds = new Set<string>();

  for (let i = 1; i < rawLines.length; i++) {
    const rowNumber = i + 1;
    const cols = parseCsvLine(rawLines[i]);
    const get = (key: (typeof REQUIRED_COLUMNS)[number]) => {
      const idx = columnIndexMap.get(key);
      return idx !== undefined ? (cols[idx] ?? '').trim() : '';
    };

    const transactionId = get('transactionId');
    const amountRaw = get('amount').replace(/[$,\s]/g, '');
    const amount = Number(amountRaw);
    const senderId = get('senderId');
    const receiverId = get('receiverId');
    const typeRaw = get('transactionType');
    const transactionType = normalizeTransactionType(typeRaw);
    const location = get('location');
    const timestamp = get('timestamp');
    const deviceInfo = get('deviceInfo');
    const previousTransactionInfo = get('previousTransactionInfo');

    let rowHasError = false;

    if (!transactionId) {
      issues.push({ rowNumber, field: 'transactionId', message: 'Missing transactionId.' });
      rowHasError = true;
    } else if (seenIds.has(transactionId)) {
      issues.push({ rowNumber, field: 'transactionId', message: `Duplicate transactionId "${transactionId}" in CSV.` });
      rowHasError = true;
    }

    if (!amountRaw || !Number.isFinite(amount) || amount <= 0) {
      issues.push({ rowNumber, field: 'amount', message: `Invalid amount "${get('amount')}". Must be a positive number.` });
      rowHasError = true;
    }

    if (!senderId) {
      issues.push({ rowNumber, field: 'senderId', message: 'Missing senderId.' });
      rowHasError = true;
    }

    if (!receiverId) {
      issues.push({ rowNumber, field: 'receiverId', message: 'Missing receiverId.' });
      rowHasError = true;
    }

    if (!transactionType) {
      issues.push({
        rowNumber,
        field: 'transactionType',
        message: `Unrecognized transactionType "${typeRaw}".`,
      });
      rowHasError = true;
    }

    if (!location) {
      issues.push({ rowNumber, field: 'location', message: 'Missing location.' });
      rowHasError = true;
    }

    const parsedDate = new Date(timestamp);
    if (!timestamp || Number.isNaN(parsedDate.getTime())) {
      issues.push({
        rowNumber,
        field: 'timestamp',
        message: `Invalid timestamp "${timestamp}". Use ISO format (e.g. 2026-12-07T14:30:00Z).`,
      });
      rowHasError = true;
    }

    if (!deviceInfo) {
      issues.push({ rowNumber, field: 'deviceInfo', message: 'Missing deviceInfo.' });
      rowHasError = true;
    }

    if (!previousTransactionInfo) {
      issues.push({ rowNumber, field: 'previousTransactionInfo', message: 'Missing previousTransactionInfo.' });
      rowHasError = true;
    }

    if (!rowHasError && transactionType) {
      seenIds.add(transactionId);
      validRows.push({
        transactionId,
        amount,
        senderId,
        receiverId,
        transactionType,
        location,
        timestamp: parsedDate.toISOString(),
        deviceInfo,
        previousTransactionInfo,
      });
    }
  }

  return {
    validRows,
    issues,
    totalRowsRead: rawLines.length - 1,
  };
}

export function generateSampleCsv(): string {
  const headers = REQUIRED_COLUMNS.join(',');
  const rows = [
    [
      'TXN-CSV-5001',
      '142.50',
      'ACC-88412',
      'MERCH-WHOLEFOODS-NY',
      'Card Purchase',
      'New York, USA',
      '2026-12-07T13:15:00Z',
      'iPhone 16 Pro · Trusted iOS App',
      'Regular grocery spend usually $90-$180 in New York on known device',
    ],
    [
      'TXN-CSV-5002',
      '14800.00',
      'ACC-33910',
      'EXT-OFFSHORE-9921',
      'International Transfer',
      'Lagos, Nigeria',
      '2026-12-07T03:18:00Z',
      'Unrecognized Linux Browser · VPN Proxy',
      'Domestic only retail user based in Chicago; average spend $220; first international transfer',
    ],
    [
      'TXN-CSV-5003',
      '9600.00',
      'ACC-CORP-402',
      'VENDOR-APEX-SUPPLY',
      'ACH Transfer',
      'Boston, USA',
      '2026-12-07T10:00:00Z',
      'Corporate MacBook Pro · Verified SSO',
      'Recurring regular supplier invoice around $9,500 monthly from usual home office in Boston',
    ],
    [
      'TXN-CSV-5004',
      '4250.00',
      'ACC-77125',
      'CRYPTO-SWAP-88',
      'Crypto Exchange',
      'Bucharest, Romania',
      '2026-12-07T02:44:00Z',
      'New Android Emulator · Unrecognized Device',
      'Usually card purchases around $120 in Austin; never used crypto; multiple transactions within 10 min',
    ],
    [
      'TXN-CSV-5005',
      '2890.00',
      'ACC-55201',
      'MERCH-LUX-WATCHES',
      'Online Payment',
      'Miami, USA',
      '2026-12-07T19:22:00Z',
      'New Device · Safari Mobile',
      'Average spend $310 in Seattle; unfamiliar location and new device login',
    ],
  ];

  const escapeCell = (v: string) => (v.includes(',') || v.includes('"') ? `"${v.replace(/"/g, '""')}"` : v);
  return [headers, ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
}
