import { useCallback, useEffect, useRef, useState } from 'react';
import { get, post, del } from '../../lib/api';
import { useToast, Spinner } from '../../lib/ui';
import { IconMic, IconSend, IconVolume, IconSpark, IconTrash, IconPlus, IconRefresh } from '../../components/Icons';

const LANGS = [
  ['auto', 'Auto'],
  ['en', 'English'],
  ['sn', 'Shona'],
  ['nd', 'Ndebele'],
  ['sw', 'Swahili'],
  ['fr', 'French'],
  ['pt', 'Portuguese'],
  ['es', 'Spanish'],
];

const VOICE_LANG = { en: 'en-GB', sn: 'en-ZW', nd: 'en-ZW', sw: 'sw-KE', fr: 'fr-FR', pt: 'pt-PT', es: 'es-ES', auto: 'en-GB' };

const SUGGESTIONS = [
  'Mhoro, ndinoda kuziva mutengo weplan.',
  'Sawubona, ngifuna ukudayisa izinto.',
  'How do I create an invoice for a customer?',
  'Give me three marketing ideas for my shop.',
  'Bonjour, quel est le prix du plan Professional ?',
];

export default function SmartAI() {
  const { ok, err } = useToast();
  const [conversations, setConversations] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [quota, setQuota] = useState(null);
  const [language, setLanguage] = useState('auto');
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [listening, setListening] = useState(false);
  const [uncertain, setUncertain] = useState(null);
  const [voiceNotice, setVoiceNotice] = useState('');
  const [engine, setEngine] = useState('offline');
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);

  const loadConversations = useCallback(async () => {
    try { setConversations(await get('/ai/conversations')); } catch { /* ignore */ }
  }, []);

  const openConversation = useCallback(async (id) => {
    setLoading(true);
    try {
      const data = await get(`/ai/conversations/${id}`);
      setMessages(data.messages);
      setActiveId(id);
      setQuota(data.quota);
    } catch (e) {
      err(e.message);
    } finally {
      setLoading(false);
    }
  }, [err]);

  useEffect(() => {
    (async () => {
      const list = await get('/ai/conversations').catch(() => []);
      setConversations(list);
      if (list.length) await openConversation(list[0].id);
      else setLoading(false);
    })();
  }, [openConversation]);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, busy]);

  const speak = (text, lang) => {
    if (!('speechSynthesis' in window)) { setVoiceNotice('This browser cannot speak replies.'); return; }
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = VOICE_LANG[lang] || 'en-GB';
    u.rate = 0.98;
    window.speechSynthesis.speak(u);
  };

  const send = async (textOverride) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;
    setUncertain(null);
    setInput('');
    setBusy(true);
    const optimistic = { id: `tmp-${Date.now()}`, role: 'user', content: text, language };
    setMessages((m) => [...m, optimistic]);
    try {
      const res = await post('/ai/chat', { message: text, language, conversationId: activeId });
      setMessages((m) => [...m, { id: `a-${Date.now()}`, role: 'assistant', content: res.reply, language: res.language }]);
      setActiveId(res.conversationId);
      setQuota(res.quota);
      setEngine(res.engine);
      await loadConversations();
      speak(res.reply, res.language);
    } catch (e) {
      setMessages((m) => m.filter((x) => x.id !== optimistic.id));
      setInput(text);
      if (e.status === 402) err(e.message);
      else err(`Could not reach SMART AI: ${e.message}`);
    } finally {
      setBusy(false);
    }
  };

  const startListening = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setVoiceNotice('Voice input is not supported by this browser. Type your message instead.');
      return;
    }
    if (listening) { recognitionRef.current?.stop(); setListening(false); return; }
    const rec = new SR();
    rec.lang = VOICE_LANG[language] || 'en-GB';
    rec.interimResults = false;
    rec.maxAlternatives = 3;
    rec.onstart = () => { setListening(true); setVoiceNotice(''); };
    rec.onerror = (e) => {
      setListening(false);
      setVoiceNotice(e.error === 'not-allowed'
        ? 'Microphone permission was blocked. Allow it in your browser settings and try again.'
        : `Voice input stopped: ${e.error}. You can type instead.`);
    };
    rec.onend = () => setListening(false);
    rec.onresult = (event) => {
      const result = event.results[0];
      const best = result[0];
      const heard = (best.transcript || '').trim();
      if (!heard) return;
      // Uncertain speech is confirmed with the user before it is sent.
      if (best.confidence && best.confidence < 0.62) {
        setUncertain({ heard, alternatives: Array.from(result).map((r) => r.transcript).filter((t, i, a) => a.indexOf(t) === i) });
        setInput(heard);
      } else {
        setInput(heard);
        send(heard);
      }
    };
    recognitionRef.current = rec;
    try { rec.start(); } catch { setListening(false); }
  };

  const newChat = () => { setActiveId(null); setMessages([]); setUncertain(null); };

  const removeConversation = async (id, e) => {
    e.stopPropagation();
    try {
      await del(`/ai/conversations/${id}`);
      const list = conversations.filter((c) => c.id !== id);
      setConversations(list);
      if (activeId === id) { setActiveId(null); setMessages([]); }
      ok('Conversation deleted.');
    } catch (e2) { err(e2.message); }
  };

  return (
    <>
      <div className="row-between" style={{ flexWrap: 'wrap', gap: '0.8rem' }}>
        <div>
          <span className="eyebrow">ICEBACK SMART AI</span>
          <h1 style={{ fontSize: 'clamp(1.4rem, 2.4vw, 1.9rem)', marginTop: '0.3rem' }}>Ask anything, in your language.</h1>
          <p className="small muted">Type or speak. Replies can be read back out loud.</p>
        </div>
        <div className="row-wrap">
          <span className={`badge ${engine === 'provider' ? 'badge-ok' : 'badge-blue'}`}>
            {engine === 'provider' ? 'AI provider connected' : 'Offline engine — no credits needed'}
          </span>
          <button className="btn btn-ghost btn-sm" onClick={newChat}><IconPlus width="15" height="15" /> New chat</button>
        </div>
      </div>

      <div className="chat-wrap">
        <div className="panel chat-list-panel" style={{ padding: '0.7rem' }}>
          <div className="row-between" style={{ padding: '0.2rem 0.4rem 0.6rem' }}>
            <strong className="small">History</strong>
            <span className="tiny muted">{conversations.length}</span>
          </div>
          <div className="chat-list">
            {conversations.map((c) => (
              <div
                key={c.id}
                className={`chat-item${activeId === c.id ? ' active' : ''}`}
                onClick={() => openConversation(c.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => { if (e.key === 'Enter') openConversation(c.id); }}
              >
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.title}</span>
                <button className="btn btn-ghost btn-sm" onClick={(e) => removeConversation(c.id, e)} aria-label="Delete conversation" style={{ padding: '0.2rem' }}>
                  <IconTrash width="13" height="13" />
                </button>
              </div>
            ))}
            {!conversations.length ? <div className="tiny muted" style={{ padding: '0.5rem' }}>No conversations yet.</div> : null}
          </div>
        </div>

        <div className="panel chat-main" style={{ padding: '0.9rem' }}>
          <div className="row-between" style={{ gap: '0.6rem', flexWrap: 'wrap', paddingBottom: '0.6rem', borderBottom: '1px solid var(--border)' }}>
            <div className="chip-row">
              {LANGS.map(([v, l]) => (
                <button key={v} className={`lang-chip${language === v ? ' active' : ''}`} onClick={() => setLanguage(v)}>{l}</button>
              ))}
            </div>
            {quota ? (
              <span className="tiny muted">
                {quota.dayLimit < 0 ? 'Unlimited' : `${quota.usedToday}/${quota.dayLimit}`} today · {quota.plan}
              </span>
            ) : null}
          </div>

          <div className="chat-scroll" ref={scrollRef}>
            {loading ? <Spinner label="Loading conversation" /> : null}
            {!loading && !messages.length ? (
              <div className="empty" style={{ marginTop: '1.5rem' }}>
                <IconSpark />
                <strong>Mhoro! Sawubona! Hello!</strong>
                <span className="small">Ask a business question, get marketing ideas, or practise a language.</span>
                <div className="chip-row" style={{ justifyContent: 'center', marginTop: '0.6rem' }}>
                  {SUGGESTIONS.map((s) => (
                    <button key={s} className="chip" onClick={() => send(s)}>{s.length > 42 ? `${s.slice(0, 42)}…` : s}</button>
                  ))}
                </div>
              </div>
            ) : null}

            {messages.map((m) => (
              <div key={m.id} className={`bubble ${m.role === 'user' ? 'user' : 'ai'}`}>
                {m.content}
                {m.role === 'assistant' ? (
                  <span className="bubble-meta">
                    SMART AI · {(LANGS.find(([v]) => v === m.language)?.[1]) || 'English'}
                    <button
                      className="btn btn-ghost btn-sm"
                      style={{ marginLeft: '0.5rem', padding: '0.1rem 0.4rem', verticalAlign: 'middle' }}
                      onClick={() => speak(m.content, m.language)}
                      aria-label="Read this answer aloud"
                    >
                      <IconVolume width="13" height="13" />
                    </button>
                  </span>
                ) : null}
              </div>
            ))}
            {busy ? (
              <div className="bubble ai"><span className="row" style={{ gap: '0.5rem' }}><span className="spinner" /> thinking…</span></div>
            ) : null}
          </div>

          {uncertain ? (
            <div className="notice" style={{ marginBottom: '0.6rem' }}>
              <IconMic width="16" height="16" style={{ flex: 'none', marginTop: 2 }} />
              <div style={{ flex: 1 }}>
                <div className="small">I am not sure I heard you correctly. Did you mean:</div>
                <div className="row-wrap" style={{ marginTop: '0.4rem' }}>
                  {uncertain.alternatives.map((alt) => (
                    <button key={alt} className="chip" onClick={() => { setUncertain(null); setInput(alt); send(alt); }}>{alt}</button>
                  ))}
                </div>
                <button className="btn btn-ghost btn-sm" style={{ marginTop: '0.4rem' }} onClick={() => setUncertain(null)}>Type it myself</button>
              </div>
            </div>
          ) : null}

          {voiceNotice ? <div className="form-note" style={{ marginBottom: '0.4rem' }}>{voiceNotice}</div> : null}

          <form className="chat-input-row" onSubmit={(e) => { e.preventDefault(); send(); }}>
            <button
              type="button"
              className={`btn btn-ghost btn-icon mic-btn${listening ? ' recording' : ''}`}
              onClick={startListening}
              aria-label={listening ? 'Stop recording' : 'Speak your message'}
              title="Speak your message"
            >
              <IconMic />
            </button>
            <textarea
              className="textarea"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
              placeholder={listening ? 'Listening… speak now' : 'Type in Shona, English, Ndebele, Swahili, French, Portuguese or Spanish…'}
              aria-label="Message"
            />
            <button className="btn btn-primary" disabled={busy || !input.trim()} aria-label="Send message">
              <IconSend width="17" height="17" />
            </button>
          </form>
          <p className="tiny muted" style={{ marginTop: '0.35rem' }}>
            Spoken replies use your device voice. Shona and Ndebele voices may not be installed on every device —
            the text answer is always shown.
          </p>
        </div>
      </div>
    </>
  );
}
