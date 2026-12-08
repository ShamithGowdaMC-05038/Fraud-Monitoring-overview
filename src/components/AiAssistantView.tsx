import { useEffect, useRef, useState, type FormEvent } from 'react';
import { AlertTriangle, Bot, Loader2, Send, Trash2, User } from 'lucide-react';
import type { AnalyzedTransaction, ChatMessage } from '../types/fraud';
import { requestAssistantReply } from '../services/api';

interface AiAssistantViewProps {
  transactions: AnalyzedTransaction[];
}

const SUGGESTED_PROMPTS = [
  'Which transaction has the highest risk?',
  'Why was the highest-risk transaction flagged?',
  'What unusual patterns were detected across the dataset?',
  'Explain the top fraud alert in simple language.',
  "Summarize today's suspicious activities.",
  'Generate a concise fraud investigation report.',
];

export function AiAssistantView({ transactions }: AiAssistantViewProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'I am the FraudShield AI Investigation Assistant. Ask me about specific Transaction IDs, unusual patterns, high-risk alerts, or request an investigation summary. All responses are strictly grounded in the loaded transaction dataset and distinguish suspicious activity from confirmed fraud.',
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  const sendQuestion = async (questionText: string) => {
    const trimmed = questionText.trim();
    if (!trimmed || isLoading) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      role: 'user',
      content: trimmed,
      timestamp: new Date().toISOString(),
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setIsLoading(true);

    try {
      const { answer, error } = await requestAssistantReply(trimmed, transactions, nextHistory);
      if (error || !answer) {
        setMessages((prev) => [
          ...prev,
          {
            id: `err-${Date.now()}`,
            role: 'assistant',
            content:
              error ||
              'Unable to generate an AI response right now. Check server AI configuration in Settings.',
            timestamp: new Date().toISOString(),
            isError: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `ai-${Date.now()}`,
            role: 'assistant',
            content: answer,
            timestamp: new Date().toISOString(),
          },
        ]);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    void sendQuestion(input);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <h1 className="text-2xl font-semibold text-white">AI Investigation Assistant</h1>
          <p className="mt-1 text-sm text-slate-400">
            Grounded in {transactions.length} loaded transaction records · Never fabricates IDs or claims confirmed fraud.
          </p>
        </div>
        <button
          type="button"
          onClick={() =>
            setMessages([
              {
                id: 'welcome-reset',
                role: 'assistant',
                content:
                  'Conversation cleared. Ask any question about your current transactions, flagged alerts, or suspicious patterns.',
                timestamp: new Date().toISOString(),
              },
            ])
          }
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
        >
          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
          Clear Chat
        </button>
      </div>

      {/* Suggested Investigation Prompts */}
      <section aria-label="Suggested investigation questions">
        <p className="text-xs text-slate-400 mb-2">Suggested analyst questions:</p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isLoading}
              onClick={() => void sendQuestion(prompt)}
              className="rounded-lg border border-slate-800 bg-[#111827] px-3 py-2 text-xs text-slate-300 hover:border-indigo-500/60 hover:text-white disabled:opacity-50 transition-colors text-left"
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>

      {/* Conversation Surface */}
      <section className="flex flex-col rounded-xl border border-slate-800 bg-[#111827] h-[540px]">
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex items-start gap-3 ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {msg.role === 'assistant' && (
                <div
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                    msg.isError
                      ? 'border-amber-500/40 bg-amber-500/10 text-amber-400'
                      : 'border-indigo-500/40 bg-indigo-600/20 text-indigo-300'
                  }`}
                >
                  {msg.isError ? (
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Bot className="h-4 w-4" aria-hidden="true" />
                  )}
                </div>
              )}

              <div
                className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  msg.role === 'user'
                    ? 'bg-indigo-600 text-white'
                    : msg.isError
                    ? 'border border-amber-500/30 bg-amber-500/10 text-amber-100'
                    : 'border border-slate-800 bg-[#0B1120] text-slate-200'
                }`}
              >
                {msg.content}
              </div>

              {msg.role === 'user' && (
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-slate-300">
                  <User className="h-4 w-4" aria-hidden="true" />
                </div>
              )}
            </div>
          ))}

          {isLoading && (
            <div className="flex items-start gap-3">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-indigo-500/40 bg-indigo-600/20 text-indigo-300">
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              </div>
              <div className="rounded-xl border border-slate-800 bg-[#0B1120] px-4 py-3 text-xs text-slate-400">
                Reviewing transaction context and preparing grounded explanation…
              </div>
            </div>
          )}
          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="border-t border-slate-800 p-4 flex items-center gap-3 bg-[#0F172A] rounded-b-xl"
        >
          <label htmlFor="assistant-input" className="sr-only">
            Ask the AI Investigation Assistant
          </label>
          <input
            id="assistant-input"
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask about a transaction ID, high-risk patterns, or investigation priorities…"
            disabled={isLoading}
            className="flex-1 rounded-lg border border-slate-700 bg-[#0B1120] px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={isLoading || !input.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Ask Assistant
          </button>
        </form>
      </section>
    </div>
  );
}
