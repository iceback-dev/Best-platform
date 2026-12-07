import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api';
import { useAuth } from '../lib/auth';
import { relative } from '../lib/format';
import { Badge, Empty, PageHead } from '../components/UI';
import Icon from '../components/Icon';

export default function AI() {
  const { user } = useAuth();
  const [status, setStatus] = useState(null);
  const [conversations, setConversations] = useState([]);
  const [active, setActive] = useState(null);
  const [messages, setMessages] = useState([]);
  const [language, setLanguage] = useState('en');
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [listening, setListening] = useState(false);
  const [speakReplies, setSpeakReplies] = useState(false);
  const scrollRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    api('/ai/status').then(setStatus).catch(() => {});
    api('/ai/conversations').then((d) => setConversations(d.items)).catch(() => {});
  }, []);

  useEffect(() => {
    if (!active) { setMessages([]); return; }
    api(`/ai/conversations/${active}`).then((d) => {
      setMessages(d.messages);
      setLanguage(d.conversation.language || 'en');
    }).catch(() => {});
  }, [active]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' });
  }, [messages, sending]);

  const startNew = () => {
    setActive(null);
    setMessages([]);
    setError(null);
  };

  const speak = (text) => {
    if (!speakReplies || !('speechSynthesis' in window)) return;
    const utterance = new SpeechSynthesisUtterance(text);
    const lang = status?.languages?.find((l) => l.code === language);
    utterance.lang = lang?.voice || 'en-US';
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(utterance);
  };

  const send = async (e) => {
    e?.preventDefault();
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);
    setInput('');
    const optimistic = { id: `tmp-${Date.now()}`, role: 'user', content: text, created_at: new Date().toISOString() };
    setMessages((m) => [...m, optimistic]);
    try {
      const res = await api('/ai/chat', {
        method: 'POST',
        body: { message: text, language, conversation_id: active || undefined },
      });
      setActive(res.conversation_id);
      setMessages((m) => [...m, res.message]);
      speak(res.message.content);
      api('/ai/conversations').then((d) => setConversations(d.items)).catch(() => {});
    } catch (err) {
      setError(err);
      setMessages((m) => m.filter((msg) => msg.id !== optimistic.id));
      setInput(text);
    } finally {
      setSending(false);
    }
  };

  const toggleMic = () => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      setError(new Error('This browser does not support speech recognition. You can still type your question.'));
      return;
    }
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const recognition = new SR();
    recognition.lang = status?.languages?.find((l) => l.code === language)?.voice || 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      if (event.results[0][0].confidence !== undefined && event.results[0][0].confidence < 0.6) {
        setError(new Error('That was not clear. Check the text before sending — press send when it is right.'));
      }
    };
    recognition.onerror = () => setListening(false);
    recognition.onend = () => setListening(false);
    recognitionRef.current = recognition;
    recognition.start();
    setListening(true);
  };

  const deleteConversation = async (id) => {
    if (!window.confirm('Delete this conversation?')) return;
    await api(`/ai/conversations/${id}`, { method: 'DELETE' }).catch(() => {});
    setConversations((c) => c.filter((x) => x.id !== id));
    if (active === id) startNew();
  };

  return (
    <div>
      <PageHead
        title="ICEBACK SMART AI"
        subtitle="One assistant for business advice, writing, translation, coding and learning."
        actions={<button className="btn btn-primary btn-sm" onClick={startNew}><Icon name="plus" size={14} /> New conversation</button>}
      />

      {status && !status.connected && (
        <div className="alert warn mb">
          <Icon name="wifi" size={18} />
          <div className="grow">
            <div className="bold">SMART AI is NOT CONNECTED</div>
            <div className="small">
              {status.note}
              {user?.role === 'admin' && <> <Link className="link" to="/app/admin/integrations">Open integrations</Link>.</>}
            </div>
          </div>
          <Badge tone="red">not connected</Badge>
        </div>
      )}

      <div className="grid" style={{ gridTemplateColumns: '260px 1fr', alignItems: 'start' }}>
        <aside className="card tight" style={{ maxHeight: 620, overflowY: 'auto' }}>
          <div className="tiny muted mb">Conversations</div>
          {conversations.length === 0 && <p className="small muted">No conversations yet.</p>}
          {conversations.map((c) => (
            <div key={c.id} className="row between" style={{ padding: '6px 0' }}>
              <button
                className="btn btn-ghost btn-sm"
                style={{ justifyContent: 'flex-start', flex: 1, overflow: 'hidden' }}
                onClick={() => setActive(c.id)}
              >
                <span className="truncate">{c.title || 'Conversation'}</span>
              </button>
              <button className="btn btn-sm btn-ghost" onClick={() => deleteConversation(c.id)} aria-label="Delete conversation">
                <Icon name="trash" size={13} />
              </button>
            </div>
          ))}
        </aside>

        <div className="card" style={{ display: 'flex', flexDirection: 'column', height: 620 }}>
          <div className="row between wrap mb">
            <div className="row">
              <select className="select" style={{ width: 170 }} value={language} onChange={(e) => setLanguage(e.target.value)} aria-label="Language">
                {(status?.languages || [{ code: 'en', name: 'English' }]).map((l) => (
                  <option key={l.code} value={l.code}>{l.name}</option>
                ))}
              </select>
              <label className="checkbox small">
                <input type="checkbox" checked={speakReplies} onChange={(e) => setSpeakReplies(e.target.checked)} />
                Speak replies
              </label>
            </div>
            <span className="tiny muted">{status?.connected ? `Model: ${status.model}` : 'No provider key'}</span>
          </div>

          <div ref={scrollRef} style={{ flex: 1, overflowY: 'auto', paddingRight: 6 }}>
            {messages.length === 0 && (
              <Empty
                icon="sparkles"
                title="Ask SMART AI anything about your work"
                text={status?.connected
                  ? 'Try: “Write a polite WhatsApp reply to a customer asking for a discount.” The assistant cannot see your records, so paste any figures you want it to use.'
                  : 'The assistant will start answering as soon as an administrator connects an AI provider.'}
              />
            )}
            {messages.map((m) => (
              <div key={m.id} style={{ display: 'flex', justifyContent: m.role === 'user' ? 'flex-end' : 'flex-start', margin: '10px 0' }}>
                <div style={{
                  maxWidth: '82%', padding: '10px 13px', borderRadius: 14,
                  background: m.role === 'user' ? 'linear-gradient(120deg, var(--blue), var(--purple))' : 'var(--surface-2)',
                  color: m.role === 'user' ? '#fff' : 'var(--text)',
                  border: m.role === 'user' ? 'none' : '1px solid var(--line)',
                  whiteSpace: 'pre-wrap', fontSize: '0.9rem',
                }}>
                  {m.content}
                  <div className="tiny" style={{ opacity: 0.65, marginTop: 4 }}>{relative(m.created_at)}</div>
                </div>
              </div>
            ))}
            {sending && <div className="small muted" style={{ padding: 8 }}>SMART AI is thinking…</div>}
          </div>

          {error && <div className="alert error mt">{error.message}</div>}

          <form className="row mt" onSubmit={send} style={{ gap: 8 }}>
            <button
              type="button"
              className={`icon-btn ${listening ? 'active' : ''}`}
              onClick={toggleMic}
              aria-label={listening ? 'Stop recording' : 'Dictate a question'}
              style={listening ? { borderColor: 'var(--red)', color: 'var(--red)' } : undefined}
              disabled={!status?.connected}
            >
              <Icon name={listening ? 'close' : 'play'} size={16} />
            </button>
            <input
              className="input grow"
              placeholder={status?.connected ? (listening ? 'Listening…' : 'Ask anything…') : 'Connect an AI provider to chat'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={!status?.connected || sending}
              aria-label="Message"
            />
            <button className="btn btn-primary" disabled={!status?.connected || sending || !input.trim()}>Send</button>
          </form>
          <p className="tiny muted" style={{ marginTop: 6 }}>
            Voice input uses your browser's speech recognition. Nothing is recorded by ICEBACK. The assistant has no
            access to your business records and cannot perform payments or deletions.
          </p>
        </div>
      </div>
    </div>
  );
}
