import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, BellOff, Bell, Paperclip, Search, Send, Trash2, X, Users, Megaphone, FileText, Plus, Info } from 'lucide-react';
import { useAuthStore } from '@/store';
import { useToast } from '@/hooks/use-toast';
import {
  ChatConversation, ChatMessage, ChatPatient, ChatPerson,
  avatarColor, fileSize, initials, parseBody, patientToken, userToken,
  useAddMembers, useChatDetails, useChatLive, useConversations, useCreateGroup, useDeleteMessage,
  useMarkRead, useMessages, useOpenDirect, usePatientSearch, usePeople, useRemoveMember, useSendMessage, useSetMuted,
} from '../chatApi';
import { NotifyHere } from '../components/NotifyHere';

const BLUE = '#0f5fb8';

function Avatar({ name, id, size = 36 }: { name: string; id: string; size?: number }) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full text-white font-semibold"
      style={{ width: size, height: size, background: avatarColor(id), fontSize: size * 0.38 }}
    >
      {initials(name)}
    </span>
  );
}

function ChatIcon({ c, size = 36 }: { c: ChatConversation; size?: number }) {
  if (c.kind === 'DIRECT') return <Avatar name={c.title} id={c.otherUserId || c.id} size={size} />;
  const Icon = c.kind === 'ANNOUNCEMENT' ? Megaphone : Users;
  return (
    <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-gray-300 bg-gray-50 text-gray-600" style={{ width: size, height: size }}>
      <Icon className="h-4 w-4" />
    </span>
  );
}

export function when(iso?: string | null) {
  if (!iso) return '';
  const d = new Date(iso);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const y = new Date(now); y.setDate(now.getDate() - 1);
  if (d.toDateString() === y.toDateString()) return 'Yesterday';
  return d.toLocaleDateString([], { day: 'numeric', month: 'short' });
}

/** Tags become plain words in the chat list and the bell. */
export function plainPreview(body: string) {
  return parseBody(body).map(p => (p.kind === 'text' ? p.text : p.kind === 'user' ? `@${p.name}` : p.patientId ? `#${p.name}` : 'a patient')).join('');
}

export function ChatPage() {
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const [params, setParams] = useSearchParams();
  const openId = params.get('c');
  const [filter, setFilter] = useState('');
  const [showNew, setShowNew] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  useChatLive(hospitalId);

  const { data: list = [], isLoading, isError } = useConversations(hospitalId);
  const current = list.find(c => c.id === openId) ?? null;
  const open = (id: string | null) => { setShowInfo(false); setParams(id ? { c: id } : {}, { replace: false }); };

  const shown = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? list.filter(c => c.title.toLowerCase().includes(q)) : list;
  }, [list, filter]);

  if (!hospitalId) return null;

  return (
    <div className="flex h-[calc(100dvh-11rem)] md:h-[calc(100dvh-8.5rem)] overflow-hidden rounded-md border border-gray-200 bg-white">
      {/* Chat list: always on desktop, only when no chat is open on the phone */}
      <aside className={`${openId ? 'hidden md:flex' : 'flex'} w-full md:w-80 shrink-0 flex-col border-r border-gray-200`}>
        <div className="flex items-center justify-between px-4 pt-4 pb-2">
          <h1 className="text-lg font-semibold text-gray-900">Team chat</h1>
          <button
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-sm font-medium text-white"
            style={{ background: BLUE }}
          >
            <Plus className="h-4 w-4" /> New
          </button>
        </div>
        <NotifyHere />
        <div className="px-4 py-3">
          <div className="flex items-center gap-2 rounded-md border border-gray-300 px-2">
            <Search className="h-4 w-4 text-gray-400" />
            <input value={filter} onChange={e => setFilter(e.target.value)} placeholder="Find a chat" className="w-full py-1.5 text-sm outline-none" />
          </div>
        </div>
        <div className="flex-1 overflow-y-auto">
          {isLoading && <p className="px-4 py-6 text-sm text-gray-500">Loading chats…</p>}
          {isError && <p className="px-4 py-6 text-sm text-red-700">Chats could not be loaded. Check the connection and try again.</p>}
          {!isLoading && !isError && shown.length === 0 && (
            <p className="px-4 py-6 text-sm text-gray-500">{filter ? 'No chat matches that name.' : 'No chats yet. Press New to message someone or start a group.'}</p>
          )}
          {shown.map(c => (
            <button
              key={c.id}
              onClick={() => open(c.id)}
              className={`flex w-full items-center gap-3 px-4 py-2.5 text-left border-l-2 ${c.id === openId ? 'bg-blue-50 border-[#0f5fb8]' : 'border-transparent hover:bg-gray-50'}`}
            >
              <ChatIcon c={c} />
              <span className="min-w-0 flex-1">
                <span className="flex items-baseline justify-between gap-2">
                  <span className={`truncate text-sm ${c.unreadCount ? 'font-semibold text-gray-900' : 'text-gray-800'}`}>{c.title}</span>
                  <span className="shrink-0 text-xs text-gray-500">{when(c.lastMessageAt)}</span>
                </span>
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-xs text-gray-500">
                    {c.lastMessagePreview ? `${c.kind !== 'DIRECT' && c.lastMessageSender ? `${c.lastMessageSender}: ` : ''}${plainPreview(c.lastMessagePreview)}` : c.subtitle || ''}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    {c.muted && <BellOff className="h-3 w-3 text-gray-400" />}
                    {c.mentionCount > 0 && <span className="rounded-full bg-amber-100 px-1.5 text-xs font-semibold text-amber-900">@</span>}
                    {c.unreadCount > 0 && (
                      <span className={`min-w-[1.25rem] rounded-full px-1.5 text-center text-xs font-semibold ${c.muted ? 'bg-gray-200 text-gray-700' : 'text-white'}`} style={c.muted ? undefined : { background: BLUE }}>
                        {c.unreadCount > 99 ? '99+' : c.unreadCount}
                      </span>
                    )}
                  </span>
                </span>
              </span>
            </button>
          ))}
        </div>
      </aside>

      {/* Thread */}
      <section className={`${openId ? 'flex' : 'hidden md:flex'} min-w-0 flex-1 flex-col`}>
        {current ? (
          <Thread key={current.id} hospitalId={hospitalId} c={current} onBack={() => open(null)} onInfo={() => setShowInfo(v => !v)} />
        ) : openId && !isLoading ? (
          <div className="m-auto max-w-sm p-6 text-center text-sm text-gray-600">
            This chat is not available. You may have been taken out of it.
            <div><button className="mt-3 text-[#0f5fb8] underline" onClick={() => open(null)}>Back to chats</button></div>
          </div>
        ) : (
          <div className="m-auto p-6 text-center text-sm text-gray-500">Pick a chat on the left, or press New.</div>
        )}
      </section>

      {current && showInfo && <Details hospitalId={hospitalId} id={current.id} onClose={() => setShowInfo(false)} />}
      {showNew && <NewChat hospitalId={hospitalId} onClose={() => setShowNew(false)} onOpened={id => { setShowNew(false); open(id); }} />}
    </div>
  );
}

// ─── Thread ──────────────────────────────────────────────────────────────────

function Thread({ hospitalId, c, onBack, onInfo }: { hospitalId: string; c: ChatConversation; onBack: () => void; onInfo: () => void }) {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useMessages(hospitalId, c.id);
  const markRead = useMarkRead(hospitalId);
  const del = useDeleteMessage(hospitalId, c.id);
  const { toast } = useToast();
  const bottom = useRef<HTMLDivElement>(null);

  const messages = useMemo(() => (data ? [...data.pages].reverse().flatMap(p => p.messages) : []), [data]);
  const audience = data?.pages[0]?.audienceCount ?? null;
  const newest = messages[messages.length - 1]?.id;

  useEffect(() => { bottom.current?.scrollIntoView({ block: 'end' }); }, [newest]);
  useEffect(() => {
    if (newest && c.unreadCount > 0) markRead.mutate(c.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [newest, c.id, c.unreadCount]);

  return (
    <>
      <header className="flex items-center gap-3 border-b border-gray-200 px-4 py-2.5">
        <button onClick={onBack} className="md:hidden -ml-1 p-1 text-gray-600" aria-label="Back to chats"><ArrowLeft className="h-5 w-5" /></button>
        <ChatIcon c={c} size={32} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-gray-900">{c.title}</div>
          <div className="truncate text-xs text-gray-500">{c.subtitle || (c.kind === 'DIRECT' ? '' : `${c.memberCount} people`)}</div>
        </div>
        <button onClick={onInfo} className="rounded-md border border-gray-300 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50 inline-flex items-center gap-1">
          <Info className="h-3.5 w-3.5" /> Details
        </button>
      </header>

      <div className="flex-1 overflow-y-auto bg-gray-50 px-4 py-3">
        {hasNextPage && (
          <div className="mb-3 text-center">
            <button onClick={() => fetchNextPage()} disabled={isFetchingNextPage} className="text-xs text-[#0f5fb8] underline">
              {isFetchingNextPage ? 'Loading…' : 'Show earlier messages'}
            </button>
          </div>
        )}
        {isLoading && <p className="text-sm text-gray-500">Loading messages…</p>}
        {!isLoading && messages.length === 0 && (
          <p className="mt-8 text-center text-sm text-gray-500">
            {c.kind === 'ANNOUNCEMENT' ? 'Nothing has been announced yet.' : 'No messages yet. Say hello.'}
          </p>
        )}
        {messages.map((m, i) => (
          <MessageRow
            key={m.id}
            m={m}
            kind={c.kind}
            audience={audience}
            showName={c.kind !== 'DIRECT' && !m.isMine && messages[i - 1]?.senderUserId !== m.senderUserId}
            newDay={i === 0 || new Date(messages[i - 1].createdAt).toDateString() !== new Date(m.createdAt).toDateString()}
            onDelete={() => del.mutate(m.id, { onError: e => toast({ title: 'Not deleted', description: e.message, variant: 'destructive' }) })}
          />
        ))}
        <div ref={bottom} />
      </div>

      {c.canPost ? (
        <Composer hospitalId={hospitalId} c={c} />
      ) : (
        <div className="border-t border-gray-200 px-4 py-3 text-center text-xs text-gray-500">
          {c.kind === 'ANNOUNCEMENT' ? 'Only the head of HR and HR managers post here.' : 'Only the group admins post in this group.'}
        </div>
      )}
    </>
  );
}

function MessageRow({ m, kind, audience, showName, newDay, onDelete }: {
  m: ChatMessage; kind: ChatConversation['kind']; audience: number | null; showName: boolean; newDay: boolean; onDelete: () => void;
}) {
  const [confirm, setConfirm] = useState(false);
  const mine = m.isMine;
  return (
    <>
      {newDay && (
        <div className="my-3 text-center text-xs text-gray-500">
          {new Date(m.createdAt).toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' })}
        </div>
      )}
      <div className={`group mb-1.5 flex ${mine ? 'justify-end' : 'justify-start'}`}>
        <div className={`max-w-[85%] md:max-w-[70%] rounded-lg border px-3 py-2 text-sm ${
          m.isUrgent ? 'border-red-300 bg-red-50' : mine ? 'border-blue-200 bg-blue-50' : m.mentionsMe ? 'border-amber-300 bg-white' : 'border-gray-200 bg-white'
        }`}>
          {m.isUrgent && <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-red-700">Urgent</div>}
          {showName && <div className="mb-0.5 text-xs font-semibold text-gray-700">{m.senderName}</div>}
          {m.deleted ? (
            <span className="italic text-gray-500">This message was deleted.</span>
          ) : (
            <>
              {m.body && <Body body={m.body} patients={m.patients} />}
              {m.file && <FileCard f={m.file} />}
            </>
          )}
          <div className="mt-1 flex items-center justify-end gap-2 text-[11px] text-gray-500">
            {mine && !m.deleted && (
              confirm ? (
                <span className="flex items-center gap-2">
                  Delete for everyone?
                  <button className="font-semibold text-red-700" onClick={() => { setConfirm(false); onDelete(); }}>Delete</button>
                  <button onClick={() => setConfirm(false)}>Keep</button>
                </span>
              ) : (
                <button className="opacity-0 group-hover:opacity-100 focus:opacity-100" onClick={() => setConfirm(true)} aria-label="Delete message"><Trash2 className="h-3 w-3" /></button>
              )
            )}
            <span>{new Date(m.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          </div>
          {mine && !m.deleted && m.seenBy != null && (
            <div className="text-right text-[11px] text-gray-500">
              {kind === 'ANNOUNCEMENT' && audience
                ? `Read by ${m.seenBy} of ${audience}`
                : kind === 'DIRECT'
                  ? (m.seenBy > 0 ? 'Seen' : 'Sent')
                  : m.seenBy > 0
                    ? `Seen by ${m.seenByNames.slice(0, 3).join(', ')}${m.seenBy > 3 ? ` and ${m.seenBy - 3} more` : ''}`
                    : 'Not seen yet'}
            </div>
          )}
        </div>
      </div>
    </>
  );
}

function Body({ body, patients }: { body: string; patients: ChatPatient[] }) {
  const pieces = parseBody(body);
  return (
    <div className="whitespace-pre-wrap break-words text-gray-900">
      {pieces.map((p, i) => {
        if (p.kind === 'text') return <span key={i}>{p.text}</span>;
        if (p.kind === 'user') return <span key={i} className="rounded px-0.5 font-medium" style={{ background: '#FFF1C2' }}>@{p.name}</span>;
        if (!p.patientId) return <span key={i} className="rounded border border-gray-300 bg-gray-50 px-1 text-gray-600">A patient, details hidden</span>;
        const info = patients.find(x => x.patientId === p.patientId);
        return (
          <Link key={i} to={`/patient/${p.patientId}`} className="mx-0.5 rounded border border-gray-300 bg-white px-1 py-px text-[#0f5fb8] [box-decoration-break:clone] hover:bg-gray-50">
            <span className="font-medium">{info?.name ?? p.name}</span>
            <span className="text-xs text-gray-500"> {p.patientId}{info?.ageSex ? ` · ${info.ageSex}` : ''}{info?.status ? ` · ${info.status}` : ''}</span>
          </Link>
        );
      })}
    </div>
  );
}

function FileCard({ f }: { f: NonNullable<ChatMessage['file']> }) {
  const isImage = (f.contentType || '').startsWith('image/');
  if (isImage && f.url) {
    return (
      <a href={f.url} target="_blank" rel="noreferrer" className="mt-1 block">
        <img src={f.url} alt={f.fileName} className="max-h-60 rounded border border-gray-200" />
      </a>
    );
  }
  return (
    <a href={f.url || undefined} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-2 rounded border border-gray-200 bg-white px-2 py-1.5 hover:bg-gray-50">
      <FileText className="h-5 w-5 text-gray-500" />
      <span className="min-w-0">
        <span className="block truncate text-sm text-gray-900">{f.fileName}</span>
        <span className="block text-xs text-gray-500">{fileSize(f.sizeBytes)}</span>
      </span>
    </a>
  );
}

// ─── Composer with @ and # tags ──────────────────────────────────────────────

type Picker = { kind: '@' | '#'; start: number; q: string } | null;

function Composer({ hospitalId, c }: { hospitalId: string; c: ChatConversation }) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [urgent, setUrgent] = useState(false);
  const [picker, setPicker] = useState<Picker>(null);
  const [pick, setPick] = useState(0);
  const area = useRef<HTMLTextAreaElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const send = useSendMessage(hospitalId, c.id);
  const { toast } = useToast();
  const { data: details } = useChatDetails(hospitalId, c.kind === 'GROUP' && picker?.kind === '@' ? c.id : null);
  const people = usePeople(hospitalId, picker?.kind === '@' ? picker.q : '', picker?.kind === '@' && c.kind !== 'GROUP');
  const patients = usePatientSearch(hospitalId, picker?.kind === '#' ? picker.q : '', picker?.kind === '#');

  // People offered for @: members of this chat in a group, everyone in a one-to-one or announcement
  const options: { label: string; sub?: string; token: string }[] = useMemo(() => {
    if (!picker) return [];
    const q = picker.q.toLowerCase();
    if (picker.kind === '#') {
      return (patients.data ?? []).slice(0, 8).map(p => ({ label: p.name, sub: [p.patientId, p.ageSex, p.status].filter(Boolean).join(' · '), token: patientToken(p) }));
    }
    const src: ChatPerson[] = c.kind === 'GROUP'
      ? (details?.members ?? []).filter(m => !m.isMe).map(m => ({ userId: m.userId, name: m.name, role: m.role }))
      : people.data ?? [];
    const matched = src.filter(p => p.name.toLowerCase().includes(q)).slice(0, 8)
      .map(p => ({ label: p.name, sub: p.role ?? undefined, token: userToken(p.name, p.userId) }));
    const everyone = c.kind === 'GROUP' && 'everyone'.startsWith(q) ? [{ label: 'Everyone in this chat', sub: `${c.memberCount} people`, token: userToken('Everyone', null) }] : [];
    return [...everyone, ...matched];
  }, [picker, patients.data, people.data, details, c.kind, c.memberCount]);

  useEffect(() => setPick(0), [picker?.q, picker?.kind]);

  const onChange = (v: string) => {
    setText(v);
    const pos = area.current?.selectionStart ?? v.length;
    const before = v.slice(0, pos);
    const m = before.match(/(^|\s)([@#])([^\s@#[\]()]{0,30})$/);
    setPicker(m ? { kind: m[2] as '@' | '#', start: pos - m[3].length - 1, q: m[3] } : null);
  };

  const choose = (token: string) => {
    if (!picker) return;
    const end = picker.start + 1 + picker.q.length;
    const next = `${text.slice(0, picker.start)}${token} ${text.slice(end)}`;
    setText(next);
    setPicker(null);
    requestAnimationFrame(() => {
      const at = picker.start + token.length + 1;
      area.current?.focus();
      area.current?.setSelectionRange(at, at);
    });
  };

  const submit = () => {
    const body = text.trim();
    if ((!body && !file) || send.isPending) return;
    send.mutate({ body, urgent: c.kind === 'ANNOUNCEMENT' && urgent, file }, {
      onSuccess: () => { setText(''); setFile(null); setUrgent(false); },
      onError: e => toast({ title: 'Not sent', description: e.message, variant: 'destructive' }),
    });
  };

  const onKey = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (picker && options.length) {
      if (e.key === 'ArrowDown') { e.preventDefault(); setPick(p => (p + 1) % options.length); return; }
      if (e.key === 'ArrowUp') { e.preventDefault(); setPick(p => (p - 1 + options.length) % options.length); return; }
      if (e.key === 'Enter' || e.key === 'Tab') { e.preventDefault(); choose(options[pick].token); return; }
    }
    if (e.key === 'Escape') { setPicker(null); return; }
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit(); }
  };

  return (
    <div className="relative border-t border-gray-200 bg-white px-3 py-2">
      {picker && (
        <div className="absolute bottom-full left-3 right-3 mb-1 max-h-64 overflow-y-auto rounded-md border border-gray-300 bg-white shadow-sm md:right-auto md:w-96">
          <div className="border-b border-gray-100 px-3 py-1.5 text-xs text-gray-500">
            {picker.kind === '@' ? 'Tag a person' : picker.q.length < 2 ? 'Type a name or UHID to tag a patient' : 'Tag a patient'}
          </div>
          {picker.kind === '#' && patients.isError && <div className="px-3 py-2 text-xs text-gray-600">{(patients.error as Error).message}</div>}
          {options.length === 0 && !(picker.kind === '#' && (picker.q.length < 2 || patients.isError)) && (
            <div className="px-3 py-2 text-xs text-gray-500">{picker.kind === '@' && c.kind === 'GROUP' ? 'Nobody in this chat by that name.' : 'No match.'}</div>
          )}
          {options.map((o, i) => (
            <button
              key={o.token}
              onMouseDown={e => { e.preventDefault(); choose(o.token); }}
              className={`flex w-full items-baseline justify-between gap-3 px-3 py-1.5 text-left text-sm ${i === pick ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
            >
              <span className="truncate text-gray-900">{o.label}</span>
              {o.sub && <span className="shrink-0 text-xs text-gray-500">{o.sub}</span>}
            </button>
          ))}
        </div>
      )}

      {file && (
        <div className="mb-2 flex items-center gap-2 rounded border border-gray-200 bg-gray-50 px-2 py-1 text-xs text-gray-700">
          <FileText className="h-4 w-4" /> <span className="truncate">{file.name}</span> <span className="text-gray-500">{fileSize(file.size)}</span>
          <button className="ml-auto" onClick={() => setFile(null)} aria-label="Remove file"><X className="h-3.5 w-3.5" /></button>
        </div>
      )}

      <div className="flex items-end gap-2">
        <button onClick={() => fileInput.current?.click()} className="p-2 text-gray-500 hover:text-gray-800" aria-label="Attach a file or photo"><Paperclip className="h-5 w-5" /></button>
        <input
          ref={fileInput}
          type="file"
          className="hidden"
          accept="image/*,application/pdf,.doc,.docx,.xls,.xlsx,.txt,.csv"
          onChange={e => {
            const f = e.target.files?.[0] ?? null;
            e.target.value = '';
            if (f && f.size > 15 * 1024 * 1024) { toast({ title: 'File too large', description: 'Files can be up to 15 MB.', variant: 'destructive' }); return; }
            setFile(f);
          }}
        />
        <textarea
          ref={area}
          value={text}
          rows={1}
          onChange={e => onChange(e.target.value)}
          onKeyDown={onKey}
          onBlur={() => setTimeout(() => setPicker(null), 150)}
          placeholder={c.kind === 'ANNOUNCEMENT' ? 'Write an announcement' : 'Write a message'}
          className="max-h-40 min-h-[2.5rem] flex-1 resize-none rounded-md border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#0f5fb8]"
        />
        <button
          onClick={submit}
          disabled={(!text.trim() && !file) || send.isPending}
          className="rounded-md p-2.5 text-white disabled:opacity-40"
          style={{ background: BLUE }}
          aria-label="Send"
        >
          <Send className="h-4 w-4" />
        </button>
      </div>
      <p className="mt-1 hidden text-[11px] text-gray-500 md:block">Type @ to tag someone and # to tag a patient. Enter sends, Shift and Enter starts a new line.</p>
      {c.kind === 'ANNOUNCEMENT' && (
        <label className="mt-1.5 flex items-center gap-2 text-xs text-gray-700">
          <input type="checkbox" checked={urgent} onChange={e => setUrgent(e.target.checked)} />
          Mark as urgent. Everyone is told straight away, even if they muted announcements.
        </label>
      )}
    </div>
  );
}

// ─── Details panel ───────────────────────────────────────────────────────────

function Details({ hospitalId, id, onClose }: { hospitalId: string; id: string; onClose: () => void }) {
  const { data, isLoading } = useChatDetails(hospitalId, id);
  const mute = useSetMuted(hospitalId, id);
  const remove = useRemoveMember(hospitalId, id);
  const add = useAddMembers(hospitalId, id);
  const [adding, setAdding] = useState(false);
  const { toast } = useToast();
  const c = data?.conversation;

  return (
    <aside className="fixed inset-0 z-40 flex flex-col bg-white md:static md:z-auto md:w-80 md:border-l md:border-gray-200">
      <div className="flex items-center justify-between border-b border-gray-200 px-4 py-2.5">
        <span className="text-sm font-semibold text-gray-900">Details</span>
        <button onClick={onClose} aria-label="Close details"><X className="h-4 w-4 text-gray-600" /></button>
      </div>
      {isLoading || !data || !c ? (
        <p className="p-4 text-sm text-gray-500">Loading…</p>
      ) : (
        <div className="flex-1 overflow-y-auto p-4 text-sm">
          <div className="font-semibold text-gray-900">{c.title}</div>
          {data.createdByName && c.kind === 'GROUP' && <div className="text-xs text-gray-500">Started by {data.createdByName}</div>}
          {c.kind === 'ANNOUNCEMENT' && <div className="text-xs text-gray-500">Everyone at this hospital, {data.audienceCount} people</div>}

          <button
            onClick={() => mute.mutate(!c.muted)}
            className="mt-3 inline-flex items-center gap-2 rounded-md border border-gray-300 px-3 py-1.5 text-xs text-gray-800 hover:bg-gray-50"
          >
            {c.muted ? <><Bell className="h-3.5 w-3.5" /> Turn notifications back on</> : <><BellOff className="h-3.5 w-3.5" /> Mute this chat</>}
          </button>
          {c.muted && <p className="mt-1 text-xs text-gray-500">You will still be told when someone tags you{c.kind === 'ANNOUNCEMENT' ? ' or posts something urgent' : ''}.</p>}

          {c.kind !== 'ANNOUNCEMENT' && (
            <section className="mt-5">
              <div className="mb-1 flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-gray-500">People ({data.members.length})</h3>
                {c.kind === 'GROUP' && c.isAdmin && <button className="text-xs text-[#0f5fb8] underline" onClick={() => setAdding(true)}>Add people</button>}
              </div>
              {data.members.map(m => (
                <div key={m.userId} className="flex items-center gap-2 py-1.5">
                  <Avatar name={m.name} id={m.userId} size={28} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-gray-900">{m.name}{m.isMe ? ' (you)' : ''}</span>
                    <span className="block truncate text-xs text-gray-500">{[m.role, m.isAdmin && c.kind === 'GROUP' ? 'Group admin' : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  {c.kind === 'GROUP' && c.isAdmin && !m.isMe && (
                    <button
                      className="text-xs text-gray-500 hover:text-red-700"
                      onClick={() => remove.mutate(m.userId, { onError: e => toast({ title: 'Not removed', description: e.message, variant: 'destructive' }) })}
                    >Remove</button>
                  )}
                </div>
              ))}
              {c.kind === 'GROUP' && (
                <button
                  className="mt-2 text-xs text-red-700 underline"
                  onClick={() => {
                    const me = data.members.find(m => m.isMe);
                    if (me) remove.mutate(me.userId, { onSuccess: onClose, onError: e => toast({ title: 'Could not leave', description: e.message, variant: 'destructive' }) });
                  }}
                >Leave this group</button>
              )}
            </section>
          )}

          {data.patients.length > 0 && (
            <section className="mt-5">
              <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Patients tagged here</h3>
              {data.patients.map(p => (
                <Link key={p.patientId} to={`/patient/${p.patientId}`} className="block py-1 text-[#0f5fb8] hover:underline">
                  {p.name} <span className="text-xs text-gray-500">{p.patientId}{p.ageSex ? ` · ${p.ageSex}` : ''}</span>
                </Link>
              ))}
            </section>
          )}

          <section className="mt-5">
            <h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">Files and photos</h3>
            {data.files.length === 0 && <p className="text-xs text-gray-500">Nothing shared yet.</p>}
            {data.files.map(f => (
              <a key={f.messageId} href={f.url || undefined} target="_blank" rel="noreferrer" className="flex items-center gap-2 py-1 hover:underline">
                <FileText className="h-4 w-4 shrink-0 text-gray-500" />
                <span className="min-w-0 flex-1 truncate text-gray-900">{f.fileName}</span>
                <span className="shrink-0 text-xs text-gray-500">{when(f.sentAt)}</span>
              </a>
            ))}
          </section>
        </div>
      )}
      {adding && c && (
        <PeoplePicker
          hospitalId={hospitalId}
          title="Add people"
          exclude={data?.members.map(m => m.userId) ?? []}
          confirm="Add"
          onClose={() => setAdding(false)}
          onPicked={ids => add.mutate(ids, {
            onSuccess: () => setAdding(false),
            onError: e => toast({ title: 'Not added', description: e.message, variant: 'destructive' }),
          })}
        />
      )}
    </aside>
  );
}

// ─── New chat ────────────────────────────────────────────────────────────────

function NewChat({ hospitalId, onClose, onOpened }: { hospitalId: string; onClose: () => void; onOpened: (id: string) => void }) {
  const [mode, setMode] = useState<'person' | 'group'>('person');
  const [q, setQ] = useState('');
  const [title, setTitle] = useState('');
  const [picked, setPicked] = useState<ChatPerson[]>([]);
  const [adminsOnly, setAdminsOnly] = useState(false);
  const { data: people = [], isLoading } = usePeople(hospitalId, q);
  const direct = useOpenDirect(hospitalId);
  const group = useCreateGroup(hospitalId);
  const { toast } = useToast();
  const fail = (e: Error) => toast({ title: 'Could not start the chat', description: e.message, variant: 'destructive' });

  return (
    <Modal title="New message" onClose={onClose}>
      <div className="mb-3 flex gap-1 rounded-md border border-gray-300 p-0.5 text-sm">
        {(['person', 'group'] as const).map(m => (
          <button key={m} onClick={() => setMode(m)} className={`flex-1 rounded px-3 py-1 ${mode === m ? 'text-white' : 'text-gray-700'}`} style={mode === m ? { background: BLUE } : undefined}>
            {m === 'person' ? 'One person' : 'A group'}
          </button>
        ))}
      </div>
      {mode === 'group' && (
        <>
          <label className="mb-1 block text-xs font-medium text-gray-700">Group name</label>
          <input value={title} onChange={e => setTitle(e.target.value)} maxLength={80} placeholder="For example, Ward 3 nurses" className="mb-3 w-full rounded-md border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#0f5fb8]" />
          {picked.length > 0 && (
            <div className="mb-2 flex flex-wrap gap-1">
              {picked.map(p => (
                <span key={p.userId} className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-gray-50 px-2 py-0.5 text-xs">
                  {p.name}
                  <button onClick={() => setPicked(x => x.filter(y => y.userId !== p.userId))} aria-label={`Remove ${p.name}`}><X className="h-3 w-3" /></button>
                </span>
              ))}
            </div>
          )}
        </>
      )}
      <div className="flex items-center gap-2 rounded-md border border-gray-300 px-2">
        <Search className="h-4 w-4 text-gray-400" />
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search staff by name" className="w-full py-1.5 text-sm outline-none" />
      </div>
      <div className="mt-2 max-h-64 overflow-y-auto">
        {isLoading && <p className="py-3 text-sm text-gray-500">Loading…</p>}
        {!isLoading && people.length === 0 && <p className="py-3 text-sm text-gray-500">Nobody by that name at this hospital.</p>}
        {people.map(p => {
          const on = picked.some(x => x.userId === p.userId);
          return (
            <button
              key={p.userId}
              disabled={direct.isPending}
              onClick={() => {
                if (mode === 'person') direct.mutate(p.userId, { onSuccess: c => onOpened(c.id), onError: fail });
                else setPicked(x => (on ? x.filter(y => y.userId !== p.userId) : [...x, p]));
              }}
              className={`flex w-full items-center gap-3 rounded px-2 py-1.5 text-left hover:bg-gray-50 ${on ? 'bg-blue-50' : ''}`}
            >
              <Avatar name={p.name} id={p.userId} size={28} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm text-gray-900">{p.name}</span>
                {p.role && <span className="block truncate text-xs text-gray-500">{p.role}</span>}
              </span>
              {mode === 'group' && <input type="checkbox" readOnly checked={on} />}
            </button>
          );
        })}
      </div>
      {mode === 'group' && (
        <>
          <label className="mt-3 flex items-start gap-2 text-xs text-gray-700">
            <input type="checkbox" checked={adminsOnly} onChange={e => setAdminsOnly(e.target.checked)} className="mt-0.5" />
            Only group admins can post. Others can read and will be told about new messages.
          </label>
          <div className="mt-4 flex justify-end gap-2">
            <button onClick={onClose} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700">Cancel</button>
            <button
              disabled={!title.trim() || picked.length === 0 || group.isPending}
              onClick={() => group.mutate({ title: title.trim(), memberUserIds: picked.map(p => p.userId), onlyAdminsPost: adminsOnly }, { onSuccess: c => onOpened(c.id), onError: fail })}
              className="rounded-md px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40"
              style={{ background: BLUE }}
            >
              Start group{picked.length ? ` with ${picked.length}` : ''}
            </button>
          </div>
        </>
      )}
    </Modal>
  );
}

function PeoplePicker({ hospitalId, title, exclude, confirm, onClose, onPicked }: {
  hospitalId: string; title: string; exclude: string[]; confirm: string; onClose: () => void; onPicked: (ids: string[]) => void;
}) {
  const [q, setQ] = useState('');
  const [picked, setPicked] = useState<string[]>([]);
  const { data = [] } = usePeople(hospitalId, q);
  const shown = data.filter(p => !exclude.includes(p.userId));
  return (
    <Modal title={title} onClose={onClose}>
      <div className="flex items-center gap-2 rounded-md border border-gray-300 px-2">
        <Search className="h-4 w-4 text-gray-400" />
        <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="Search staff by name" className="w-full py-1.5 text-sm outline-none" />
      </div>
      <div className="mt-2 max-h-64 overflow-y-auto">
        {shown.length === 0 && <p className="py-3 text-sm text-gray-500">Nobody else to add.</p>}
        {shown.map(p => {
          const on = picked.includes(p.userId);
          return (
            <label key={p.userId} className="flex items-center gap-3 rounded px-2 py-1.5 hover:bg-gray-50">
              <input type="checkbox" checked={on} onChange={() => setPicked(x => (on ? x.filter(y => y !== p.userId) : [...x, p.userId]))} />
              <span className="min-w-0 flex-1 truncate text-sm text-gray-900">{p.name}</span>
              {p.role && <span className="shrink-0 text-xs text-gray-500">{p.role}</span>}
            </label>
          );
        })}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button onClick={onClose} className="rounded-md border border-gray-300 px-3 py-1.5 text-sm text-gray-700">Cancel</button>
        <button disabled={!picked.length} onClick={() => onPicked(picked)} className="rounded-md px-3 py-1.5 text-sm font-medium text-white disabled:opacity-40" style={{ background: BLUE }}>
          {confirm}{picked.length ? ` ${picked.length}` : ''}
        </button>
      </div>
    </Modal>
  );
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 md:items-center" onMouseDown={onClose}>
      <div className="w-full max-w-md rounded-t-lg border border-gray-200 bg-white p-4 md:rounded-lg" onMouseDown={e => e.stopPropagation()}>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-semibold text-gray-900">{title}</h2>
          <button onClick={onClose} aria-label="Close"><X className="h-4 w-4 text-gray-600" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export default ChatPage;
