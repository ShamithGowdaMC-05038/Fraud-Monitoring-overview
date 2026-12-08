import { jsPDF } from 'jspdf';
import type {
  AnalyzedTransaction,
  DashboardStats,
  ReportFindings,
} from '../types/fraud';
import type { PatternFrequency, RiskDistributionItem } from './analytics';
import { formatCurrency, formatDateTime } from './analytics';

export interface PdfReportParams {
  stats: DashboardStats;
  riskDistribution: RiskDistributionItem[];
  topPatterns: PatternFrequency[];
  flaggedTransactions: AnalyzedTransaction[];
  findings: ReportFindings;
}

export function downloadInvestigationReportPdf(params: PdfReportParams): void {
  const { stats, riskDistribution, topPatterns, flaggedTransactions, findings } = params;
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = 44;
  const contentWidth = pageWidth - margin * 2;
  let y = 0;

  const ensureSpace = (needed: number) => {
    if (y + needed > pageHeight - 54) {
      doc.addPage();
      y = 48;
    }
  };

  // Top Header Banner
  doc.setFillColor(11, 17, 32);
  doc.rect(0, 0, pageWidth, 96, 'F');
  doc.setFillColor(99, 102, 241);
  doc.rect(0, 92, pageWidth, 4, 'F');

  doc.setTextColor(248, 250, 252);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(20);
  doc.text('FraudShield AI', margin, 42);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(148, 163, 184);
  doc.text('Financial Fraud Investigation Report  |  Detect. Analyze. Protect.', margin, 60);
  doc.text(
    `Generated: ${new Date().toLocaleString('en-US')}  |  Academic Prototype (AI for Finance)`,
    margin,
    76
  );

  y = 122;

  // Disclaimer Box
  doc.setFillColor(241, 245, 249);
  doc.setDrawColor(203, 213, 225);
  doc.roundedRect(margin, y, contentWidth, 38, 4, 4, 'FD');
  doc.setTextColor(51, 65, 85);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('ACADEMIC PROTOTYPE NOTICE:', margin + 10, y + 14);
  doc.setFont('helvetica', 'normal');
  doc.text(
    'Risk scores (0-29 Low, 30-69 Medium, 70-100 High) are prototype anomaly classifications, not verified probabilities of fraud. Flagged transactions require human review.',
    margin + 10,
    y + 27,
    { maxWidth: contentWidth - 20 }
  );
  y += 56;

  // Section 1: Summary Metrics
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('1. Portfolio Summary Metrics', margin, y);
  y += 16;

  const kpis = [
    ['Total Analyzed', String(stats.totalTransactions)],
    ['Suspicious Alerts', `${stats.suspiciousTransactions} (${stats.suspiciousPercentage}%)`],
    ['High Risk (70-100)', String(stats.highRiskTransactions)],
    ['Safe / Low Risk', String(stats.safeTransactions)],
  ];
  const colW = contentWidth / 4;
  kpis.forEach(([label, value], idx) => {
    const x = margin + idx * colW;
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, y, colW - 8, 46, 4, 4, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(label, x + 8, y + 16);
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(13);
    doc.text(value, x + 8, y + 35);
  });
  y += 66;

  // Section 2: Risk Distribution & Top Patterns
  ensureSpace(120);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('2. Risk Distribution & Common Suspicious Patterns', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  for (const item of riskDistribution) {
    doc.setTextColor(51, 65, 85);
    doc.text(`• ${item.name}: ${item.count} transactions (${item.percentage}%)`, margin + 6, y);
    y += 15;
  }

  y += 6;
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(30, 41, 59);
  doc.text('Most Frequent Anomaly Indicators:', margin, y);
  y += 15;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  if (topPatterns.length === 0) {
    doc.text('No suspicious patterns detected in the current dataset.', margin + 6, y);
    y += 16;
  } else {
    for (const p of topPatterns) {
      ensureSpace(18);
      doc.text(`• ${p.pattern} — ${p.count} flagged transaction${p.count > 1 ? 's' : ''}`, margin + 6, y);
      y += 15;
    }
  }
  y += 12;

  // Section 3: AI-Generated Findings
  ensureSpace(110);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(
    `3. ${findings.generatedBy === 'gemini' ? 'AI-Generated Findings (Gemini)' : 'Automated Analytical Findings'}`,
    margin,
    y
  );
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  const summaryLines = doc.splitTextToSize(findings.executiveSummary, contentWidth);
  doc.text(summaryLines, margin, y);
  y += summaryLines.length * 13 + 10;

  for (const item of findings.keyFindings) {
    const lines = doc.splitTextToSize(`• ${item}`, contentWidth - 8);
    ensureSpace(lines.length * 13 + 6);
    doc.text(lines, margin + 6, y);
    y += lines.length * 13 + 4;
  }
  y += 10;

  // Section 4: Important Flagged Transactions Table
  ensureSpace(90);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('4. Important Flagged Transactions', margin, y);
  y += 16;

  // Table header
  doc.setFillColor(226, 232, 240);
  doc.rect(margin, y, contentWidth, 20, 'F');
  doc.setFontSize(8.5);
  doc.setFont('helvetica', 'bold');
  doc.setTextColor(15, 23, 42);
  doc.text('Transaction ID', margin + 6, y + 13);
  doc.text('Amount', margin + 108, y + 13);
  doc.text('Location', margin + 178, y + 13);
  doc.text('Date & Time', margin + 286, y + 13);
  doc.text('Score', margin + 402, y + 13);
  doc.text('Status', margin + 448, y + 13);
  y += 24;

  doc.setFont('helvetica', 'normal');
  const topFlagged = flaggedTransactions.slice(0, 12);
  if (topFlagged.length === 0) {
    doc.text('No flagged medium or high-risk transactions in dataset.', margin + 6, y + 6);
    y += 20;
  } else {
    topFlagged.forEach((tx, idx) => {
      ensureSpace(22);
      if (idx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(margin, y - 10, contentWidth, 18, 'F');
      }
      doc.setTextColor(30, 41, 59);
      doc.setFontSize(8.2);
      doc.text(tx.transactionId.slice(0, 16), margin + 6, y + 2);
      doc.text(formatCurrency(tx.amount), margin + 108, y + 2);
      doc.text(tx.location.slice(0, 18), margin + 178, y + 2);
      doc.text(formatDateTime(tx.timestamp).slice(0, 20), margin + 286, y + 2);
      doc.text(`${tx.riskScore} (${tx.riskLevel})`, margin + 402, y + 2);
      doc.text(tx.status.slice(0, 14), margin + 448, y + 2);
      y += 18;
    });
  }
  y += 14;

  // Section 5: Suggested Investigation Steps
  ensureSpace(80);
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('5. Suggested Investigation Steps', margin, y);
  y += 18;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(51, 65, 85);
  findings.suggestedInvestigationSteps.forEach((step, idx) => {
    const lines = doc.splitTextToSize(`${idx + 1}. ${step}`, contentWidth - 8);
    ensureSpace(lines.length * 13 + 6);
    doc.text(lines, margin + 6, y);
    y += lines.length * 13 + 5;
  });

  // Footer page numbers
  const pageCount = doc.getNumberOfPages();
  for (let p = 1; p <= pageCount; p++) {
    doc.setPage(p);
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `FraudShield AI — Academic AI for Finance Prototype  |  Page ${p} of ${pageCount}`,
      margin,
      pageHeight - 24
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  doc.save(`FraudShield-Investigation-Report-${stamp}.pdf`);
}
