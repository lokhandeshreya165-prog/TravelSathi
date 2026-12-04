import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bot, Send, Trash2, BookOpen } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { Badge, Card } from '../components/ui/Common';

interface ChatTurn {
  id?: number;
  role: 'user' | 'assistant';
  content: string;
  sources?: Array<{ title: string; source: string }>;
}

export const AssistantPage: React.FC = () => {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [messages, setMessages] = useState<ChatTurn[]>([]);
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [question, setQuestion] = useState('');
  const [language, setLanguage] = useState('en');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    api.get('/chatbot/suggestions').then((res) => setSuggestions(res.data.suggestions || []));
    if (user) {
      api.get('/chatbot/history').then((res) => setMessages(res.data || []));
    }
  }, [user]);

  const ask = async (qText: string) => {
    if (!qText.trim()) return;
    if (!user) {
      showToast('Please sign in to chat with the TravelSathi AI Assistant.', 'info');
      return;
    }
    const nextUserTurn: ChatTurn = { role: 'user', content: qText };
    setMessages((prev) => [...prev, nextUserTurn]);
    setQuestion('');
    setLoading(true);
    try {
      const res = await api.post('/chatbot/ask', { question: qText, language });
      setMessages((prev) => [
        ...prev,
        { role: 'assistant', content: res.data.answer, sources: res.data.sources },
      ]);
    } catch {
      showToast('Assistant request failed.', 'error');
    } finally {
      setLoading(false);
    }
  };

  const clearHistory = async () => {
    if (!user) return;
    await api.delete('/chatbot/history');
    setMessages([]);
    showToast('Chat history cleared.', 'info');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Badge variant="lavender">
            <Bot className="h-3.5 w-3.5" /> RAG Tourism Knowledge Assistant
          </Badge>
          <h1 className="mt-2 font-display text-3xl font-bold text-navy">AI Travel Assistant</h1>
          <p className="text-sm text-navy-muted">
            Retrieves verified destination, safety, and transport knowledge before answering.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="rounded-2xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-navy"
            aria-label="Response language"
          >
            <option value="en">English</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="mr">Marathi (मराठी)</option>
          </select>
          {user && (
            <button
              onClick={clearHistory}
              className="inline-flex items-center gap-1 rounded-2xl border border-stone-200 bg-white px-3 py-2 text-xs font-semibold text-navy-muted hover:text-coral-dark"
            >
              <Trash2 className="h-3.5 w-3.5" /> Clear Chat
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {suggestions.map((s) => (
          <button
            key={s}
            onClick={() => ask(s)}
            className="rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-xs font-semibold text-navy hover:bg-skyBlue-soft hover:border-skyBlue/40 transition-colors"
          >
            {s}
          </button>
        ))}
      </div>

      <Card className="p-5 flex flex-col h-[520px]">
        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {!user ? (
            <div className="h-full flex flex-col items-center justify-center text-center space-y-3">
              <Bot className="h-10 w-10 text-coral" />
              <p className="text-sm text-navy-muted">Sign in to start a personalized conversation with RAG citations.</p>
              <Link to="/login" className="rounded-2xl bg-coral px-5 py-2 text-xs font-bold text-white">
                Sign In
              </Link>
            </div>
          ) : messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-navy-muted text-sm">
              Ask any question about Indian destinations, budgets, trekking gear, or safety!
            </div>
          ) : (
            messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex flex-col ${m.role === 'user' ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm whitespace-pre-line ${
                    m.role === 'user'
                      ? 'bg-coral text-white'
                      : 'bg-skyBlue-soft/60 text-navy border border-skyBlue/20'
                  }`}
                >
                  {m.content}
                </div>
                {m.sources && m.sources.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[85%]">
                    {m.sources.slice(0, 3).map((src, sIdx) => (
                      <span
                        key={sIdx}
                        className="inline-flex items-center gap-1 rounded-lg bg-lavender-soft border border-lavender/30 px-2 py-0.5 text-[10px] font-medium text-navy"
                      >
                        <BookOpen className="h-2.5 w-2.5 text-lavender-dark" /> {src.title}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}
          {loading && <div className="text-xs text-navy-muted animate-pulse">Searching verified tourism knowledge base...</div>}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="mt-4 pt-3 border-t border-stone-200 flex gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask about destinations, budget under ₹10,000, packing tips..."
            className="flex-1 rounded-2xl border border-stone-200 bg-warmWhite px-4 py-2.5 text-sm focus:border-coral focus:outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-coral px-5 py-2.5 text-sm font-bold text-white hover:bg-coral-dark disabled:opacity-60"
          >
            <Send className="h-4 w-4" /> Send
          </button>
        </form>
      </Card>
    </div>
  );
};
