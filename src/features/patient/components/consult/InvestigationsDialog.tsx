import React from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

interface InvestigationsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Quick-pick test names the pad already loads. */
  options: string[];
  /** Tests already on this prescription (same list as the Investigations section). */
  selected: string[];
  onAdd: (name: string) => void;
  onRemove: (name: string) => void;
}

// Pick tests for this prescription (D60: one word, "Investigations"). Writes to the same list as the pad section.
export const InvestigationsDialog: React.FC<InvestigationsDialogProps> = ({ open, onOpenChange, options, selected, onAdd, onRemove }) => {
  const { t } = useTranslation();
  const all = Array.from(new Set([...options, ...selected]));
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader><DialogTitle>{t('consultPad.investigations', 'Investigations')}</DialogTitle></DialogHeader>
        <div className="flex flex-wrap gap-2" data-testid="investigations-options">
          {all.length === 0 && <span className="text-sm text-muted-foreground">{t('consultPad.noTests', 'No quick picks yet. Type tests in the Investigations section.')}</span>}
          {all.map(name => {
            const on = selected.includes(name);
            return (
              <Button key={name} type="button" size="sm" variant={on ? 'default' : 'outline'} className="rounded-full" aria-pressed={on}
                onClick={() => (on ? onRemove(name) : onAdd(name))}>
                {name}
              </Button>
            );
          })}
        </div>
        <DialogFooter>
          <Button onClick={() => onOpenChange(false)}>{t('consultPad.done', 'Done')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
