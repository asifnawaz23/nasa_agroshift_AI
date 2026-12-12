import { useEffect, useRef, useState } from 'react';
import { useSelector } from 'react-redux';
import {
  deleteConversation,
  getConversation,
  listConversations,
  sendChatMessage,
} from '../services/api';
import { CHAT_LANGUAGES, detectLanguage } from '../utils/language';
import { useVoice } from '../hooks/useVoice';
import Icon from './ui/Icon';

/*
  Farm assistant chat (POST /api/chat/) with voice.
  - Replies in the language you write in (Auto), or the one you pick.
  - Microphone: speak your question; speaker: hear the answer (browser Web Speech API).
  Props:
    analysis – latest analysis (or null) so answers can use it
*/

const SUGGESTIONS = [
  'Tell me about wheat',
  'گندم کے بارے میں بتائیں',
  'چاول کو کتنا پانی چاہیے؟',
  'Which strategy is best for my farm?',
];

const WELCOME = {
  from: 'bot',
  lang: 'en',
  welcome: true,
  text: "Hello. Ask about crops, soil, water or your farm's analysis, in English, اردو, سنڌي or پنجابی. You can also use the microphone to speak.",
};

export default function ChatPanel({ analysis }) {
  const [messages, setMessages] = useState([WELCOME]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [langMode, setLangMode] = useState('auto'); // 'auto' or a fixed language code
  const [lastLang, setLastLang] = useState('ur'); // language the mic uses in Auto mode
  const [voiceReplies, setVoiceReplies] = useState(false);
  const [notice, setNotice] = useState('');
  const listRef = useRef(null);
  const voice = useVoice();

  // Saved chats (only when logged in — the backend stores them per user)
  const isLoggedIn = useSelector((s) => s.auth.isAuthenticated);
  const [conversationId, setConversationId] = useState(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');

  const micLang = langMode === 'auto' ? lastLang : langMode;

  const openHistory = async () => {
    setHistoryOpen(true);
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await listConversations();
      setConversations(data.results ?? []);
    } catch (err) {
      setHistoryError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  };

  // Load a saved chat back into the window and keep adding to it
  const loadConversation = async (id) => {
    setHistoryLoading(true);
    setHistoryError('');
    try {
      const data = await getConversation(id);
      voice.stopSpeaking();
      setMessages([
        WELCOME,
        ...data.messages.map((m) => ({
          from: m.role === 'user' ? 'me' : 'bot',
          text: m.content,
          lang: m.lang in CHAT_LANGUAGES ? m.lang : 'en',
        })),
      ]);
      setConversationId(id);
      setHistoryOpen(false);
    } catch (err) {
      setHistoryError(err.message);
    } finally {
      setHistoryLoading(false);
    }
  };

  const removeConversation = async (id) => {
    if (!window.confirm('Delete this conversation? This cannot be undone.')) return;
    try {
      await deleteConversation(id);
      setConversations((list) => list.filter((c) => c.id !== id));
      if (id === conversationId) newChat();
    } catch (err) {
      setHistoryError(err.message);
    }
  };

  const newChat = () => {
    voice.stopSpeaking();
    setMessages([WELCOME]);
    setConversationId(null);
    setHistoryOpen(false);
    setNotice('');
  };

  // Keep the newest message in view
  useEffect(() => {
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages]);

  const speakReply = (text, lang, id) => {
    const ok = voice.speak(text, CHAT_LANGUAGES[lang].speech, id);
    if (!ok) {
      setNotice(
        `No ${CHAT_LANGUAGES[lang].label} voice is installed on this device. ` +
          'Try Microsoft Edge, or add the language under Windows Settings → Time & language → Speech.'
      );
    }
  };

  const send = async (text) => {
    const message = text.trim();
    if (!message || sending) return;

    const lang = langMode === 'auto' ? detectLanguage(message) : langMode;
    setLastLang(lang);
    setNotice('');

    // Conversation so far (without the welcome text and error bubbles) + the new question
    const history = [
      ...messages
        .filter((m) => !m.welcome && !m.error)
        .map((m) => ({ role: m.from === 'me' ? 'user' : 'assistant', content: m.text })),
      { role: 'user', content: message },
    ];

    setMessages((m) => [...m, { from: 'me', text: message, lang }]);
    setInput('');
    setSending(true);

    try {
      const data = await sendChatMessage(history, analysis, lang, conversationId);
      const reply = data.reply;
      if (data.conversation_id) setConversationId(data.conversation_id); // saved on the server
      setMessages((m) => [...m, { from: 'bot', text: reply, lang }]);
      // The reply's position: current messages + the question just added
      if (voiceReplies) speakReply(reply, lang, messages.length + 1);
    } catch (err) {
      setMessages((m) => [...m, { from: 'bot', text: err.message, error: true, lang: 'en' }]);
    } finally {
      setSending(false);
    }
  };

  const toggleMic = () => {
    if (voice.listening) {
      voice.stopListening();
      return;
    }
    setNotice('');
    voice.stopSpeaking();
    voice.listen(CHAT_LANGUAGES[micLang].speech, {
      onInterim: setInput,
      onFinal: (text) => send(text), // send as soon as you stop talking
      onError: setNotice,
    });
  };

  return (
    <div className="relative bg-white border border-slate-200 rounded-xl overflow-hidden">
      {/* Saved chats bar (logged-in users) */}
      {isLoggedIn && (
        <div className="flex items-center justify-between gap-3 px-5 py-2.5 bg-slate-50 border-b border-slate-200">
          <p className="flex items-center gap-1.5 text-xs text-slate-500 truncate">
            {conversationId && <Icon name="save" className="w-3.5 h-3.5" />}
            {conversationId ? 'Saved to your history' : 'New conversation'}
          </p>
          <div className="flex gap-2 shrink-0">
            <button
              type="button"
              onClick={newChat}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              <Icon name="plus" className="w-3.5 h-3.5" /> New chat
            </button>
            <button
              type="button"
              onClick={() => (historyOpen ? setHistoryOpen(false) : openHistory())}
              aria-expanded={historyOpen}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50"
            >
              <Icon name="history" className="w-3.5 h-3.5" /> History
            </button>
          </div>
        </div>
      )}

      {/* History panel — slides over the chat */}
      {historyOpen && (
        <div className="absolute inset-x-0 top-[49px] bottom-0 z-10 flex flex-col bg-white">
          <div className="flex items-center justify-between px-5 py-3 border-b border-slate-100">
            <p className="text-sm font-semibold text-slate-900">Your conversations</p>
            <button
              type="button"
              onClick={() => setHistoryOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
              aria-label="Close history"
            >
              <Icon name="x" className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto">
            {historyLoading && <p className="px-5 py-4 text-sm text-slate-500">Loading…</p>}
            {historyError && <p className="px-5 py-4 text-sm text-red-700">{historyError}</p>}
            {!historyLoading && !historyError && conversations.length === 0 && (
              <p className="px-5 py-8 text-sm text-center text-slate-500">
                No saved conversations yet. Ask a question and it will appear here.
              </p>
            )}
            <ul className="divide-y divide-slate-100">
              {conversations.map((c) => (
                <li
                  key={c.id}
                  className={`flex items-center gap-2 px-5 py-3 hover:bg-slate-50 ${
                    c.id === conversationId ? 'bg-emerald-50/60' : ''
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => loadConversation(c.id)}
                    className="flex-1 min-w-0 text-left"
                  >
                    <p dir="auto" className="text-sm font-medium text-slate-800 truncate">
                      {c.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {new Date(c.updated_at).toLocaleString()} · {c.message_count} messages
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeConversation(c.id)}
                    className="shrink-0 p-2 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50"
                    aria-label={`Delete conversation: ${c.title}`}
                    title="Delete"
                  >
                    <Icon name="trash" className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Toolbar: language + voice replies */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 border-b border-slate-100">
        <div className="flex flex-wrap p-1 bg-slate-100 rounded-lg" role="group" aria-label="Reply language">
          {[['auto', 'Auto'], ...Object.entries(CHAT_LANGUAGES).map(([k, v]) => [k, v.label])].map(
            ([code, label]) => (
              <button
                key={code}
                type="button"
                onClick={() => setLangMode(code)}
                aria-pressed={langMode === code}
                className={`px-3 py-1 text-xs font-medium rounded-md transition ${
                  langMode === code ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'
                }`}
                title={code === 'auto' ? 'Reply in the language you write in' : undefined}
              >
                {label}
              </button>
            )
          )}
        </div>

        {voice.canSpeak && (
          <label className="flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={voiceReplies}
              onChange={(e) => {
                setVoiceReplies(e.target.checked);
                if (!e.target.checked) voice.stopSpeaking();
              }}
              className="w-4 h-4 accent-emerald-700"
            />
            Read replies aloud
          </label>
        )}
      </div>

      {/* Messages */}
      <div ref={listRef} className="h-80 overflow-y-auto p-5 space-y-3 bg-slate-50">
        {messages.map((m, i) => {
          const rtl = CHAT_LANGUAGES[m.lang]?.rtl;
          return (
            <div key={i} className={`flex items-end gap-1.5 ${m.from === 'me' ? 'justify-end' : 'justify-start'}`}>
              <div
                dir="auto"
                className={`max-w-[80%] px-4 py-2.5 rounded-lg ${rtl ? 'text-base leading-loose' : 'text-sm leading-relaxed'} ${
                  m.from === 'me'
                    ? 'bg-emerald-800 text-white'
                    : m.error
                      ? 'bg-red-50 text-red-700 border border-red-200'
                      : 'bg-white text-slate-800 border border-slate-200'
                }`}
              >
                {m.text}
              </div>

              {/* Listen to this reply */}
              {m.from === 'bot' && !m.error && voice.canSpeak && (
                <button
                  type="button"
                  onClick={() =>
                    voice.speakingId === i ? voice.stopSpeaking() : speakReply(m.text, m.lang, i)
                  }
                  className={`shrink-0 p-1.5 rounded-md transition ${
                    voice.speakingId === i ? 'bg-emerald-50 text-emerald-700' : 'text-slate-400 hover:text-slate-700 hover:bg-slate-100'
                  }`}
                  aria-label={voice.speakingId === i ? 'Stop reading' : 'Read aloud'}
                  title={voice.speakingId === i ? 'Stop' : 'Read aloud'}
                >
                  <Icon name={voice.speakingId === i ? 'stop' : 'speaker'} className="w-4 h-4" />
                </button>
              )}
            </div>
          );
        })}
        {sending && (
          <div className="flex justify-start">
            <div className="px-4 py-2.5 rounded-lg bg-white border border-slate-200 text-sm text-slate-400">
              Typing…
            </div>
          </div>
        )}
      </div>

      {/* Voice / permission notices */}
      {notice && (
        <p className="mx-5 mt-3 px-3 py-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md" role="status">
          {notice}
        </p>
      )}

      {/* Suggestions */}
      <div className="flex flex-wrap gap-2 px-5 pt-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            dir="auto"
            onClick={() => send(s)}
            disabled={sending}
            className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-50"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
        className="flex gap-2 p-4 border-t border-slate-100 mt-3"
      >
        {voice.canListen && (
          <button
            type="button"
            onClick={toggleMic}
            disabled={sending}
            className={`relative shrink-0 w-10 h-10 flex items-center justify-center rounded-md border transition ${
              voice.listening
                ? 'bg-red-600 border-red-600 text-white'
                : 'bg-white border-slate-300 text-slate-600 hover:text-slate-900 hover:border-slate-400'
            } disabled:opacity-50`}
            aria-label={voice.listening ? 'Stop listening' : `Speak (${CHAT_LANGUAGES[micLang].label})`}
            title={voice.listening ? 'Stop listening' : `Speak — listening in ${CHAT_LANGUAGES[micLang].label}`}
          >
            {voice.listening && <span className="absolute inset-0 rounded-md bg-red-400 animate-ping opacity-30" />}
            <svg viewBox="0 0 24 24" className="relative w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
            </svg>
          </button>
        )}
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          dir="auto"
          placeholder={voice.listening ? 'Listening…' : 'Type your question… / سوال لکھیں…'}
          aria-label="Chat message"
          className="flex-1 min-w-0 px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-emerald-600/30 focus:border-emerald-600"
        />
        <button
          type="submit"
          disabled={sending || !input.trim()}
          className="px-5 py-2 text-sm font-medium text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}
