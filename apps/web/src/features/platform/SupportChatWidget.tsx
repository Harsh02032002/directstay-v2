import React, { useEffect, useRef, useState } from 'react';
import { Bot, Headset, MessageCircle, Send, X } from 'lucide-react';
import { platformApi, type ChatMessage, type SupportChat } from './platformApi';

interface Line {
  id: string;
  from: 'me' | 'bot' | 'agent' | 'system';
  text: string;
  name?: string;
}

const toLine = (m: ChatMessage): Line => ({
  id: m.id,
  from: m.from === 'hotel' ? 'me' : m.from === 'agent' ? 'agent' : 'system',
  text: m.text,
  name: m.name,
});

/** Floating help chat for hotel users: answers from the help bot, and a live agent on request. */
export function SupportChatWidget({ hotelName, userName }: { hotelName?: string; userName?: string }) {
  const [open, setOpen] = useState(false);
  const [botLines, setBotLines] = useState<Line[]>([
    { id: 'hello', from: 'bot', text: 'Namaste! I am the DirectStay help bot. Ask how to do something, or talk to a live agent.' },
  ]);
  const [suggestions, setSuggestions] = useState<string[]>(['How to check in a guest?', 'How to take a payment?', 'Where do I add the GST number?']);
  const [chat, setChat] = useState<SupportChat | null>(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  // Pick up an open live chat (also after a page reload) and poll it while the panel is open.
  useEffect(() => {
    if (!open) return;
    const load = () =>
      platformApi
        .myChat()
        .then((r) =>
          setChat((prev) => {
            if (prev && !r.chat) {
              setBotLines((l) => [...l, { id: `closed${Date.now()}`, from: 'system', text: 'Support closed the live chat. The help bot is back.' }]);
            }
            return r.chat;
          }),
        )
        .catch(() => {});
    load();
    const t = window.setInterval(load, 4000);
    return () => window.clearInterval(t);
  }, [open]);

  const lines: Line[] = chat ? [...botLines, ...(chat.messages || []).map(toLine)] : botLines;
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [lines.length, open]);

  const ask = async (q: string) => {
    const question = q.trim();
    if (!question || busy) return;
    setText('');
    setError('');
    setBusy(true);
    try {
      if (chat) {
        const r = await platformApi.sendHotelMessage(chat.id, question, userName || '');
        setChat(r.chat);
      } else {
        setBotLines((l) => [...l, { id: `q${Date.now()}`, from: 'me', text: question }]);
        const r = await platformApi.askBot(question);
        setBotLines((l) => [...l, { id: `a${Date.now()}`, from: 'bot', text: r.answer }]);
        setSuggestions(r.suggestions || []);
      }
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const callAgent = async () => {
    setBusy(true);
    setError('');
    try {
      const lastQuestion = [...botLines].reverse().find((l) => l.from === 'me')?.text;
      const r = await platformApi.startChat(lastQuestion || 'I need help from a live agent.', hotelName || '', userName || '');
      setChat(r.chat);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  };

  const endChat = async () => {
    if (!chat) return;
    try {
      await platformApi.closeMyChat(chat.id);
    } catch {
      /* already closed */
    }
    setChat(null);
    setBotLines((l) => [...l, { id: `end${Date.now()}`, from: 'system', text: 'Live chat ended. The help bot is back.' }]);
  };

  const status = chat?.status === 'waiting' ? 'Waiting for an agent…' : chat?.status === 'active' ? `Chatting with ${chat.assignedTo}` : 'Help bot';

  return (
    <>
      {!open && (
        <button
          onClick={() => setOpen(true)}
          className="no-print fixed bottom-[140px] right-3.5 z-[36] flex h-12 w-12 items-center justify-center rounded-full border border-[#EAE3D6] bg-white text-[color:var(--ds-accent-dark,#8B691E)] shadow-lg shadow-black/10 transition hover:scale-105 md:bottom-[88px] md:right-5"
          aria-label="Open help chat"
          title="Help & live chat"
        >
          <MessageCircle size={22} />
        </button>
      )}
      {open && (
        <div className="no-print fixed bottom-3 right-3 z-[60] flex h-[min(580px,calc(100vh-24px))] w-[min(380px,calc(100vw-24px))] flex-col overflow-hidden rounded-3xl border border-[#EAE3D6] bg-white shadow-2xl shadow-black/15">
          <div className="flex items-center justify-between border-b border-[#F1ECE2] bg-white px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#FBF5E6] text-[color:var(--ds-accent-dark,#8B691E)]">
                {chat ? <Headset size={18} /> : <Bot size={18} />}
              </span>
              <div>
                <p className="text-sm font-semibold text-[#24201B]">DirectStay Support</p>
                <p className="flex items-center gap-1 text-[11px] text-[#7B7468]">
                  <span className={`h-1.5 w-1.5 rounded-full ${chat?.status === 'waiting' ? 'bg-amber-500' : 'bg-emerald-500'}`} />
                  {status}
                </p>
              </div>
            </div>
            <button onClick={() => setOpen(false)} aria-label="Close chat" className="rounded-full p-1.5 text-[#7B7468] hover:bg-[#F7F2E7]">
              <X size={18} />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto bg-[#FBFAF7] p-4">
            {lines.map((l) => (
              <div key={l.id} className={l.from === 'me' ? 'text-right' : l.from === 'system' ? 'text-center' : 'text-left'}>
                {l.from === 'system' ? (
                  <span className="rounded-full bg-[#F3F0EA] px-3 py-1 text-[11px] text-[#6F685E]">{l.text}</span>
                ) : (
                  <div
                    className={`inline-block max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3.5 py-2 text-left text-[13px] leading-relaxed ${
                      l.from === 'me' ? 'rounded-br-md bg-[#F5E9CE] text-[#3F2E0B]' : 'rounded-bl-md border border-[#F1ECE2] bg-white text-[#24201B] shadow-sm'
                    }`}
                  >
                    {l.from === 'agent' && <p className="mb-0.5 text-[10px] font-semibold text-[color:var(--ds-accent-dark,#8B691E)]">{l.name} · Support</p>}
                    {l.text}
                  </div>
                )}
              </div>
            ))}
            {!chat && suggestions.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {suggestions.map((s) => (
                  <button key={s} onClick={() => ask(s)} className="rounded-full border border-[#E7D7B2] bg-white px-3 py-1.5 text-xs text-[#5A3F0D] hover:bg-[#FBF5E6]">
                    {s}
                  </button>
                ))}
              </div>
            )}
            <div ref={endRef} />
          </div>

          {error && <p className="bg-red-50 px-3 py-1 text-xs text-red-700">{error}</p>}
          {!chat ? (
            <button onClick={callAgent} disabled={busy} className="mx-3 mt-2 flex items-center justify-center gap-2 rounded-xl border border-[#E7D7B2] bg-[#FBF5E6] py-2 text-sm font-semibold text-[color:var(--ds-accent-dark,#8B691E)] hover:bg-[#F5E9CE] disabled:opacity-50">
              <Headset size={15} /> Talk to a live agent
            </button>
          ) : (
            <button onClick={endChat} className="pt-2 text-xs text-[#7B7468] underline-offset-2 hover:underline">
              End live chat
            </button>
          )}
          <form
            className="flex gap-2 p-3"
            onSubmit={(e) => {
              e.preventDefault();
              ask(text);
            }}
          >
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={chat ? 'Message the agent…' : 'Ask a question…'}
              className="flex-1 rounded-full border border-[#EAE3D6] bg-[#FBFAF7] px-4 py-2 text-sm outline-none focus:border-[color:var(--ds-accent,#C49A3A)]"
              maxLength={2000}
            />
            <button disabled={busy} className="flex h-10 w-10 items-center justify-center rounded-full bg-[color:var(--ds-accent,#C49A3A)] text-white disabled:opacity-50" aria-label="Send">
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
    </>
  );
}
