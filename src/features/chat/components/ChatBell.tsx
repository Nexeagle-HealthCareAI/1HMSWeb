import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageSquare } from 'lucide-react';
import { useAuthStore } from '@/store';
import { useChatBell, useChatLive } from '../chatApi';
import { plainPreview, when } from '../pages/ChatPage';
import { NotifyHere } from './NotifyHere';

/** Header button for Team chat: count of unread messages, "@" when someone tagged you. */
export function ChatBell() {
  const hospitalId = useAuthStore(s => s.hospitalId) || '';
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useChatLive(hospitalId);
  const { data } = useChatBell(hospitalId);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (box.current && !box.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  if (!hospitalId) return null;
  const unread = data?.unreadMessages ?? 0;
  const mentions = data?.unreadMentions ?? 0;
  const items = data?.items ?? [];

  return (
    <div className="relative" ref={box}>
      <button
        onClick={() => setOpen(v => !v)}
        className="relative rounded-lg p-2 hover:bg-muted/50"
        aria-label={unread ? `Team chat, ${unread} unread` : 'Team chat'}
      >
        <MessageSquare className="h-5 w-5" />
        {unread > 0 && (
          <span className="absolute -right-0.5 -top-0.5 min-w-[1.1rem] rounded-full px-1 text-center text-[10px] font-semibold leading-[1.1rem] text-white" style={{ background: '#0f5fb8' }}>
            {unread > 99 ? '99+' : unread}
          </span>
        )}
        {mentions > 0 && (
          <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-amber-400 px-1 text-[10px] font-bold leading-4 text-amber-950">@</span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-80 max-w-[calc(100vw-1rem)] rounded-md border border-gray-200 bg-white text-left shadow-sm">
          <div className="flex items-center justify-between border-b border-gray-100 px-3 py-2">
            <span className="text-sm font-semibold text-gray-900">Team chat</span>
            <button className="text-xs text-[#0f5fb8] underline" onClick={() => { setOpen(false); navigate('/chat'); }}>Open chats</button>
          </div>
          <NotifyHere compact />
          <div className="max-h-96 overflow-y-auto">
            {items.length === 0 && <p className="px-3 py-4 text-sm text-gray-500">Nothing new in the last two weeks.</p>}
            {items.map(n => (
              <button
                key={n.messageId}
                onClick={() => { setOpen(false); navigate(`/chat?c=${n.conversationId}`); }}
                className={`block w-full border-b border-gray-100 px-3 py-2 text-left hover:bg-gray-50 ${n.unread ? 'bg-blue-50/50' : ''}`}
              >
                <span className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-gray-800">
                    {n.isUrgent ? 'Urgent: ' : ''}
                    {n.kind === 'MENTION' ? `${n.senderName} tagged you in ${n.conversationTitle}` : n.kind === 'ANNOUNCEMENT' ? `Announcement from ${n.senderName}` : n.senderName}
                  </span>
                  <span className="shrink-0 text-[11px] text-gray-500">{when(n.at)}</span>
                </span>
                <span className="mt-0.5 block truncate text-xs text-gray-600">{plainPreview(n.preview)}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
