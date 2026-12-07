import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/hooks/use-toast';
import { healthWikiErrorMessage } from '../api/healthWikiApi';
import { useHealthWikiBase } from '../baseContext';
import ArticlePreview from '../components/ArticlePreview';
import { HealthWikiHeader, HealthWikiPage } from '../components/HealthWikiHeader';
import { liveArticleUrl } from '../liveUrl';
import ViewsChart from '../components/ViewsChart';
import { useArticle, useReview } from '../hooks';
import { MIN_CHANGE_COMMENT, type ArticleDetail } from '../types';

const num = (n: number | null) => (n ?? 0).toLocaleString('en-IN');

function DecisionPanel({ article }: { article: ArticleDetail }) {
  const navigate = useNavigate();
  const base = useHealthWikiBase();
  const review = useReview(article.slug);
  const [checked, setChecked] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');
  const r = article.reviewer;

  const done = (title: string) => { toast({ title }); navigate(base); };
  const fail = (e: unknown) => toast({ title: healthWikiErrorMessage(e), variant: 'destructive' });

  const approve = () => review.mutate({ decision: 'APPROVE', accuracyConfirmed: true }, {
    onSuccess: (res) => done(res.outcome === 'APPROVED_AWAITING_VERIFICATION' ? 'Approved. It goes live once your registration is verified.' : 'Published on Doctor Dekho.'),
    onError: fail,
  });
  const requestChanges = () => {
    if (comment.trim().length < MIN_CHANGE_COMMENT) return setCommentError('Add a short comment so the writer knows what to change.');
    setCommentError('');
    review.mutate({ decision: 'REQUEST_CHANGES', comment: comment.trim() }, { onSuccess: () => done('Sent back to the writer with your comment.'), onError: fail });
  };

  return (
    <aside aria-label="Your review" className="space-y-4 rounded-md border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 lg:sticky lg:top-4">
      <h2 className="font-semibold text-gray-900 dark:text-zinc-50">Your review</h2>
      <div className="space-y-0.5 text-sm text-gray-600 dark:text-zinc-400">
        <p className="text-gray-900 dark:text-zinc-50">Readers will see “Medically reviewed by”:</p>
        <p>{r.name}</p>
        {(r.qualification || r.speciality) && <p>{[r.qualification, r.speciality].filter(Boolean).join(' • ')}</p>}
        {r.registrationNumber ? <p>Reg. {r.registrationNumber}{r.registrationCouncil ? ` · ${r.registrationCouncil}` : ''}</p> : <p className="text-amber-700 dark:text-amber-300">No registration number on your profile yet.</p>}
      </div>

      {confirming ? (
        <div role="alertdialog" aria-label="Confirm approval" className="space-y-3 rounded-md border border-gray-300 p-3 dark:border-zinc-700">
          <p className="font-medium text-gray-900 dark:text-zinc-50">Publish this article now?</p>
          <p className="text-sm text-gray-700 dark:text-zinc-300">It goes live on Doctor Dekho right away, with your name as the reviewer. This cannot be undone from here.</p>
          <div className="flex gap-2">
            <Button onClick={approve} disabled={review.isPending} className="bg-[#0f5fb8] text-white hover:bg-[#0c4f99]">{review.isPending ? 'Publishing…' : 'Publish'}</Button>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={review.isPending}>Cancel</Button>
          </div>
        </div>
      ) : (
        <>
          <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-900 dark:text-zinc-50">
            <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[#0f5fb8]" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
            <span>I have checked this article for medical accuracy.</span>
          </label>
          <Button className="w-full bg-[#0f5fb8] text-white hover:bg-[#0c4f99]" disabled={!checked || review.isPending} onClick={() => setConfirming(true)}>Approve and publish</Button>

          <div className="space-y-1.5 border-t border-gray-200 pt-4 dark:border-zinc-800">
            <label htmlFor="hw-changes" className="block text-sm font-medium text-gray-900 dark:text-zinc-50">Or send it back with what to change</label>
            <Textarea id="hw-changes" rows={4} placeholder="Tell the writer what to fix. For example: add when to see a doctor." value={comment} onChange={(e) => setComment(e.target.value)} />
            {commentError && <p role="alert" className="text-xs font-medium text-red-600 dark:text-red-400">{commentError}</p>}
          </div>
          <Button variant="outline" className="w-full" disabled={review.isPending} onClick={requestChanges}>Send back to the writer</Button>
        </>
      )}
    </aside>
  );
}

function PerformancePanel({ article }: { article: ArticleDetail }) {
  const since = article.publishedAt ? new Date(article.publishedAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : null;
  return (
    <aside aria-label="How it is read" className="space-y-3 rounded-md border border-gray-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900 lg:sticky lg:top-4">
      <h2 className="font-semibold text-gray-900 dark:text-zinc-50">How it is read</h2>
      <p className="text-sm text-gray-700 dark:text-zinc-300">
        <span className="font-medium tabular-nums text-gray-900 dark:text-zinc-50">{num(article.views)}</span> {article.views === 1 ? 'view' : 'views'} and{' '}
        <span className="font-medium tabular-nums text-gray-900 dark:text-zinc-50">{num(article.likes)}</span> {article.likes === 1 ? 'like' : 'likes'}{since ? ` since ${since}` : ''}.
      </p>
      {article.dailyViews.length > 0 && article.dailyViews.some(v => v > 0) ? (
        <div><p className="mb-1 text-sm text-gray-600 dark:text-zinc-400">Views each day, last {article.dailyViews.length} days</p><ViewsChart values={article.dailyViews} /></div>
      ) : (
        <p className="text-sm text-gray-600 dark:text-zinc-400">No views in the last two weeks.</p>
      )}
      <p className="text-sm text-gray-600 dark:text-zinc-400">
        {article.writtenByMe ? 'You wrote and published this as a verified doctor.' : <>Readers see “Medically reviewed by {article.reviewer.name}”.</>}
      </p>
      <a href={liveArticleUrl(article.slug)} target="_blank" rel="noreferrer" className="block text-sm text-[#0f5fb8] underline">Open it on Doctor Dekho</a>
    </aside>
  );
}

export default function HealthWikiArticlePage() {
  const { slug = '' } = useParams();
  const navigate = useNavigate();
  const base = useHealthWikiBase();
  const { data, isLoading, error, refetch } = useArticle(slug);

  if (isLoading) return <div className="p-6 text-center text-slate-500 dark:text-zinc-400" role="status">Loading…</div>;
  if (error || !data) {
    return (
      <div className="mx-auto max-w-lg p-6 text-center" role="alert">
        <p className="font-semibold text-slate-900 dark:text-zinc-50">Could not load this article</p>
        <p className="mb-4 text-sm text-slate-500 dark:text-zinc-400">{healthWikiErrorMessage(error, 'It may have been moved or you may not have access.')}</p>
        <div className="flex justify-center gap-2"><Button variant="outline" onClick={() => void refetch()}>Try again</Button><Button variant="outline" onClick={() => navigate(base)}>Back to Health Wiki</Button></div>
      </div>
    );
  }

  return (
    <HealthWikiPage>
      <HealthWikiHeader
        title={data.title}
        back={{ label: 'Health Wiki', onClick: () => navigate(base) }}
        subtitle={data.status === 'IN_REVIEW'
          ? `Check it for medical accuracy, then publish it or send it back. Written by ${data.authorName}${data.waitingDays !== null ? `, waiting ${data.waitingDays} ${data.waitingDays === 1 ? 'day' : 'days'}` : ''}.`
          : data.writtenByMe ? 'Published. You wrote it.' : 'Published. You reviewed it.'}
      />
      {data.status === 'IN_REVIEW' && !data.canDecide && <p role="status" className="text-sm text-gray-700 dark:text-zinc-300">This article is not assigned to you, so you can read it but not decide.</p>}

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <ArticlePreview article={data} />
        {data.status === 'IN_REVIEW' ? (data.canDecide ? <DecisionPanel article={data} /> : null) : <PerformancePanel article={data} />}
      </div>
    </HealthWikiPage>
  );
}
