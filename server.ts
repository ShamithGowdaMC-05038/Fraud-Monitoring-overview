import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const GEMINI_PRIMARY_MODEL = 'gemini-4-hydrogen';
const GEMINI_FALLBACK_MODEL = 'gemini-3.1-flash-lite';

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function extractErrorMessage(err: unknown): string {
  const raw =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
      ? err
      : 'Unexpected upstream AI service error.';

  // Unwrap JSON error payloads returned by @google/genai SDK
  const trimmed = raw.trim();
  if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
    try {
      const parsed = JSON.parse(trimmed);
      const nestedMsg = parsed?.error?.message || parsed?.message;
      if (typeof nestedMsg === 'string' && nestedMsg.trim()) {
        return nestedMsg.trim();
      }
    } catch {
      // Fall through to raw message
    }
  }
  return raw;
}

function isTransientDemandError(err: unknown): boolean {
  const msg = extractErrorMessage(err).toLowerCase();
  return (
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand') ||
    msg.includes('overloaded') ||
    msg.includes('429') ||
    msg.includes('timed out')
  );
}

async function callWithTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_resolve, reject) => {
        timer = setTimeout(
          () => reject(new Error(`AI request timed out after ${Math.round(timeoutMs / 1000)}s.`)),
          timeoutMs
        );
      }),
    ]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function generateWithFallback(
  ai: GoogleGenAI,
  contents: string,
  config: Record<string, unknown>
): Promise<{ text: string; modelUsed: string }> {
  const models = [GEMINI_PRIMARY_MODEL, GEMINI_FALLBACK_MODEL];
  let lastErr: unknown;

  for (const model of models) {
    try {
      // gemini-3.1-flash-lite uses MINIMAL by default; only pass ThinkingLevel.LOW for Gemini 4
      const modelConfig = { ...config };
      if (model === GEMINI_PRIMARY_MODEL) {
        modelConfig.thinkingConfig = { thinkingLevel: ThinkingLevel.LOW };
      } else {
        delete modelConfig.thinkingConfig;
      }

      const response = await callWithTimeout(
        ai.models.generateContent({
          model,
          contents,
          config: modelConfig,
        }),
        12_000
      );
      const text = (response.text ?? '').trim();
      if (!text) {
        throw new Error('Gemini returned an empty response.');
      }
      return { text, modelUsed: model };
    } catch (err) {
      lastErr = err;
      if (!isTransientDemandError(err)) {
        throw err;
      }
    }
  }

  throw lastErr;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // 1. Health & AI configuration status (never exposes key value)
  app.get('/api/health', (_req, res) => {
    const configured = Boolean(
      process.env.GEMINI_API_KEY?.trim() &&
        process.env.GEMINI_API_KEY.trim() !== 'MY_GEMINI_API_KEY'
    );
    res.json({
      configured,
      model: GEMINI_PRIMARY_MODEL,
      status: configured ? 'ready' : 'unconfigured',
    });
  });

  // 2. Single Transaction AI Analysis (Hybrid partner to deterministic rules)
  app.post('/api/analyze', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Rule-based anomaly analysis has been retained.',
      });
      return;
    }

    const { transaction, ruleBaseline } = req.body ?? {};
    if (!transaction || typeof transaction !== 'object') {
      res.status(400).json({ error: 'Missing transaction payload.' });
      return;
    }

    try {
      const prompt = [
        'Analyze this financial transaction for an academic AI for Finance prototype (FraudShield AI).',
        'Examine amount vs historical context, location familiarity, device fingerprint, velocity, timing, and payment channel.',
        'Do NOT automatically classify large transactions as fraud if the history indicates established, verified, or recurring activity.',
        'Clearly distinguish suspicious anomaly indicators from confirmed fraud, and state that flagged transactions require human review.',
        '',
        'Transaction Details:',
        JSON.stringify(transaction, null, 2),
        '',
        'Deterministic Rule-Based Baseline:',
        JSON.stringify(ruleBaseline ?? {}, null, 2),
      ].join('\n');

      const { text: rawText, modelUsed } = await generateWithFallback(ai, prompt, {
        systemInstruction:
          'You are a senior financial crime risk analyst assisting FraudShield AI, an academic fraud detection prototype. ' +
          'Evaluate transactions objectively using prototype risk bands (0-29 LOW, 30-69 MEDIUM, 70-100 HIGH). ' +
          'Never claim confirmed fraud, never invent facts not in the input, and always emphasize human review for elevated scores. ' +
          'Keep explanations concise (2-4 clear sentences) and actionable.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            aiRiskScore: {
              type: Type.INTEGER,
              description: 'Estimated prototype risk score from 0 to 100.',
            },
            riskClassification: {
              type: Type.STRING,
              description: 'Must be LOW (0-29), MEDIUM (30-69), or HIGH (70-100).',
            },
            suspiciousIndicators: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 concise warning signs or confirming normal-behavior observations.',
            },
            explanation: {
              type: Type.STRING,
              description:
                'Clear 2-4 sentence explanation of why the transaction appears safe or suspicious, noting it is a prototype score requiring human review.',
            },
            recommendedNextSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '2 to 4 concrete investigation or standard processing steps.',
            },
          },
          required: [
            'aiRiskScore',
            'riskClassification',
            'suspiciousIndicators',
            'explanation',
            'recommendedNextSteps',
          ],
        },
      });

      const parsed = JSON.parse(rawText);
      const numericScore = Math.max(0, Math.min(100, Math.round(Number(parsed.aiRiskScore) || 0)));
      const normalizedLevel =
        numericScore >= 70 ? 'HIGH' : numericScore >= 30 ? 'MEDIUM' : 'LOW';

      res.json({
        aiRiskScore: numericScore,
        riskClassification: normalizedLevel,
        suspiciousIndicators: Array.isArray(parsed.suspiciousIndicators)
          ? parsed.suspiciousIndicators.map(String)
          : [],
        explanation: String(parsed.explanation || ''),
        recommendedNextSteps: Array.isArray(parsed.recommendedNextSteps)
          ? parsed.recommendedNextSteps.map(String)
          : [],
        modelUsed,
      });
    } catch (err) {
      res.status(502).json({
        error: `Gemini analysis unavailable: ${extractErrorMessage(err)}`,
      });
    }
  });

  // 3. AI Investigation Assistant grounded strictly in current transaction context
  app.post('/api/assistant', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets to enable the AI Investigation Assistant.',
      });
      return;
    }

    const { question, transactions, history } = req.body ?? {};
    if (!question || typeof question !== 'string' || !question.trim()) {
      res.status(400).json({ error: 'Question cannot be empty.' });
      return;
    }

    const txList = Array.isArray(transactions) ? transactions : [];
    const compactContext = txList.slice(0, 60).map((t: Record<string, unknown>) => ({
      transactionId: t.transactionId,
      amountUsd: t.amount,
      senderId: t.senderId,
      receiverId: t.receiverId,
      type: t.transactionType,
      location: t.location,
      timestamp: t.timestamp,
      deviceInfo: t.deviceInfo,
      riskScore: t.riskScore,
      riskLevel: t.riskLevel,
      status: t.status,
      indicators: t.suspiciousIndicators,
      explanation: t.aiExplanation,
    }));

    const priorTurns = Array.isArray(history)
      ? history
          .slice(-6)
          .map((m: { role?: string; content?: string }) =>
            `${m.role === 'user' ? 'Analyst' : 'Assistant'}: ${String(m.content ?? '')}`
          )
          .join('\n')
      : '';

    try {
      const prompt = [
        `Current Application Transaction Dataset (${compactContext.length} records, fictional academic data unless user-entered):`,
        JSON.stringify(compactContext),
        '',
        priorTurns ? `Recent Conversation:\n${priorTurns}\n` : '',
        `Analyst Question: ${question.trim()}`,
      ].join('\n');

      const { text: answer, modelUsed } = await generateWithFallback(ai, prompt, {
        systemInstruction:
          'You are the FraudShield AI Investigation Assistant for an academic AI for Finance prototype. ' +
          'RULES: ' +
          '1) Base EVERY factual claim strictly on the provided transaction dataset. Never invent transaction IDs, amounts, dates, or locations. ' +
          '2) If the dataset is empty or lacks a requested transaction ID, state that clearly. ' +
          '3) Always distinguish suspicious activity from confirmed fraud — emphasize that prototype risk scores (0-29 LOW, 30-69 MEDIUM, 70-100 HIGH) require human analyst verification and do not prove fraud. ' +
          '4) Structure answers cleanly with short paragraphs or concise bullet points using exact Transaction IDs and USD amounts.',
      });

      res.json({ answer, modelUsed });
    } catch (err) {
      res.status(502).json({
        error: `AI Assistant error: ${extractErrorMessage(err)}`,
      });
    }
  });

  // 4. Investigation Report AI Findings Generator
  app.post('/api/report-findings', async (req, res) => {
    const ai = getGeminiClient();
    if (!ai) {
      res.status(503).json({
        error: 'Gemini API key is not configured on the server.',
      });
      return;
    }

    const { stats, topPatterns, flaggedTransactions } = req.body ?? {};
    try {
      const prompt = [
        'Generate executive investigation findings for a FraudShield AI Investigation Report based strictly on the aggregated data below.',
        'Do not fabricate any transaction IDs or numbers. Clearly note that risk levels are prototype classifications requiring human review, not confirmed fraud.',
        '',
        'Summary Metrics:',
        JSON.stringify(stats ?? {}, null, 2),
        '',
        'Most Common Suspicious Patterns:',
        JSON.stringify(topPatterns ?? [], null, 2),
        '',
        'Top Flagged Transactions:',
        JSON.stringify((Array.isArray(flaggedTransactions) ? flaggedTransactions : []).slice(0, 12), null, 2),
      ].join('\n');

      const { text: rawText } = await generateWithFallback(ai, prompt, {
        systemInstruction:
          'You are a financial fraud reporting specialist writing concise, grounded academic investigation summaries. ' +
          'Use exact figures and transaction IDs from the provided JSON only.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            executiveSummary: {
              type: Type.STRING,
              description: 'A crisp 3-4 sentence executive overview of the portfolio anomaly posture.',
            },
            keyFindings: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '4 to 5 specific findings referencing real patterns and flagged transaction IDs from the input.',
            },
            suggestedInvestigationSteps: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
              description: '4 to 5 concrete next steps for human fraud analysts.',
            },
          },
          required: ['executiveSummary', 'keyFindings', 'suggestedInvestigationSteps'],
        },
      });

      const parsed = JSON.parse(rawText);

      res.json({
        executiveSummary: String(parsed.executiveSummary || ''),
        keyFindings: Array.isArray(parsed.keyFindings) ? parsed.keyFindings.map(String) : [],
        suggestedInvestigationSteps: Array.isArray(parsed.suggestedInvestigationSteps)
          ? parsed.suggestedInvestigationSteps.map(String)
          : [],
        generatedBy: 'gemini',
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      res.status(502).json({
        error: `Report AI generation failed: ${extractErrorMessage(err)}`,
      });
    }
  });

  const isProduction = process.env.NODE_ENV === 'production';

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`FraudShield AI server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FraudShield AI server:', err);
  process.exit(1);
});
