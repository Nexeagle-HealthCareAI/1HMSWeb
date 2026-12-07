import { CheckCircle2, Clock } from 'lucide-react';
import type { ArticleDetail } from '../types';
import { ARTICLE_TYPE_LABEL } from '../types';
import ArticleBody from './ArticleBody';

const initials = (name: string) => name.replace(/^dr\.?\s+/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase() || '?';
const fmt = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

/** The article as readers will see it on Doctor Dekho, with the signed-in doctor named as reviewer. */
export default function ArticlePreview({ article }: { article: ArticleDetail }) {
  const r = article.reviewer;
  const reg = r.registrationNumber ? `Reg. ${r.registrationNumber}${r.registrationCouncil ? ` · ${r.registrationCouncil}` : ''}` : null;
  const refs = (article.references ?? '').split('\n').map((x) => x.trim()).filter(Boolean);

  return (
    <article className="min-w-0 rounded-md border border-gray-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900 sm:p-8">
      <span className="mb-2 block text-sm text-gray-500 dark:text-zinc-400">
        {ARTICLE_TYPE_LABEL[article.type]}
      </span>
      <h2 className="mb-4 break-words text-2xl font-semibold leading-tight text-slate-900 dark:text-zinc-50">{article.title}</h2>
      {article.description && <p className="mb-6 text-lg leading-relaxed text-slate-500 dark:text-zinc-400">{article.description}</p>}
      {article.coverImageUrl && <img src={article.coverImageUrl} alt={article.coverImageAlt ?? ''} className="mb-6 aspect-video w-full rounded-md border border-gray-200 object-cover dark:border-zinc-800" />}

      <div className="mb-8 flex flex-col gap-4 border-y border-gray-200 py-4 dark:border-zinc-800 sm:flex-row sm:gap-6">
        <div className="flex min-w-0 items-center gap-4">
          <div aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gray-200 font-medium text-gray-700 dark:bg-zinc-700 dark:text-zinc-200">{initials(r.name)}</div>
          <div className="min-w-0">
            <p className="text-xs text-gray-500 dark:text-zinc-400">Medically reviewed by</p>
            <p className="text-sm font-bold text-slate-900 dark:text-zinc-50">{r.name}</p>
            {(r.qualification || r.speciality) && <p className="break-words text-xs text-slate-500 dark:text-zinc-400">{[r.qualification, r.speciality].filter(Boolean).join(' • ')}</p>}
            {reg && <p className="break-words text-xs text-slate-500 dark:text-zinc-400">{reg}</p>}
          </div>
        </div>
        <div className="hidden w-px bg-slate-50 dark:bg-zinc-800 sm:block" aria-hidden="true" />
        <div className="flex flex-col justify-center gap-1 text-xs text-slate-500 dark:text-zinc-400">
          <span className="flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" aria-hidden="true" /> Updated {fmt(article.updatedAt)}</span>
          <span className="flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-teal-600" aria-hidden="true" /> Evidence based</span>
        </div>
      </div>

      {article.disclosure && <p className="mb-6 border-l-2 border-gray-300 pl-3 text-sm text-gray-700 dark:border-zinc-600 dark:text-zinc-300"><b>Disclosure: </b>{article.disclosure}</p>}
      <ArticleBody markdown={article.content} />
      {refs.length > 0 && (
        <section aria-labelledby="hw-refs" className="mt-8 border-t border-slate-200 dark:border-zinc-800 pt-5">
          <h3 id="hw-refs" className="mb-2 text-lg font-bold text-slate-900 dark:text-zinc-50">References</h3>
          <ol className="ml-5 list-decimal space-y-1 text-sm text-slate-500 dark:text-zinc-400">{refs.map((x, i) => <li key={i}>{x}</li>)}</ol>
        </section>
      )}
    </article>
  );
}
