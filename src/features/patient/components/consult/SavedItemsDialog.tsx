import React from 'react';
import { useTranslation } from 'react-i18next';
import { Star, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { USE_DOCBOARD_MOCK } from '@/features/doctor/config/docboardMock';
import { QUICK_PICK_COUNT, filterSaved, orderSaved, topQuickPicks } from './savedItems';
import { savedCategories, useSavedItems } from './useSavedItems';
import type { SavedCategory, SavedItem } from './savedItemsMock';

interface SavedItemsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  doctorId: string;
  hospitalId: string;
  /** Category to show first (the section the doctor came from). */
  initialCategory?: SavedCategory;
  /** Pin, Hospital filter and the Advice list exist only with the mock flag. Defaults to USE_DOCBOARD_MOCK. */
  mockOn?: boolean;
}

const CAT_LABEL: Record<SavedCategory, [string, string, string, string]> = {
  complaint: ['consultPad.savedComplaints', 'Complaints', 'consultPad.savedAddComplaint', 'complaint'],
  dx: ['consultPad.savedDiagnoses', 'Diagnoses', 'consultPad.savedAddDiagnosis', 'diagnosis'],
  advice: ['consultPad.savedAdvice', 'Advice', 'consultPad.savedAddAdvice', 'advice line'],
};

// My saved items (D43, D46): one compact screen, word labels, no Code or Description.
export const SavedItemsDialog: React.FC<SavedItemsDialogProps> = ({
  open, onOpenChange, doctorId, hospitalId, initialCategory = 'complaint', mockOn = USE_DOCBOARD_MOCK,
}) => {
  const { t } = useTranslation();
  const cats = savedCategories(mockOn);
  const [cat, setCat] = React.useState<SavedCategory>(initialCategory);
  const [whose, setWhose] = React.useState<'all' | 'me' | 'hosp'>('all');
  const [q, setQ] = React.useState('');
  const [addText, setAddText] = React.useState('');
  const [busy, setBusy] = React.useState(false);
  const { items, loading, error, add, rename, remove, togglePin } = useSavedItems(doctorId, hospitalId, open, mockOn);

  React.useEffect(() => { if (open) { setCat(cats.includes(initialCategory) ? initialCategory : 'complaint'); setQ(''); setAddText(''); setWhose('all'); } }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const run = async (fn: () => Promise<void>) => { setBusy(true); try { await fn(); } finally { setBusy(false); } };
  const rows = orderSaved(filterSaved(items[cat], q, whose));
  const top = topQuickPicks(items[cat], QUICK_PICK_COUNT[cat]);
  const [labelKey, labelDefault, addKey, addNoun] = CAT_LABEL[cat];

  const seg = (on: boolean) => `rounded-md px-3 py-1 text-sm font-medium border ${on ? 'bg-primary text-primary-foreground border-primary' : 'bg-background hover:bg-accent'}`;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto" data-testid="saved-items-dialog">
        <DialogHeader>
          <DialogTitle>{t('consultPad.savedItems', 'My saved items')}</DialogTitle>
          <DialogDescription>{t('consultPad.savedItemsHint', 'Words you use often. The top ones show as quick picks on your pad.')}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <div role="group" aria-label={t('consultPad.savedCategory', 'Category')} className="flex gap-1">
            {cats.map(c => (
              <button key={c} type="button" className={seg(c === cat)} aria-pressed={c === cat} data-testid={`saved-cat-${c}`} onClick={() => setCat(c)}>
                {t(CAT_LABEL[c][0], CAT_LABEL[c][1])} {items[c].length}
              </button>
            ))}
          </div>
          <span className="flex-1" />
          {mockOn && (
            <div role="group" aria-label={t('consultPad.savedWhose', 'Whose')} className="flex gap-1">
              {([['all', 'All'], ['me', 'Mine'], ['hosp', 'Hospital']] as const).map(([k, l]) => (
                <button key={k} type="button" className={seg(whose === k)} aria-pressed={whose === k} onClick={() => setWhose(k)}>{t(`consultPad.saved_${k}`, l)}</button>
              ))}
            </div>
          )}
        </div>

        <div className="flex gap-2">
          <Input value={q} onChange={e => setQ(e.target.value)} placeholder={t('consultPad.savedSearch', 'Search {{what}}', { what: t(labelKey, labelDefault).toLowerCase() })} aria-label={t('consultPad.savedSearchLabel', 'Search')} />
          <Input
            value={addText}
            onChange={e => setAddText(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && addText.trim() && !busy) { const v = addText; setAddText(''); void run(() => add(cat, v)); } }}
            placeholder={t(addKey, 'Add a {{noun}} and press Enter', { noun: addNoun, defaultValue: `Add a ${addNoun} and press Enter` })}
            aria-label={t('consultPad.savedAddLabel', 'Add')}
            data-testid="saved-add"
          />
        </div>

        <div className="text-xs text-muted-foreground" data-testid="saved-quickpicks">
          {t('consultPad.savedQuickNow', 'Quick picks on your pad now')}: {top.join(', ') || '—'}
        </div>
        {error && <div className="text-sm text-destructive" role="alert">{error}</div>}

        <div className="divide-y rounded-lg border" data-testid="saved-list">
          {loading && <div className="p-4 text-sm text-muted-foreground">{t('common.loading', 'Loading…')}</div>}
          {!loading && rows.length === 0 && (
            <div className="p-4 text-sm text-muted-foreground">{t('consultPad.savedEmpty', 'Nothing here yet. Items you pick or type on the pad are added after you use them.')}</div>
          )}
          {rows.map(item => (
            <SavedRow key={item.id} item={item} mockOn={mockOn}
              onPin={() => togglePin(cat, item)}
              onRename={(n) => run(() => rename(cat, item, n))}
              onRemove={() => run(() => remove(cat, item))} />
          ))}
        </div>

        <div className="rounded-lg border bg-muted/40 p-3 text-sm">
          <b>{t('consultPad.savedHow', 'How this list works')}</b>
          <ul className="mt-1 list-disc pl-5 text-muted-foreground space-y-0.5">
            <li>{t('consultPad.savedHow1', 'Hospital items come from your admin. You can pin them but not change them.')}</li>
            <li>{t('consultPad.savedHow2', 'Your own items are added when you pick or type them on the pad. Edit or remove them here.')}</li>
            <li>{t('consultPad.savedHow3', 'Changes show on your next pad. The one you are writing now stays steady.')}</li>
          </ul>
        </div>
      </DialogContent>
    </Dialog>
  );
};

const SavedRow: React.FC<{ item: SavedItem; mockOn: boolean; onPin: () => void; onRename: (n: string) => void; onRemove: () => void }> = ({ item, mockOn, onPin, onRename, onRemove }) => {
  const { t } = useTranslation();
  const [text, setText] = React.useState(item.name);
  React.useEffect(() => setText(item.name), [item.name]);
  const commit = () => { if (text.trim() && text.trim() !== item.name) onRename(text); else setText(item.name); };
  return (
    <div className="flex items-center gap-2 px-3 py-1.5" data-testid="saved-row">
      {mockOn && (
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-pressed={item.pin} aria-label={t('consultPad.savedPin', 'Pin to top')} data-testid="saved-pin" onClick={onPin}>
          <Star className={`h-4 w-4 ${item.pin ? 'fill-current text-amber-500' : ''}`} />
        </Button>
      )}
      {item.source === 'me' ? (
        <Input value={text} onChange={e => setText(e.target.value)} onBlur={commit} onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} className="h-8" aria-label={t('consultPad.savedEdit', 'Edit')} />
      ) : (
        <span className="flex-1 text-sm">{item.name}</span>
      )}
      <span className="text-xs text-muted-foreground whitespace-nowrap">{t('consultPad.savedUsed', 'Used {{count}} times', { count: item.usage })}</span>
      {item.source === 'me' ? (
        <Button variant="ghost" size="icon" className="h-8 w-8" aria-label={t('consultPad.savedRemove', 'Remove')} data-testid="saved-remove" onClick={onRemove}><X className="h-4 w-4" /></Button>
      ) : (
        <span className="w-[72px] text-center rounded-full border px-2 py-0.5 text-xs text-muted-foreground">{t('consultPad.saved_hosp', 'Hospital')}</span>
      )}
    </div>
  );
};
