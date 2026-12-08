import type { AlertStatus, AnalyzedTransaction, TransactionInput } from '../types/fraud';
import { evaluateTransactionRules, inferCategory } from '../utils/fraudEngine';

interface SyntheticSeedSpec extends TransactionInput {
  presetStatus?: AlertStatus;
  presetAiExplanation: string;
  presetAiScoreDelta?: number;
}

/**
 * 32 realistic, clearly-labeled FICTIONAL synthetic financial transactions
 * covering everyday legitimate activity, legitimate high-value corporate payments,
 * unusual amounts, rapid velocity bursts, unfamiliar locations, unrecognized devices,
 * and unexpected behavioral shifts for academic demonstration.
 */
const SYNTHETIC_SEEDS: SyntheticSeedSpec[] = [
  // --- DAY 1–3: Normal Everyday Legitimate Activity ---
  {
    transactionId: 'TXN-2026-1001',
    amount: 84.6,
    senderId: 'ACC-10421',
    receiverId: 'MERCH-TRADERJOES-NYC',
    transactionType: 'Card Purchase',
    location: 'New York, USA',
    timestamp: '2026-11-26T14:12:00Z',
    deviceInfo: 'Apple Pay · iPhone 16 (Trusted)',
    previousTransactionInfo: 'Average grocery spend $75-$130 weekly in New York; consistent with history',
    presetAiExplanation:
      'Transaction aligns with recurring weekly grocery purchases in New York using a trusted mobile wallet. Prototype risk classification is LOW and requires no intervention.',
  },
  {
    transactionId: 'TXN-2026-1002',
    amount: 1450.0,
    senderId: 'ACC-10890',
    receiverId: 'UTIL-METRO-RESIDENTIAL-RENT',
    transactionType: 'ACH Transfer',
    location: 'Chicago, USA',
    timestamp: '2026-11-26T15:00:00Z',
    deviceInfo: 'Chrome 131 · MacBook Air (Known Device)',
    previousTransactionInfo: 'Recurring scheduled monthly rent transfer $1,450 from usual home in Chicago',
    presetAiExplanation:
      'Scheduled recurring ACH rent payment matching historical payee, amount, and known residential IP in Chicago. No suspicious indicators detected.',
  },
  {
    transactionId: 'TXN-2026-1003',
    amount: 18400.0,
    senderId: 'ACC-CORP-9012',
    receiverId: 'SUPPLIER-NORTHSTAR-MFG',
    transactionType: 'Wire Transfer',
    location: 'Boston, USA',
    timestamp: '2026-11-27T11:20:00Z',
    deviceInfo: 'Corporate Workstation · Hardware MFA Token',
    previousTransactionInfo: 'Recurring regular supplier wire $17,500-$20,000 monthly; verified vendor; consistent with history',
    presetAiExplanation:
      'Although the dollar amount is large ($18,400), it matches established monthly supplier wires to a verified beneficiary from an authenticated corporate workstation. Demonstrates that high value alone does not indicate fraud.',
  },
  {
    transactionId: 'TXN-2026-1004',
    amount: 62.15,
    senderId: 'ACC-20114',
    receiverId: 'MERCH-BLUEBOTTLE-SF',
    transactionType: 'Card Purchase',
    location: 'San Francisco, USA',
    timestamp: '2026-11-27T16:40:00Z',
    deviceInfo: 'Physical Chip Card · POS Terminal',
    previousTransactionInfo: 'Regular dining spend $20-$90 in San Francisco; known recipient',
    presetAiExplanation:
      'Low-value in-person chip card purchase in the cardholder’s primary city. Pattern is consistent with routine everyday spending.',
  },
  {
    transactionId: 'TXN-2026-1005',
    amount: 215.4,
    senderId: 'ACC-30519',
    receiverId: 'UTIL-CONED-ELECTRIC',
    transactionType: 'Online Payment',
    location: 'Newark, USA',
    timestamp: '2026-11-28T09:30:00Z',
    deviceInfo: 'Safari · iPad Pro (Trusted)',
    previousTransactionInfo: 'Recurring monthly utility bill $180-$240 in Newark; scheduled',
    presetAiExplanation:
      'Routine monthly utility bill payment consistent with historical billing range and recognized device fingerprint.',
  },

  // --- DAY 4–5: First Medium & High Risk Anomalies ---
  {
    transactionId: 'TXN-2026-1006',
    amount: 16850.0,
    senderId: 'ACC-44210',
    receiverId: 'EXT-OFFSHORE-7782',
    transactionType: 'International Transfer',
    location: 'Lagos, Nigeria',
    timestamp: '2026-11-28T02:42:00Z',
    deviceInfo: 'Unrecognized Linux Browser · VPN Proxy',
    previousTransactionInfo: 'Domestic only user based in Austin; average spend $260; first international transfer',
    presetStatus: 'Under Investigation',
    presetAiExplanation:
      'High-priority anomaly combining a 64x jump over typical $260 spend, an unexpected international transfer from Lagos via VPN proxy, and late-night execution. Requires urgent human verification before clearing — not yet confirmed fraud.',
  },
  {
    transactionId: 'TXN-2026-1007',
    amount: 3150.0,
    senderId: 'ACC-51902',
    receiverId: 'MERCH-APEX-ELECTRONICS',
    transactionType: 'Online Payment',
    location: 'Miami, USA',
    timestamp: '2026-11-29T21:14:00Z',
    deviceInfo: 'New Device · Android Chrome',
    previousTransactionInfo: 'Usually in Denver; average spend $290; unfamiliar location and first-time device',
    presetStatus: 'Open',
    presetAiExplanation:
      'Elevated risk due to a 10x spend spike on high-liquidity electronics from a newly observed device in Miami, diverging from the account’s Denver baseline. Recommend analyst verification.',
  },
  {
    transactionId: 'TXN-2026-1008',
    amount: 129.0,
    senderId: 'ACC-11298',
    receiverId: 'AIR-DELTA-BAGGAGE',
    transactionType: 'Card Purchase',
    location: 'Atlanta, USA',
    timestamp: '2026-11-29T13:05:00Z',
    deviceInfo: 'Apple Pay · iPhone 15 Pro (Trusted)',
    previousTransactionInfo: 'Frequent domestic traveler; average travel spend $150-$600; consistent with history',
    presetAiExplanation:
      'Routine airline fee consistent with the customer’s documented domestic travel history and trusted mobile device.',
  },
  {
    transactionId: 'TXN-2026-1009',
    amount: 420.0,
    senderId: 'ACC-60211',
    receiverId: 'ATM-CHASE-0441',
    transactionType: 'ATM Withdrawal',
    location: 'Seattle, USA',
    timestamp: '2026-11-30T17:15:00Z',
    deviceInfo: 'EMV Chip Card · Verified ATM',
    previousTransactionInfo: 'Regular biweekly ATM withdrawals $200-$500 in Seattle; consistent with history',
    presetAiExplanation:
      'Standard local ATM cash withdrawal matching historical biweekly withdrawal cadence and city.',
  },
  {
    transactionId: 'TXN-2026-1010',
    amount: 9400.0,
    senderId: 'ACC-71840',
    receiverId: 'CRYPTO-FASTSWAP-91',
    transactionType: 'Crypto Exchange',
    location: 'Bucharest, Romania',
    timestamp: '2026-11-30T03:11:00Z',
    deviceInfo: 'Headless Chrome · Unrecognized Device',
    previousTransactionInfo: 'Average spend $190 in Ohio; never used crypto; domestic only account',
    presetStatus: 'Open',
    presetAiExplanation:
      'Multiple severe warning indicators: sudden shift into irreversible crypto exchange funding, automated/headless browser fingerprint, unfamiliar Eastern European geolocation, and a ~49x amount deviation. Human investigation required.',
  },

  // --- DAY 6–7: Rapid Velocity Burst (3 transactions within 12 minutes from ACC-88301) ---
  {
    transactionId: 'TXN-2026-1011',
    amount: 2450.0,
    senderId: 'ACC-88301',
    receiverId: 'P2P-WALLET-401',
    transactionType: 'P2P Transfer',
    location: 'Las Vegas, USA',
    timestamp: '2026-12-01T01:40:00Z',
    deviceInfo: 'New Device · Unrecognized Mobile App',
    previousTransactionInfo: 'Average spend $180 in Portland; multiple transactions within 15 min',
    presetStatus: 'Under Investigation',
    presetAiExplanation:
      'Part of a rapid burst of three P2P transfers initiated within 12 minutes from an unrecognized device in Las Vegas during overnight hours. Pattern warrants immediate account-takeover review.',
  },
  {
    transactionId: 'TXN-2026-1012',
    amount: 2480.0,
    senderId: 'ACC-88301',
    receiverId: 'P2P-WALLET-402',
    transactionType: 'P2P Transfer',
    location: 'Las Vegas, USA',
    timestamp: '2026-12-01T01:46:00Z',
    deviceInfo: 'New Device · Unrecognized Mobile App',
    previousTransactionInfo: 'Average spend $180 in Portland; rapid consecutive transfers within 10 min',
    presetStatus: 'Under Investigation',
    presetAiExplanation:
      'Second rapid transfer just 6 minutes after TXN-2026-1011 for a nearly identical sub-$2,500 value, suggesting potential threshold-avoidance structuring from an unrecognized mobile session.',
  },
  {
    transactionId: 'TXN-2026-1013',
    amount: 2490.0,
    senderId: 'ACC-88301',
    receiverId: 'P2P-WALLET-403',
    transactionType: 'P2P Transfer',
    location: 'Las Vegas, USA',
    timestamp: '2026-12-01T01:51:00Z',
    deviceInfo: 'New Device · Unrecognized Mobile App',
    previousTransactionInfo: 'Average spend $180 in Portland; 3 transactions within 15 min to separate wallets',
    presetStatus: 'Open',
    presetAiExplanation:
      'Third successive transfer within 11 minutes to a third distinct P2P wallet. Combined velocity, amount structuring, and unrecognized device yield a HIGH prototype risk score.',
  },
  {
    transactionId: 'TXN-2026-1014',
    amount: 345.8,
    senderId: 'ACC-22901',
    receiverId: 'HOTEL-MARRIOTT-BOS',
    transactionType: 'Card Purchase',
    location: 'Boston, USA',
    timestamp: '2026-12-01T18:22:00Z',
    deviceInfo: 'Physical Chip Card · Front Desk POS',
    previousTransactionInfo: 'Regular business travel spend $250-$550; consistent with history',
    presetAiExplanation:
      'Routine hotel booking settled via physical chip card matching historical corporate travel spending.',
  },
  {
    transactionId: 'TXN-2026-1015',
    amount: 11250.0,
    senderId: 'ACC-CORP-5520',
    receiverId: 'UNIVERSITY-TUITION-TRUST',
    transactionType: 'ACH Transfer',
    location: 'Philadelphia, USA',
    timestamp: '2026-12-02T10:15:00Z',
    deviceInfo: 'Chrome · Known Home Desktop',
    previousTransactionInfo: 'Typical quarterly tuition transfer $11,000 from usual home in Philadelphia; verified vendor',
    presetAiExplanation:
      'High-value education payment ($11,250) matching established quarterly schedule, trusted desktop device, and verified institutional beneficiary. Correctly classified as LOW risk.',
  },

  // --- DAY 8–10: Impossible Travel, Unfamiliar Devices & Mixed Legitimate ---
  {
    transactionId: 'TXN-2026-1016',
    amount: 7650.0,
    senderId: 'ACC-66209',
    receiverId: 'MERCH-LUX-JEWELERS-DXB',
    transactionType: 'Card Purchase',
    location: 'Dubai, UAE',
    timestamp: '2026-12-02T19:05:00Z',
    deviceInfo: 'Card-Not-Present · Unrecognized Browser',
    previousTransactionInfo: 'Impossible travel: coffee purchase in London 35 minutes after prior POS; average spend $340',
    presetStatus: 'Open',
    presetAiExplanation:
      'Geographically impossible travel flagged: card-not-present luxury jewelry order in Dubai appeared 35 minutes after a physical purchase in London, at 22x the holder’s average spend. Requires immediate analyst review.',
  },
  {
    transactionId: 'TXN-2026-1017',
    amount: 54.2,
    senderId: 'ACC-19402',
    receiverId: 'MERCH-TARGET-088',
    transactionType: 'Card Purchase',
    location: 'Minneapolis, USA',
    timestamp: '2026-12-03T12:18:00Z',
    deviceInfo: 'Contactless Tap · Known Card',
    previousTransactionInfo: 'Regular retail spend $40-$120 in Minneapolis; consistent with history',
    presetAiExplanation:
      'Everyday contactless retail purchase in the customer’s home metro area. No anomaly signals present.',
  },
  {
    transactionId: 'TXN-2026-1018',
    amount: 4600.0,
    senderId: 'ACC-73412',
    receiverId: 'EXT-WIRE-8840',
    transactionType: 'Wire Transfer',
    location: 'Toronto, Canada',
    timestamp: '2026-12-03T22:10:00Z',
    deviceInfo: 'New Device · Firefox Windows',
    previousTransactionInfo: 'Normally in Detroit; average spend $450; first wire transfer',
    presetStatus: 'False Positive',
    presetAiExplanation:
      'Cross-border wire transfer initiated from a newly enrolled Windows laptop in neighboring Toronto for 10x typical spend. Flagged as MEDIUM/HIGH for verification (marked False Positive in demo after customer confirmed vehicle deposit).',
  },
  {
    transactionId: 'TXN-2026-1019',
    amount: 198.5,
    senderId: 'ACC-38110',
    receiverId: 'MERCH-AMAZON-PRIME',
    transactionType: 'Online Payment',
    location: 'Dallas, USA',
    timestamp: '2026-12-04T15:44:00Z',
    deviceInfo: 'Safari · iPhone 16 (Known Device)',
    previousTransactionInfo: 'Regular online shopping $60-$250 in Dallas; known recipient',
    presetAiExplanation:
      'Expected online retail purchase matching historical merchant, device, and dollar range.',
  },
  {
    transactionId: 'TXN-2026-1020',
    amount: 12900.0,
    senderId: 'ACC-91204',
    receiverId: 'EXT-SHELL-HOLDINGS-CY',
    transactionType: 'Wire Transfer',
    location: 'Limassol, Cyprus',
    timestamp: '2026-12-04T03:52:00Z',
    deviceInfo: 'Tor Exit Proxy · Unrecognized Device',
    previousTransactionInfo: 'Average spend $520 in San Diego; no prior wire; domestic only history',
    presetStatus: 'Open',
    presetAiExplanation:
      'Critical risk convergence: offshore wire to Cyprus routed through Tor anonymization infrastructure at 03:52 AM with a 24x spend increase over domestic retail history. Strongly warrants manual investigation.',
  },
  {
    transactionId: 'TXN-2026-1021',
    amount: 640.0,
    senderId: 'ACC-55012',
    receiverId: 'ATM-BANK-MEX-22',
    transactionType: 'ATM Withdrawal',
    location: 'Cancun, Mexico',
    timestamp: '2026-12-04T20:15:00Z',
    deviceInfo: 'Magstripe Fallback · Unrecognized Terminal',
    previousTransactionInfo: 'Usually in Phoenix; average ATM $140; unfamiliar location',
    presetStatus: 'Reviewed',
    presetAiExplanation:
      'Unfamiliar cross-border ATM cash withdrawal exceeding typical domestic withdrawal amounts by 4.5x. Medium risk alert suitable for travel verification.',
  },
  {
    transactionId: 'TXN-2026-1022',
    amount: 3250.0,
    senderId: 'ACC-CORP-3011',
    receiverId: 'PAYROLL-GUSTO-BATCH',
    transactionType: 'ACH Transfer',
    location: 'Denver, USA',
    timestamp: '2026-12-05T08:00:00Z',
    deviceInfo: 'Corporate Finance Portal · Known Device',
    previousTransactionInfo: 'Recurring monthly payroll batch $3,000-$3,600 in Denver; scheduled',
    presetAiExplanation:
      'Scheduled recurring payroll disbursement matching historical amount band, timing, and trusted corporate device.',
  },

  // --- DAY 11–14: Recent Activity (for lively Dashboard Trends & Recent Alerts) ---
  {
    transactionId: 'TXN-2026-1023',
    amount: 5890.0,
    senderId: 'ACC-64900',
    receiverId: 'CRYPTO-BITVAULT-EX',
    transactionType: 'Crypto Exchange',
    location: 'Warsaw, Poland',
    timestamp: '2026-12-05T02:15:00Z',
    deviceInfo: 'VPN Proxy · New Device Windows',
    previousTransactionInfo: 'Usually in Atlanta; average spend $210; never used crypto',
    presetStatus: 'Open',
    presetAiExplanation:
      'Late-night crypto exchange transfer routed over a VPN from Warsaw on an unrecognized device, deviating sharply from Atlanta retail baseline. Flagged HIGH for human review.',
  },
  {
    transactionId: 'TXN-2026-1024',
    amount: 112.35,
    senderId: 'ACC-11820',
    receiverId: 'MERCH-COSTCO-WHOLESALE',
    transactionType: 'Card Purchase',
    location: 'Portland, USA',
    timestamp: '2026-12-05T16:05:00Z',
    deviceInfo: 'Physical Chip Card · POS Terminal',
    previousTransactionInfo: 'Biweekly grocery purchase $100-$220 in Portland; consistent with history',
    presetAiExplanation:
      'Normal retail warehouse purchase matching cardholder’s geographic and spending habits.',
  },
  {
    transactionId: 'TXN-2026-1025',
    amount: 2150.0,
    senderId: 'ACC-47812',
    receiverId: 'MERCH-TICKETMASTER-VIP',
    transactionType: 'Online Payment',
    location: 'Los Angeles, USA',
    timestamp: '2026-12-06T00:35:00Z',
    deviceInfo: 'New Device · Chrome macOS',
    previousTransactionInfo: 'Usually in Houston; average spend $320; unfamiliar location and new device',
    presetStatus: 'Open',
    presetAiExplanation:
      'Medium-risk online resale-prone ticket purchase from a newly observed device outside the user’s Houston home region at ~6.7x typical spend.',
  },
  {
    transactionId: 'TXN-2026-1026',
    amount: 78.9,
    senderId: 'ACC-29011',
    receiverId: 'MERCH-WHOLEFOODS-SEA',
    transactionType: 'Card Purchase',
    location: 'Seattle, USA',
    timestamp: '2026-12-06T11:48:00Z',
    deviceInfo: 'Apple Pay · iPhone 16 Pro (Trusted)',
    previousTransactionInfo: 'Weekly grocery spend $65-$140 in Seattle; consistent with history',
    presetAiExplanation:
      'Low-risk routine grocery purchase matching known device and local spending pattern.',
  },
  {
    transactionId: 'TXN-2026-1027',
    amount: 22400.0,
    senderId: 'ACC-99104',
    receiverId: 'EXT-INTL-HOLDING-PA',
    transactionType: 'International Transfer',
    location: 'Panama City, Panama',
    timestamp: '2026-12-06T03:28:00Z',
    deviceInfo: 'Rooted Android · VPN Proxy',
    previousTransactionInfo: 'Average spend $480 in Miami; first international transfer; impossible travel 20 minutes after local card use',
    presetStatus: 'Under Investigation',
    presetAiExplanation:
      'Highest-severity prototype alert: $22,400 offshore transfer to Panama from a rooted VPN device 20 minutes after a local Miami card swipe, representing a 46x amount spike. Requires urgent out-of-band customer verification.',
  },
  {
    transactionId: 'TXN-2026-1028',
    amount: 465.0,
    senderId: 'ACC-52104',
    receiverId: 'AIR-UNITED-BOOKING',
    transactionType: 'Online Payment',
    location: 'San Jose, USA',
    timestamp: '2026-12-06T14:20:00Z',
    deviceInfo: 'Chrome · Known MacBook Pro',
    previousTransactionInfo: 'Quarterly flight bookings $350-$700 in San Jose; consistent with history',
    presetAiExplanation:
      'Expected domestic airfare purchase from recognized hardware and home city.',
  },
  {
    transactionId: 'TXN-2026-1029',
    amount: 3420.0,
    senderId: 'ACC-83120',
    receiverId: 'P2P-INSTANT-908',
    transactionType: 'P2P Transfer',
    location: 'Orlando, USA',
    timestamp: '2026-12-07T02:18:00Z',
    deviceInfo: 'Unrecognized iPhone · First-Time Device',
    previousTransactionInfo: 'Average spend $240 in Charlotte; multiple transactions within 10 min',
    presetStatus: 'Open',
    presetAiExplanation:
      'High-risk overnight P2P payout exhibiting rapid velocity, unrecognized mobile device enrollment, and a 14x amount deviation from historical Charlotte usage.',
  },
  {
    transactionId: 'TXN-2026-1030',
    amount: 1620.0,
    senderId: 'ACC-39402',
    receiverId: 'MERCH-BESTBUY-ONLINE',
    transactionType: 'Online Payment',
    location: 'New York, USA',
    timestamp: '2026-12-07T10:42:00Z',
    deviceInfo: 'New Device · Edge Windows',
    previousTransactionInfo: 'Average spend $280 in New York; new device login without prior history',
    presetStatus: 'Open',
    presetAiExplanation:
      'Medium-risk electronics order placed from an unrecognized Windows browser at 5.8x the account’s normal spend, though geolocation matches home city New York.',
  },
  {
    transactionId: 'TXN-2026-1031',
    amount: 95.0,
    senderId: 'ACC-14022',
    receiverId: 'UTIL-VERIZON-WIRELESS',
    transactionType: 'ACH Transfer',
    location: 'Austin, USA',
    timestamp: '2026-12-07T12:00:00Z',
    deviceInfo: 'Autopay · Verified Bank Link',
    previousTransactionInfo: 'Recurring monthly phone bill $95 in Austin; scheduled',
    presetAiExplanation:
      'Scheduled recurring telecommunications payment matching exact prior monthly amounts.',
  },
  {
    transactionId: 'TXN-2026-1032',
    amount: 8750.0,
    senderId: 'ACC-70198',
    receiverId: 'CRYPTO-GLOBAL-OTC',
    transactionType: 'Wire Transfer',
    location: 'Moscow, Russia',
    timestamp: '2026-12-07T04:05:00Z',
    deviceInfo: 'Emulator · Spoofed Browser Fingerprint',
    previousTransactionInfo: 'Domestic only account based in Boston; average spend $310; no prior wire',
    presetStatus: 'Open',
    presetAiExplanation:
      'Severe anomaly pattern: late-night $8,750 wire directed to an OTC crypto desk from a spoofed emulator session in an unfamiliar foreign jurisdiction. Prototype risk score is HIGH and requires human review.',
  },
];

export function createSyntheticDemoTransactions(): AnalyzedTransaction[] {
  const built: AnalyzedTransaction[] = [];

  for (const seed of SYNTHETIC_SEEDS) {
    const ruleResult = evaluateTransactionRules(seed, built);
    const category = inferCategory(seed.transactionType, seed.receiverId);
    const riskScore = ruleResult.ruleScore;
    const riskLevel = ruleResult.riskLevel;

    built.push({
      transactionId: seed.transactionId,
      amount: seed.amount,
      senderId: seed.senderId,
      receiverId: seed.receiverId,
      transactionType: seed.transactionType,
      category,
      location: seed.location,
      timestamp: seed.timestamp,
      deviceInfo: seed.deviceInfo,
      previousTransactionInfo: seed.previousTransactionInfo,
      riskScore,
      ruleScore: ruleResult.ruleScore,
      aiScore: riskScore,
      riskLevel,
      status: seed.presetStatus ?? (riskLevel === 'LOW' ? 'Reviewed' : 'Open'),
      suspiciousIndicators: ruleResult.suspiciousIndicators,
      ruleSignals: ruleResult.signals,
      aiExplanation: seed.presetAiExplanation,
      ruleExplanation: ruleResult.ruleExplanation,
      recommendedSteps: ruleResult.recommendedSteps,
      analysisSource: 'synthetic-demo',
      isFictionalDemo: true,
      analyzedAt: seed.timestamp,
    });
  }

  // Return newest first
  return built.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}
