import React from 'react';
import { useTranslation } from 'react-i18next';
import { Copy, FileText, FlaskConical, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import type { VoiceRxFields } from '../../services/voiceRxApi';
import { MOCK_TEMPLATES, TEMPLATE_GROUP_ORDER, type PadTemplate } from './padMock';

interface ConsultToolsRowProps {
  /** True when USE_DOCBOARD_MOCK is on. Repeat last Rx and Templates have no server data yet. */
  mockOn: boolean;
  onRepeatLast: () => void;
  onApplyTemplate: (fields: VoiceRxFields) => void;
  onOpenInvestigations: () => void;
  /** Existing Lab Tests sheet (trigger renders its own button). */
  labReports: React.ReactNode;
  /** Existing Advise admission sheet (trigger renders its own button). */
  adviseAdmission: React.ReactNode;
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
  mockOn, onRepeatLast, onApplyTemplate, onOpenInvestigations, labReports, adviseAdmission,
}) => {
  const { t } = useTranslation();
  const [tplOpen, setTplOpen] = React.useState(false);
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
        <Popover open={tplOpen} onOpenChange={setTplOpen}>
          <PopoverTrigger asChild>{templatesBtn}</PopoverTrigger>
          <PopoverContent align="start" className="w-72 p-2 space-y-2">
            {TEMPLATE_GROUP_ORDER.map(group => (
              <div key={group}>
                <div className="px-2 py-1 text-xs font-semibold text-muted-foreground">{t(GROUP_KEY[group], GROUP_DEFAULT[group])}</div>
                {MOCK_TEMPLATES.filter(x => x.group === group).map(tpl => (
                  <button
                    key={tpl.id}
                    type="button"
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm hover:bg-accent text-left"
                    onClick={() => { onApplyTemplate(tpl.fields); setTplOpen(false); }}
                  >
                    <Copy className="w-3.5 h-3.5 text-muted-foreground" />
                    {tpl.name}
                  </button>
                ))}
              </div>
            ))}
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
