import React from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';

interface Props {
  /** The visit that is still open, and the patient about to be started. Null closes the dialog. */
  open: { otherName: string; nextName: string } | null;
  onCancel: () => void;
  onConfirm: () => void;
}

/** D25: starting a second patient pauses the first one (it stays In consult, tagged Paused). */
export const PauseAndStartDialog: React.FC<Props> = ({ open, onCancel, onConfirm }) => {
  const { t } = useTranslation();
  const other = open?.otherName.split(' ')[0] ?? '';
  const next = open?.nextName.split(' ')[0] ?? '';
  return (
    <AlertDialog open={!!open} onOpenChange={(o) => !o && onCancel()}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>
            {t('docBoard.queue.pauseTitle', { name: open?.otherName ?? '', defaultValue: '{{name}} is still in consult' })}
          </AlertDialogTitle>
          <AlertDialogDescription>
            {t('docBoard.queue.pauseBody', {
              other,
              next,
              defaultValue: 'Pause {{other}} and start {{next}}? {{other}} stays in consult and you can resume any time.',
            })}
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{t('docBoard.queue.goBack', 'Go back')}</AlertDialogCancel>
          <AlertDialogAction onClick={onConfirm}>{t('docBoard.queue.pauseAndStart', 'Pause and start')}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};
