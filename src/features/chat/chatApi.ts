// ─── Team chat: API, tags and live updates ─────────────────────────────────
// Messages keep tags as tokens: @[Name](user:id), @[Everyone](all) and #[Name](patient:id).
// The server hides patient tags from people who may not see patient records.

import { useEffect } from 'react';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { HubConnection, HubConnectionBuilder, HubConnectionState, LogLevel } from '@microsoft/signalr';
import { apiClient } from '@/services/axiosClient';
import { API_REQUEST_BASE_URL } from '@/app/api';
import { useAuthStore } from '@/store';

export type ChatKind = 'DIRECT' | 'GROUP' | 'ANNOUNCEMENT';

export interface ChatConversation {
  id: string;
  kind: ChatKind;
  title: string;
  otherUserId?: string | null;
  subtitle?: string | null;
  memberCount: number;
  lastMessageAt?: string | null;
  lastMessagePreview?: string | null;
  lastMessageSender?: string | null;
  unreadCount: number;
  mentionCount: number;
  muted: boolean;
  canPost: boolean;
  isAdmin: boolean;
}

export interface ChatPatient { patientId: string; name: string; ageSex?: string | null; status?: string | null }
export interface ChatFile { messageId: string; fileName: string; contentType?: string | null; sizeBytes: number; url?: string | null; sentAt: string; senderName?: string | null }
export interface ChatMember { userId: string; name: string; role?: string | null; isAdmin: boolean; isMe: boolean }

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderUserId: string;
  senderName: string;
  body: string;
  isUrgent: boolean;
  isMine: boolean;
  mentionsMe: boolean;
  deleted: boolean;
  createdAt: string;
  file?: ChatFile | null;
  patients: ChatPatient[];
  seenBy?: number | null;
  seenByNames: string[];
}

export interface ChatDetails {
  conversation: ChatConversation;
  createdByName?: string | null;
  members: ChatMember[];
  files: ChatFile[];
  patients: ChatPatient[];
  audienceCount: number;
}

export interface ChatPerson { userId: string; name: string; role?: string | null }

export interface ChatNotification {
  kind: 'MENTION' | 'DIRECT' | 'ANNOUNCEMENT';
  conversationId: string;
  messageId: string;
  conversationTitle: string;
  senderName: string;
  preview: string;
  at: string;
  unread: boolean;
  isUrgent: boolean;
}

interface Envelope<T> { success: boolean; message?: string; data: T }
interface Page { messages: ChatMessage[]; hasMore: boolean; audienceCount?: number | null }

/** The server's own words when it refuses, instead of "Request failed with status code 400". */
async function call<T>(fn: () => Promise<Envelope<T>>): Promise<T> {
  try {
    const r = await fn();
    if (!r.success) throw new Error(r.message || 'Something went wrong.');
    return r.data;
  } catch (err) {
    if (isAxiosError(err)) {
      const msg = (err.response?.data as { message?: string } | undefined)?.message;
      if (msg) throw new Error(msg);
    }
    throw err;
  }
}

const base = '/api/v1/chat';
const hq = (hospitalId: string) => `hospitalId=${encodeURIComponent(hospitalId)}`;

// Chat data must never come from a copy saved before a reload.
const fresh = { staleTime: 0, refetchOnMount: 'always' as const, gcTime: 5 * 60_000 };

export const chatKeys = {
  all: ['chat'] as const,
  list: (h: string) => ['chat', 'list', h] as const,
  details: (h: string, id: string) => ['chat', 'details', h, id] as const,
  messages: (h: string, id: string) => ['chat', 'messages', h, id] as const,
  bell: (h: string) => ['chat', 'bell', h] as const,
};

export function useConversations(hospitalId: string) {
  return useQuery({
    queryKey: chatKeys.list(hospitalId),
    queryFn: () => call<ChatConversation[]>(() => apiClient.get(`${base}/conversations?${hq(hospitalId)}`)),
    enabled: !!hospitalId,
    refetchInterval: 60_000, // live updates do the work; this only catches a dropped connection
    ...fresh,
  });
}

export function useChatDetails(hospitalId: string, id: string | null) {
  return useQuery({
    queryKey: chatKeys.details(hospitalId, id ?? ''),
    queryFn: () => call<ChatDetails>(() => apiClient.get(`${base}/conversations/${id}?${hq(hospitalId)}`)),
    enabled: !!hospitalId && !!id,
    ...fresh,
  });
}

export function useMessages(hospitalId: string, id: string | null) {
  return useInfiniteQuery({
    queryKey: chatKeys.messages(hospitalId, id ?? ''),
    initialPageParam: null as string | null,
    queryFn: ({ pageParam }) =>
      call<Page>(() => apiClient.get(`${base}/conversations/${id}/messages?${hq(hospitalId)}&take=40${pageParam ? `&before=${encodeURIComponent(pageParam)}` : ''}`)),
    getNextPageParam: last => (last.hasMore && last.messages.length > 0 ? last.messages[0].createdAt : undefined),
    enabled: !!hospitalId && !!id,
    ...fresh,
  });
}

export function useChatBell(hospitalId: string) {
  return useQuery({
    queryKey: chatKeys.bell(hospitalId),
    queryFn: () => call<{ unreadMessages: number; unreadMentions: number; items: ChatNotification[] }>(() => apiClient.get(`${base}/notifications?${hq(hospitalId)}`)),
    enabled: !!hospitalId,
    refetchInterval: 60_000,
    ...fresh,
  });
}

export function usePeople(hospitalId: string, q: string, enabled = true) {
  return useQuery({
    queryKey: ['chat', 'people', hospitalId, q],
    queryFn: () => call<ChatPerson[]>(() => apiClient.get(`${base}/people?${hq(hospitalId)}&q=${encodeURIComponent(q)}`)),
    enabled: !!hospitalId && enabled,
    staleTime: 60_000,
  });
}

export function usePatientSearch(hospitalId: string, q: string, enabled: boolean) {
  return useQuery({
    queryKey: ['chat', 'patients', hospitalId, q],
    queryFn: () => call<ChatPatient[]>(() => apiClient.get(`${base}/patients?${hq(hospitalId)}&q=${encodeURIComponent(q)}`)),
    enabled: !!hospitalId && enabled && q.trim().length >= 2,
    retry: false,
    staleTime: 30_000,
  });
}

function useRefreshChat(hospitalId: string) {
  const qc = useQueryClient();
  return (id?: string) => {
    qc.invalidateQueries({ queryKey: chatKeys.list(hospitalId) });
    qc.invalidateQueries({ queryKey: chatKeys.bell(hospitalId) });
    if (id) {
      qc.invalidateQueries({ queryKey: chatKeys.messages(hospitalId, id) });
      qc.invalidateQueries({ queryKey: chatKeys.details(hospitalId, id) });
    }
  };
}

export function useSendMessage(hospitalId: string, id: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<ChatMessage, Error, { body: string; urgent?: boolean; file?: File | null }>({
    mutationFn: ({ body, urgent, file }) => {
      const form = new FormData();
      form.append('body', body);
      form.append('urgent', urgent ? 'true' : 'false');
      if (file) form.append('file', file);
      return call(() => apiClient.post(`${base}/conversations/${id}/messages?${hq(hospitalId)}`, form, { headers: { 'Content-Type': 'multipart/form-data' } }));
    },
    onSuccess: () => refresh(id),
  });
}

export function useDeleteMessage(hospitalId: string, conversationId: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<boolean, Error, string>({
    mutationFn: messageId => call(() => apiClient.delete(`${base}/messages/${messageId}?${hq(hospitalId)}`)),
    onSuccess: () => refresh(conversationId),
  });
}

export function useMarkRead(hospitalId: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<boolean, Error, string>({
    mutationFn: id => call(() => apiClient.post(`${base}/conversations/${id}/read?${hq(hospitalId)}`, {})),
    onSuccess: () => refresh(),
  });
}

export function useOpenDirect(hospitalId: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<ChatConversation, Error, string>({
    mutationFn: userId => call(() => apiClient.post(`${base}/conversations/direct?${hq(hospitalId)}`, { userId })),
    onSuccess: () => refresh(),
  });
}

export function useCreateGroup(hospitalId: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<ChatConversation, Error, { title: string; memberUserIds: string[]; onlyAdminsPost: boolean }>({
    mutationFn: body => call(() => apiClient.post(`${base}/conversations/group?${hq(hospitalId)}`, body)),
    onSuccess: () => refresh(),
  });
}

export function useAddMembers(hospitalId: string, id: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<ChatDetails, Error, string[]>({
    mutationFn: userIds => call(() => apiClient.post(`${base}/conversations/${id}/members?${hq(hospitalId)}`, { userIds })),
    onSuccess: () => refresh(id),
  });
}

export function useRemoveMember(hospitalId: string, id: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<ChatDetails, Error, string>({
    mutationFn: userId => call(() => apiClient.delete(`${base}/conversations/${id}/members/${userId}?${hq(hospitalId)}`)),
    onSuccess: () => refresh(id),
  });
}

export function useSetMuted(hospitalId: string, id: string) {
  const refresh = useRefreshChat(hospitalId);
  return useMutation<boolean, Error, boolean>({
    mutationFn: muted => call(() => apiClient.put(`${base}/conversations/${id}/mute?${hq(hospitalId)}`, { muted })),
    onSuccess: () => refresh(id),
  });
}

// ─── Live updates ────────────────────────────────────────────────────────────

let connection: HubConnection | null = null;
let users = 0;

/**
 * Keeps one live connection while any chat screen or the chat bell is showing. The server only
 * says which chat changed; this refetches it.
 */
export function useChatLive(hospitalId: string) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!hospitalId) return;
    users += 1;
    if (!connection) {
      connection = new HubConnectionBuilder()
        .withUrl(`${API_REQUEST_BASE_URL}/hubs/chat`, { accessTokenFactory: () => useAuthStore.getState().getToken() || '' })
        .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
        .configureLogging(LogLevel.Warning)
        .build();
      connection.start().catch(() => { /* the 60-second refresh carries on without it */ });
    }
    const onChange = (e: { conversationId: string; change: string }) => {
      qc.invalidateQueries({ queryKey: ['chat', 'list'] });
      qc.invalidateQueries({ queryKey: ['chat', 'bell'] });
      qc.invalidateQueries({ queryKey: ['chat', 'messages', hospitalId, e.conversationId] });
      if (e.change !== 'read') qc.invalidateQueries({ queryKey: ['chat', 'details', hospitalId, e.conversationId] });
    };
    connection.on('chatChanged', onChange);
    return () => {
      connection?.off('chatChanged', onChange);
      users -= 1;
      if (users <= 0 && connection) {
        const c = connection;
        connection = null;
        users = 0;
        if (c.state !== HubConnectionState.Disconnected) void c.stop();
      }
    };
  }, [hospitalId, qc]);
}

// ─── Tags ────────────────────────────────────────────────────────────────────

export type Piece =
  | { kind: 'text'; text: string }
  | { kind: 'user'; name: string; userId: string | null }
  | { kind: 'patient'; name: string; patientId: string | null };

const TOKEN = /@\[([^\]\r\n]{1,80})\]\((user:([0-9A-Za-z-]{1,40})|all)\)|#\[([^\]\r\n]{1,80})\]\(patient:([^)\s]{1,50})\)/g;

/** Splits a message into plain text, person tags and patient tags, for display. */
export function parseBody(body: string): Piece[] {
  const out: Piece[] = [];
  let last = 0;
  for (const m of body.matchAll(TOKEN)) {
    if (m.index! > last) out.push({ kind: 'text', text: body.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ kind: 'user', name: m[1], userId: m[3] ?? null });
    else out.push({ kind: 'patient', name: m[4], patientId: m[5] === 'hidden' ? null : m[5] });
    last = m.index! + m[0].length;
  }
  if (last < body.length) out.push({ kind: 'text', text: body.slice(last) });
  return out;
}

export const userToken = (name: string, userId: string | null) => (userId ? `@[${clean(name)}](user:${userId})` : '@[Everyone](all)');
export const patientToken = (p: ChatPatient) => `#[${clean(p.name)}](patient:${p.patientId})`;
const clean = (s: string) => s.replace(/[[\]()\r\n]/g, ' ').trim().slice(0, 80);

export function initials(name: string) {
  const parts = name.replace(/^(Dr|Sr)\.?\s+/i, '').split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '·';
}

const AVATARS = ['#0F766E', '#1E3A8A', '#7C2D12', '#57534E', '#0369A1', '#4F4D63', '#7C5A2E', '#3F6212'];
export function avatarColor(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return AVATARS[h % AVATARS.length];
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
