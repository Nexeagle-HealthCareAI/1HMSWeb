import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { calcBmi, type VitalsForm } from './consultCard';

interface VitalsEditDialogProps {
  open: boolean;
  patientName: string;
  initial: VitalsForm;
  saving: boolean;
  onClose: () => void;
  onSave: (form: VitalsForm) => void;
}

export const VitalsEditDialog: React.FC<VitalsEditDialogProps> = ({
  open,
  patientName,
  initial,
  saving,
  onClose,
  onSave,
}) => {
  const { t } = useTranslation();
  const [form, setForm] = useState<VitalsForm>(initial);

  useEffect(() => {
    if (open) setForm(initial);
  }, [open, initial]);

  const set = (key: keyof VitalsForm) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((prev) => ({ ...prev, [key]: e.target.value }));

  const bmi = calcBmi(Number(form.wt) || 0, Number(form.ht) || 0);

  const field = (key: keyof VitalsForm, label: string, placeholder?: string) => (
    <div className="space-y-1.5">
      <Label htmlFor={`vit-${key}`}>{label}</Label>
      <Input id={`vit-${key}`} value={form[key]} onChange={set(key)} placeholder={placeholder} inputMode="decimal" />
    </div>
  );

  return (
    <Dialog open={open} onOpenChange={(o) => !o && !saving && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t('consultCard.dialog.title')}</DialogTitle>
          <DialogDescription>{t('consultCard.dialog.description', { name: patientName })}</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          {field('bp', t('consultCard.dialog.bp'), t('consultCard.dialog.bpHint'))}
          {field('hr', t('consultCard.dialog.hr'))}
          {field('temp', t('consultCard.dialog.temp'))}
          {field('spo2', t('consultCard.dialog.spo2'))}
          {field('wt', t('consultCard.dialog.wt'))}
          {field('ht', t('consultCard.dialog.ht'))}
          <div className="col-span-2 text-sm text-muted-foreground">
            {t('consultCard.dialog.bmi')}: <span className="font-medium text-foreground">{bmi > 0 ? bmi : '-'}</span>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>
            {t('consultCard.dialog.cancel')}
          </Button>
          <Button onClick={() => onSave(form)} disabled={saving}>
            {saving ? t('consultCard.dialog.saving') : t('consultCard.dialog.save')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};

export default VitalsEditDialog;
