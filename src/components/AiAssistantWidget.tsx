import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Send, Sparkles, Volume2, VolumeX, X, ShoppingBag } from 'lucide-react';
import { apiFetch } from '../lib/firebase';
import type { ActivePage, Product } from '../types';

interface ChatTurn {
  role: 'user' | 'assistant';
  message: string;
  recommendedProducts?: Array<{
    id: number;
    name: string;
    sellerName: string;
    effectivePrice: number;
    calories: number;
    proteinGrams: number;
    imageUrl: string;
  }>;
  pendingCartProduct?: {
    id: number;
    name: string;
    effectivePrice: number;
  } | null;
}

interface AiAssistantWidgetProps {
  isPageMode?: boolean;
  openDrawer: boolean;
  onToggleDrawer: (open: boolean) => void;
  lang: 'en' | 'ta';
  products: Product[];
  onAddProductById: (productId: number, qty?: number) => void;
  onNavigate: (page: ActivePage) => void;
  voiceTriggerSignal: number;
}

export const AiAssistantWidget: React.FC<AiAssistantWidgetProps> = ({
  isPageMode = false,
  openDrawer,
  onToggleDrawer,
  lang,
  onAddProductById,
  onNavigate,
  voiceTriggerSignal,
}) => {
  const [messages, setMessages] = useState<ChatTurn[]>([
    {
      role: 'assistant',
      message:
        lang === 'ta'
          ? 'வணக்கம்! நான் FoodieBot AI. உங்கள் உணவு தேவைகளைக் கேளுங்கள் அல்லது குரல் மூலம் ஆர்டர் செய்யுங்கள்.'
          : 'Welcome to the FoodieBot Culinary Concierge. Ask for signature chef plates, protein-rich selections, or speak directly into the microphone to place a voice order.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [ttsEnabled, setTtsEnabled] = useState(false);
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, loading, openDrawer]);

  const speakText = (text: string) => {
    if (!ttsEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[*#]/g, ''));
    utter.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    window.speechSynthesis.speak(utter);
  };

  const sendMessage = async (textToSend: string) => {
    const trimmed = textToSend.trim();
    if (!trimmed) return;

    const lower = trimmed.toLowerCase();
    if (lower.includes('open fitfuel') || lower.includes('go to fitfuel')) {
      onNavigate('fitfuel');
    } else if (lower.includes('open billing') || lower.includes('open cart')) {
      onNavigate('billing');
    } else if (lower.includes('my orders')) {
      onNavigate('orders');
    }

    const userTurn: ChatTurn = { role: 'user', message: trimmed };
    const nextHistory = [...messages, userTurn];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await apiFetch<{
        reply: string;
        recommendedProducts?: ChatTurn['recommendedProducts'];
        pendingCartProduct?: ChatTurn['pendingCartProduct'];
      }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: trimmed,
          lang,
          sessionId: 'foodiebot-web',
          history: nextHistory.slice(-6).map((m) => ({ role: m.role, message: m.message })),
        }),
      });

      const assistantTurn: ChatTurn = {
        role: 'assistant',
        message: res.reply,
        recommendedProducts: res.recommendedProducts,
        pendingCartProduct: res.pendingCartProduct,
      };
      setMessages((prev) => [...prev, assistantTurn]);
      speakText(res.reply);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          message: err instanceof Error ? err.message : 'Unable to reach FoodieBot AI right now.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const startVoiceRecognition = () => {
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown })
        .webkitSpeechRecognition;

    if (!SpeechRec) {
      setVoiceNote(
        'Browser speech recognition is unavailable here. Type your voice order directly below.',
      );
      return;
    }

    setVoiceNote(null);
    const recognition = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
      stop: () => void;
    };
    recognition.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    recognition.interimResults = false;
    recognition.onresult = (ev) => {
      const transcript = ev.results[0]?.[0]?.transcript;
      if (transcript) {
        setInput(transcript);
        void sendMessage(transcript);
      }
    };
    recognition.onerror = () => {
      setListening(false);
      setVoiceNote('Microphone access declined or unavailable — please type your request.');
    };
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  useEffect(() => {
    if (voiceTriggerSignal > 0) {
      onToggleDrawer(true);
      startVoiceRecognition();
    }
  }, [voiceTriggerSignal]);

  const panelContent = (
    <div
      className={`flex flex-col bg-white dark:bg-[#202020] ${
        isPageMode
          ? 'mx-auto h-[72vh] max-w-4xl rounded-2xl border border-[#DED4C1] shadow-lg dark:border-[#2E2E2E]'
          : 'h-full w-full'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between border-b border-[#2E2E2E] bg-[#171717] px-5 py-3.5 text-[#F5F0E6]">
        <div className="flex items-center gap-2.5">
          <Sparkles className="h-4 w-4 text-[#D4AF37]" />
          <div>
            <h2 className="font-display text-base font-bold text-[#D4AF37]">
              FoodieBot AI &amp; Voice Concierge
            </h2>
            <p className="text-[11px] text-[#A8A29E]">
              Live menu intelligence · Confirmation required before billing
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setTtsEnabled((v) => !v)}
            aria-label={ttsEnabled ? 'Disable spoken replies' : 'Enable spoken replies'}
            className="rounded-lg p-1.5 hover:bg-white/10"
            title="Read responses aloud"
          >
            {ttsEnabled ? <Volume2 className="h-4 w-4 text-[#D4AF37]" /> : <VolumeX className="h-4 w-4" />}
          </button>
          {!isPageMode && (
            <button
              type="button"
              onClick={() => onToggleDrawer(false)}
              aria-label="Close AI Food Assistant"
              className="rounded-lg p-1.5 hover:bg-white/10"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 border-b border-[#DED4C1] bg-[#F5F0E6] px-4 py-2.5 dark:border-[#2E2E2E] dark:bg-[#171717]">
        {[
          'Suggest a healthy dinner under ₹150',
          'High protein non-veg meals',
          'Find homemade vegetarian dishes',
          'Add the paneer salad to cart',
        ].map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => void sendMessage(q)}
            className="rounded-md border border-[#DED4C1] bg-white px-2.5 py-1 text-[11px] font-medium text-[#171717] transition-colors hover:border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#171717] dark:border-[#2E2E2E] dark:bg-[#202020] dark:text-[#F5F0E6]"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-4 overflow-y-auto p-4">
        {messages.map((m, idx) => (
          <div
            key={idx}
            className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
          >
            <div
              className={`max-w-[85%] whitespace-pre-line rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'bg-[#D4AF37] font-medium text-[#171717]'
                  : 'border border-[#DED4C1] bg-[#F5F0E6] text-[#171717] dark:border-[#2E2E2E] dark:bg-[#171717] dark:text-[#F5F0E6]'
              }`}
            >
              {m.message.replace(/\*\*/g, '')}
            </div>

            {m.recommendedProducts && m.recommendedProducts.length > 0 && (
              <div
                className={`mt-2 grid w-full grid-cols-1 gap-2 ${
                  isPageMode ? 'max-w-[92%] sm:grid-cols-2' : 'max-w-full'
                }`}
              >
                {m.recommendedProducts.map((prod) => (
                  <div
                    key={prod.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#DED4C1] bg-white p-2.5 text-xs dark:border-[#2E2E2E] dark:bg-[#171717]"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-[#171717] dark:text-[#F5F0E6]">
                        {prod.name}
                      </p>
                      <p className="font-mono-num text-[11px] text-[#57534E] dark:text-[#A8A29E]">
                        ₹{prod.effectivePrice} · {prod.proteinGrams}g protein · {prod.calories} kcal
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddProductById(prod.id, 1)}
                      className="flex shrink-0 items-center gap-1 rounded-lg bg-[#D4AF37] px-2.5 py-1.5 text-[11px] font-semibold text-[#171717] hover:bg-[#e1be4c]"
                    >
                      <ShoppingBag className="h-3 w-3" />
                      <span>Confirm &amp; Add</span>
                    </button>
                  </div>
                ))}
              </div>
            )}

            {m.pendingCartProduct && (
              <div className="mt-2 flex items-center gap-3 rounded-xl border border-[#D4AF37]/45 bg-[#D4AF37]/12 px-3.5 py-2 text-xs">
                <span className="font-semibold">
                  Ready to add {m.pendingCartProduct.name} (₹{m.pendingCartProduct.effectivePrice})?
                </span>
                <button
                  type="button"
                  onClick={() => onAddProductById(m.pendingCartProduct!.id, 1)}
                  className="rounded-md bg-[#D4AF37] px-3 py-1 font-semibold text-[#171717]"
                >
                  Confirm &amp; Add to Cart
                </button>
              </div>
            )}
          </div>
        ))}
        {loading && (
          <div className="text-xs font-medium text-[#8B6B15] dark:text-[#D4AF37]">
            Curating menu matches &amp; nutrition details...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {voiceNote && (
        <div className="border-t border-[#DED4C1] bg-amber-500/10 px-4 py-1.5 text-[11px] text-amber-800 dark:border-[#2E2E2E] dark:text-[#D4AF37]">
          {voiceNote}
        </div>
      )}

      {/* Input & Voice Ordering Mic */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage(input);
        }}
        className="flex items-center gap-2 border-t border-[#DED4C1] p-3 dark:border-[#2E2E2E]"
      >
        <button
          type="button"
          onClick={() => (listening ? recognitionRef.current?.stop() : startVoiceRecognition())}
          aria-label={listening ? 'Stop voice input' : 'Speak food order'}
          className={`rounded-lg p-2.5 transition-colors ${
            listening
              ? 'bg-red-600 text-white'
              : 'border border-[#D4AF37]/50 text-[#8B6B15] hover:bg-[#D4AF37] hover:text-[#171717] dark:text-[#D4AF37] dark:hover:text-[#171717]'
          }`}
        >
          {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
        </button>
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask for signature dishes, protein meals, or voice order..."
          aria-label="Message FoodieBot AI Assistant"
          className="flex-1 rounded-lg border border-[#DED4C1] bg-white px-3 py-2 text-sm focus:border-[#D4AF37] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#171717]"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          aria-label="Send message to AI Assistant"
          className="rounded-lg bg-[#D4AF37] p-2.5 text-[#171717] hover:bg-[#e1be4c] disabled:opacity-50"
        >
          <Send className="h-4 w-4" />
        </button>
      </form>
    </div>
  );

  if (isPageMode) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="mb-5 text-center">
          <h1 className="font-display text-3xl font-bold text-[#171717] dark:text-[#F5F0E6]">
            AI Culinary Concierge &amp; Voice Ordering
          </h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#A8A29E]">
            Powered by Gemini over live restaurant &amp; kitchen inventory — nutritional figures are estimates
          </p>
        </div>
        {panelContent}
      </div>
    );
  }

  return (
    <>
      {!openDrawer && (
        <button
          type="button"
          onClick={() => onToggleDrawer(true)}
          aria-label="Open AI Food Assistant"
          className="fixed bottom-5 right-5 z-40 hidden md:flex items-center gap-2 rounded-xl bg-[#D4AF37] px-4 py-3 text-sm font-semibold text-[#171717] shadow-xl transition-transform hover:-translate-y-0.5 hover:bg-[#e1be4c]"
        >
          <Sparkles className="h-4 w-4 text-[#171717]" />
          <span>AI Food Chef</span>
        </button>
      )}

      {openDrawer && (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="FoodieBot AI Assistant Drawer"
          className="fixed bottom-18 right-4 z-50 h-[520px] max-h-[75vh] w-[calc(100vw-2rem)] max-w-md overflow-hidden rounded-2xl border border-[#D4AF37]/40 shadow-2xl md:bottom-4 md:h-[560px]"
        >
          {panelContent}
        </div>
      )}
    </>
  );
};
