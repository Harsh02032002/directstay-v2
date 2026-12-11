import React, { useEffect, useRef, useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { platformApi, type SupportChat } from './platformApi';

const fmtTime = (iso?: string) => {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' });
  } catch {
    return '';
  }
};

export function SuperAdminSupportTab() {
  const [filter, setFilter] = useState<'open' | 'closed'>('open');
  const [chats, setChats] = useState<SupportChat[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [chat, setChat] = useState<SupportChat | null>(null);
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const endRef = useRef<HTMLDivElement>(null);

  const loadList = () =>
    platformApi
      .agentChats(filter)
      .then((r) => setChats(r.chats))
      .catch((e) => setMsg(e.message));
  const loadChat = (id: string) =>
    platformApi
      .agentChat(id)
      .then((r) => setChat(r.chat))
      .catch((e) => setMsg(e.message));

  useEffect(() => {
    const load = () =>
      platformApi
        .agentChats(filter)
        .then((r) => setChats(r.chats))
        .catch((e) => setMsg(e.message));
    load();
    const t = window.setInterval(load, 5000);
    return () => window.clearInterval(t);
  }, [filter]);

  useEffect(() => {
    if (!selectedId) return;
    loadChat(selectedId);
    const t = window.setInterval(() => loadChat(selectedId), 4000);
    return () => window.clearInterval(t);
  }, [selectedId]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
  }, [chat?.messages?.length]);

  const act = async (fn: () => Promise<any>) => {
    setMsg('');
    try {
      const r = await fn();
      if (r?.chat) setChat(r.chat);
      loadList();
    } catch (e: any) {
      setMsg(e.message);
    }
  };

  const mine = !!chat?.canReply;

  return (
    <div className="space-y-3">
      <div>
        <h2 className="flex items-center gap-2 text-lg font-bold text-[color:var(--ds-primary,#17120F)]">
          <MessageCircle size={18} /> Support Live Chat
        </h2>
        <p className="text-xs text-[#8C7355]">Hotels ask for a live agent from the chat bot. Whoever is free presses Accept and replies here.</p>
      </div>
      {msg && <div className="rounded-lg bg-[#FBF4E0] px-3 py-2 text-xs text-[#5A3F0D]">{msg}</div>}
      <div className="grid min-h-[480px] gap-3 md:grid-cols-[300px_1fr]">
        <div className="rounded-2xl border border-[#E5DAC3] bg-white">
          <div className="flex gap-1 border-b border-[#F1ECE2] p-2">
            {(['open', 'closed'] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`flex-1 rounded-lg px-2 py-1 text-xs font-semibold ${filter === f ? 'bg-[color:var(--ds-primary,#17120F)] text-white' : 'text-[#8C7355]'}`}
              >
                {f === 'open' ? 'Open' : 'Closed'}
              </button>
            ))}
          </div>
          <div className="max-h-[560px] overflow-y-auto">
            {chats.length === 0 && <p className="p-4 text-xs text-[#8C7355]">No chats.</p>}
            {chats.map((c) => (
              <button
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={`block w-full border-b border-[#F1ECE2] px-3 py-2 text-left ${selectedId === c.id ? 'bg-[#FBF4E0]' : ''}`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-sm font-semibold text-[color:var(--ds-primary,#17120F)]">{c.hotelName}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                      c.status === 'waiting' ? 'bg-amber-100 text-amber-800' : c.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'
                    }`}
                  >
                    {c.status === 'waiting' ? 'Waiting' : c.status === 'active' ? c.assignedTo || 'Active' : 'Closed'}
                  </span>
                </div>
                <p className="truncate text-xs text-[#8C7355]">
                  {c.userName}: {c.lastMessage?.text || ''}
                </p>
                <p className="text-[10px] text-[#8C7355]">
                  {fmtTime(c.updatedAt)}
                  {c.unreadForAgent > 0 ? ` · ${c.unreadForAgent} new` : ''}
                </p>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col rounded-2xl border border-[#E5DAC3] bg-white">
          {!chat ? (
            <p className="m-auto text-sm text-[#8C7355]">Select a chat.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F1ECE2] p-3">
                <div>
                  <p className="font-semibold text-[color:var(--ds-primary,#17120F)]">{chat.hotelName}</p>
                  <p className="text-xs text-[#8C7355]">
                    {chat.userName} · {chat.status === 'waiting' ? 'waiting for an agent' : chat.status === 'active' ? `with ${chat.assignedTo}` : 'closed'}
                  </p>
                </div>
                <div className="flex gap-2">
                  {chat.status === 'waiting' && (
                    <button onClick={() => act(() => platformApi.acceptChat(chat.id))} className="rounded-lg bg-[color:var(--ds-accent,#C49A3A)] px-3 py-1.5 text-xs font-semibold text-white">
                      Accept chat
                    </button>
                  )}
                  {chat.status !== 'closed' && mine && (
                    <button
                      onClick={() => act(async () => (await platformApi.closeAgentChat(chat.id), platformApi.agentChat(chat.id)))}
                      className="rounded-lg border border-[#E5DAC3] px-3 py-1.5 text-xs"
                    >
                      Close chat
                    </button>
                  )}
                </div>
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto bg-[#FAF6F0] p-3" style={{ maxHeight: 460 }}>
                {(chat.messages || []).map((m) => (
                  <div key={m.id} className={m.from === 'system' ? 'text-center' : m.from === 'agent' ? 'text-right' : 'text-left'}>
                    {m.from === 'system' ? (
                      <span className="text-[11px] text-[#8C7355]">{m.text}</span>
                    ) : (
                      <div className={`inline-block max-w-[75%] rounded-2xl px-3 py-2 text-sm ${m.from === 'agent' ? 'bg-[color:var(--ds-primary,#17120F)] text-white' : 'border border-[#E5DAC3] bg-white text-[color:var(--ds-primary,#17120F)]'}`}>
                        <p className="whitespace-pre-wrap break-words">{m.text}</p>
                        <p className="mt-0.5 text-[10px] opacity-70">
                          {m.name} · {fmtTime(m.at)}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
                <div ref={endRef} />
              </div>
              {chat.status !== 'closed' && mine && (
                <form
                  className="flex gap-2 border-t border-[#F1ECE2] p-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    const t = text.trim();
                    if (!t) return;
                    setText('');
                    act(() => platformApi.sendAgentMessage(chat.id, t));
                  }}
                >
                  <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a reply…" className="flex-1 rounded-lg border border-[#E5DAC3] px-3 py-2 text-sm" />
                  <button className="rounded-lg bg-[color:var(--ds-primary,#17120F)] px-3 text-white" aria-label="Send">
                    <Send size={16} />
                  </button>
                </form>
              )}
              {chat.status !== 'closed' && !mine && <p className="border-t border-[#F1ECE2] p-3 text-xs text-[#8C7355]">{chat.assignedTo} is handling this chat.</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
