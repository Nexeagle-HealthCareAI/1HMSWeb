import React from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, FileText, FlaskConical, Plus, Repeat, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { VoiceRxFields } from '../../services/voiceRxApi';
import { MOCK_TEMPLATES, TEMPLATE_GROUP_ORDER, type PadTemplate } from './padMock';
import { addMyTemplate, hasTemplateContent, loadMyTemplates, removeMyTemplate } from './myTemplates';

interface ConsultToolsRowProps {
  /** True when USE_DOCBOARD_MOCK is on. Repeat last Rx and Templates have no server data yet. */
  mockOn: boolean;
  onRepeatLast: () => void;
  onApplyTemplate: (fields: VoiceRxFields) => void;
  onOpenInvestigations: () => void;
  /** Existing Lab Tests sheet (trigger renders its own button). */
  labReports: React.ReactNode;
  /** Existing Advise admission sheet (trigger renders its own button). */
  adviseAdmission?: React.ReactNode;
  /** What is on the pad now, for "Save this pad as my template". */
  getPadFields?: () => VoiceRxFields;
  /** Opens My saved items (Edit quick picks). */
  onOpenSavedItems?: () => void;
}

const GROUP_KEY: Record<PadTemplate['group'], string> = {
  mine: 'consultPad.templatesMine',
  hospital: 'consultPad.templatesHospital',
  starter: 'consultPad.templatesStarter',
};
const GROUP_DEFAULT: Record<PadTemplate['group'], string> = {
  mine: 'My templates',
  hospital: 'From your hospital',
  starter: 'Starter set',
};

// Tools row of the consult pad (D14, D47, D60): Repeat last Rx, Templates, Investigations, Lab reports, Advise admission.
export const ConsultToolsRow: React.FC<ConsultToolsRowProps> = ({
  mockOn, onRepeatLast, onApplyTemplate, onOpenInvestigations, labReports, adviseAdmission, getPadFields, onOpenSavedItems,
}) => {
  const { t } = useTranslation();
  const [tplOpen, setTplOpen] = React.useState(false);
  const [mine, setMine] = React.useState<PadTemplate[]>(() => (mockOn ? loadMyTemplates() : []));
  const [naming, setNaming] = React.useState(false);
  const [tplName, setTplName] = React.useState('');
  const [hint, setHint] = React.useState('');

  const onPopoverChange = (open: boolean) => {
    setTplOpen(open);
    if (open) setMine(loadMyTemplates());
    else { setNaming(false); setHint(''); }
  };
  const startSave = () => {
    const fields = getPadFields?.() ?? {};
    if (!hasTemplateContent(fields)) {
      setHint(t('consultPad.templateEmpty', 'Write something on the pad first, then save it as a template.'));
      return;
    }
    setHint('');
    setTplName(fields.diagnosis?.trim() || t('consultPad.myTemplateDefault', 'My template'));
    setNaming(true);
  };
  const doSave = () => {
    setMine(addMyTemplate(tplName, getPadFields?.() ?? {}));
    setNaming(false);
    setHint(t('consultPad.templateSaved', 'Saved. Find it under My templates.'));
  };
  const allTemplates = [...mine, ...MOCK_TEMPLATES];
  const noData = t('consultPad.noDataYet', 'Available when the server provides it');

  const disabledWrap = (btn: React.ReactNode) => (
    <Tooltip>
      <TooltipTrigger asChild><span tabIndex={0}>{btn}</span></TooltipTrigger>
      <TooltipContent>{noData}</TooltipContent>
    </Tooltip>
  );

  const repeatBtn = (
    <Button variant="outline" size="sm" className="gap-2" disabled={!mockOn} onClick={onRepeatLast} data-testid="tool-repeat">
      <Repeat className="w-4 h-4" />
      {t('consultPad.repeatLast', 'Repeat last Rx')}
    </Button>
  );
  const templatesBtn = (
    <Button variant="outline" size="sm" className="gap-2" disabled={!mockOn} data-testid="tool-templates">
      <FileText className="w-4 h-4" />
      {t('consultPad.templates', 'Templates')}
    </Button>
  );

  return (
    <TooltipProvider>
    <div className="flex flex-wrap items-center gap-2 mb-2" style={{ order: -1 }} data-testid="consult-tools-row">
      {mockOn ? repeatBtn : disabledWrap(repeatBtn)}
      {mockOn ? (
        <Popover open={tplOpen} onOpenChange={onPopoverChange}>
          <PopoverTrigger asChild>{templatesBtn}</PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-2 space-y-2">
            {TEMPLATE_GROUP_ORDER.map(group => {
              const items = allTemplates.filter(x => x.group === group);
              if (group === 'mine' && items.length === 0) return null;
              return (
                <div key={group}>
                  <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">{t(GROUP_KEY[group], GROUP_DEFAULT[group])}</div>
                  {items.map(tpl => (
                    <div key={tpl.id} className="flex items-center rounded-md hover:bg-accent">
                      <button
                        type="button"
                        className="flex flex-1 items-center gap-2 px-2 py-1.5 text-sm text-left"
                        onClick={() => { onApplyTemplate(tpl.fields); setTplOpen(false); }}
                      >
                        <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                        {tpl.name}
                      </button>
                      {group === 'mine' && (
                        <button
                          type="button"
                          className="p-1.5 text-muted-foreground hover:text-destructive"
                          aria-label={t('consultPad.templateRemove', 'Remove template {{name}}', { name: tpl.name })}
                          data-testid="template-remove"
                          onClick={() => setMine(removeMyTemplate(tpl.id))}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
            <div className="border-t pt-2 space-y-1">
              {naming ? (
                <div className="flex items-center gap-2 px-1">
                  <Input value={tplName} onChange={e => setTplName(e.target.value)} aria-label={t('consultPad.templateName', 'Template name')} data-testid="template-name"
                    onKeyDown={e => { if (e.key === 'Enter') doSave(); }} className="h-8" />
                  <Button size="sm" onClick={doSave} data-testid="template-save-confirm">{t('common.save', 'Save')}</Button>
                </div>
              ) : (
                <button type="button" className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent text-left" onClick={startSave} data-testid="template-save">
                  <Plus className="w-3.5 h-3.5" />
                  {t('consultPad.templateSaveThisPad', 'Save this pad as my template')}
                </button>
              )}
              {hint && <div className="px-2 text-xs text-muted-foreground" role="status" data-testid="template-hint">{hint}</div>}
              {onOpenSavedItems && (
                <button type="button" className="w-full rounded-md px-2 py-1.5 text-sm text-left text-muted-foreground hover:bg-accent"
                  onClick={() => { setTplOpen(false); onOpenSavedItems(); }} data-testid="template-open-saved">
                  {t('consultPad.editQuickPicks', 'Edit quick picks')}
                </button>
              )}
            </div>
          </PopoverContent>
        </Popover>
      ) : disabledWrap(templatesBtn)}
      <Button variant="outline" size="sm" className="gap-2" onClick={onOpenInvestigations} data-testid="tool-investigations">
        <FlaskConical className="w-4 h-4" />
        {t('consultPad.investigations', 'Investigations')}
      </Button>
      {labReports}
      {adviseAdmission}
    </div>
    </TooltipProvider>
  );
};
