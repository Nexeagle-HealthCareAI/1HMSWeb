import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { toast } from '@/hooks/use-toast';
import { useInbox, useWriteHandoff } from '../hooks';
import { ARTICLE_TYPE_LABEL, type InboxArticle, type InboxTab } from '../types';
import { healthWikiErrorMessage } from '../api/healthWikiApi';
import { useHealthWikiBase } from '../baseContext';
import { HealthWikiHeader, HealthWikiPage, HealthWikiTabs, headerGhostBtn, headerPrimaryBtn } from '../components/HealthWikiHeader';

const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const num = (n: number | null) => (n ?? 0).toLocaleString('en-IN');

function Row({ a, tab, onOpen }: { a: InboxArticle; tab: InboxTab; onOpen: () => void }) {
  const late = (a.waitingDays ?? 0) >= 3;
  return (
    <li className="border-b border-gray-100 last:border-0 dark:border-zinc-800">
      <button type="button" onClick={onOpen} className="flex w-full items-center gap-4 px-4 py-3 text-left hover:bg-gray-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#0f5fb8] dark:hover:bg-zinc-800/50">
        {a.coverImageUrl && (
          <img src={a.coverImageUrl} alt="" loading="lazy" className="hidden aspect-video w-24 shrink-0 rounded border border-gray-200 object-cover dark:border-zinc-800 sm:block" />
        )}
        <span className="min-w-0 flex-1">
          <span className="block font-medium leading-snug text-gray-900 dark:text-zinc-50">{a.title}</span>
          {a.description && <span className="mt-0.5 line-clamp-1 block text-sm text-gray-600 dark:text-zinc-400">{a.description}</span>}
          <span className="mt-0.5 block text-sm text-gray-500 dark:text-zinc-400">
            {ARTICLE_TYPE_LABEL[a.type]}
            {tab === 'pending' ? (
              <>
                {' · '}Written by {a.authorName}
                {a.waitingDays !== null && (
                  <span className={late ? 'text-red-700' : 'text-amber-700'}>
                    {' · '}{a.waitingDays === 0 ? 'sent today' : `waiting ${a.waitingDays} ${a.waitingDays === 1 ? 'day' : 'days'}`}
                  </span>
                )}
              </>
            ) : (
              <>
                {a.publishedAt && <>{' · '}Published {fmt(a.publishedAt)}</>}
                {' · '}{num(a.views)} {a.views === 1 ? 'view' : 'views'}, {num(a.likes)} {a.likes === 1 ? 'like' : 'likes'}
              </>
            )}
          </span>
        </span>
        {tab === 'pending' && <span className="shrink-0 rounded-md bg-[#0f5fb8] px-3 py-1.5 text-sm font-medium text-white">Review</span>}
      </button>
    </li>
  );
}

export default function HealthWikiInboxPage() {
  const navigate = useNavigate();
  const base = useHealthWikiBase();
  const { data, isLoading, error, refetch } = useInbox();
  // Opens on what needs doing; with nothing to review, on the published articles.
  const [picked, setTab] = useState<InboxTab | null>(null);
  const handoff = useWriteHandoff();
  // Doctor Dekho signs the doctor in with a one-time address, so no WhatsApp code is needed.
  const write = (to: 'write' | 'drafts') => handoff.mutate(to, {
    onSuccess: (r) => window.location.assign(r.url),
    onError: (e) => toast({ title: healthWikiErrorMessage(e), variant: 'destructive' }),
  });

  if (isLoading) return <div className="p-6 text-center text-slate-500 dark:text-zinc-400" role="status">Loading…</div>;
  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg p-6 text-center" role="alert">
        <p className="font-semibold text-slate-900 dark:text-zinc-50">Could not load your Health Wiki</p>
        <p className="mb-4 text-sm text-slate-500 dark:text-zinc-400">{healthWikiErrorMessage(error, 'Try again in a moment.')}</p>
        <Button variant="outline" onClick={() => void refetch()}>Try again</Button>
      </div>
    );
  }

  const tab: InboxTab = picked ?? (data.pending.length > 0 || data.published.length === 0 ? 'pending' : 'published');
  const views = data.published.reduce((s, a) => s + (a.views ?? 0), 0);
  const likes = data.published.reduce((s, a) => s + (a.likes ?? 0), 0);
  const list = tab === 'pending' ? data.pending : data.published;

  const tabs: { key: InboxTab; label: string; count: number }[] = [
    { key: 'pending', label: 'Waiting for your review', count: data.pending.length },
    { key: 'published', label: 'Published', count: data.published.length },
  ];

  return (
    <HealthWikiPage>
      <HealthWikiHeader
        title="Health Wiki"
        subtitle="Review articles waiting for you, and see how your published ones are read on Doctor Dekho."
        actions={(
          <>
            <button type="button" className={headerGhostBtn} onClick={() => navigate(`${base}/topics`)}>Suggest a topic</button>
            <button type="button" className={headerPrimaryBtn} onClick={() => write('write')} disabled={handoff.isPending} title="Opens the writing page on Doctor Dekho, already signed in">{handoff.isPending ? 'Opening…' : 'Write an article'}</button>
          </>
        )}
      >
        <HealthWikiTabs label="Health Wiki" active={tab} onChange={(k) => setTab(k as InboxTab)} tabs={tabs} />
      </HealthWikiHeader>

      {tab === 'published' && data.published.length > 0 && (
        <p className="text-sm text-gray-600 dark:text-zinc-400">{num(views)} {views === 1 ? 'view' : 'views'} and {num(likes)} {likes === 1 ? 'like' : 'likes'} across your published articles.</p>
      )}
      <div className="overflow-hidden rounded-md border border-gray-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" role="tabpanel">
        {list.length === 0 ? (
          <p className="px-4 py-6 text-sm text-gray-600 dark:text-zinc-400">
            {tab === 'pending' ? 'Nothing is waiting for your review.' : 'Nothing published yet. Articles you write or approve appear here with how many people read them.'}
          </p>
        ) : (
          <ul>
            {list.map((a) => <Row key={a.slug} a={a} tab={tab} onOpen={() => navigate(`${base}/${a.slug}`)} />)}
          </ul>
        )}
      </div>
    </HealthWikiPage>
  );
}
