import React, { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from 'react-i18next';
import { usePrescriptionPreview } from '../hooks/usePrescriptionPreview';
import { type GeneratePrescriptionDetailsRequest } from '../services/generatePrescriptionDetailsService';
import { Globe } from 'lucide-react';

export interface PrescriptionPreviewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  request: GeneratePrescriptionDetailsRequest | null;
  title?: string;
  description?: string;
  onNavigateToSettings?: () => void;
  /** Hidden sections that have content still print for this patient (Doc Board D75). */
  forcePrintKeys?: string[];
  /** Doc Board D56: line "Admission advised: ..." printed on the prescription. */
  admissionAdvised?: string;
}

const PreviewModalBody = ({
  request,
  title,
  description,
  onOpenChange,
  onNavigateToSettings,
  forcePrintKeys,
  admissionAdvised,
}: Omit<PrescriptionPreviewModalProps, 'open'> & { onOpenChange: (open: boolean) => void }) => {
  const { t } = useTranslation();
  const [targetLanguage, setTargetLanguage] = useState<string | undefined>(undefined);
  const { previewUrl, templateUrl, isLoading, error, regeneratePreview } = usePrescriptionPreview({
    request,
    targetLanguage,
    forcePrintKeys,
    admissionAdvised
  });

  const buildPdfEmbed = (url: string | null) => {
    if (!url) return { src: null as string | null, srcDoc: null as string | null };
    try {
      const hasFragment = url.includes('#');
      const separator = hasFragment ? '&' : '#';
      const pdfUrl = `${url}${separator}toolbar=0&navpanes=0&scrollbar=0&statusbar=0&view=FitH`;
      const srcDoc = `<!doctype html><html><head><style>html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#fff;}embed{width:100%;height:100%;border:0;background:#fff;}</style></head><body><embed src="${pdfUrl}" type="application/pdf" /></body></html>`;
      return { src: null, srcDoc };
    } catch {
      return { src: url, srcDoc: null };
    }
  };


  return (
    <DialogContent className="max-w-[95vw] xl:max-w-[1200px] 2xl:max-w-[1400px] w-full h-[95vh] p-0 flex flex-col overflow-hidden">
      {/* Header Section - Fixed */}
      <div className="flex-shrink-0">
        <DialogHeader className="px-6 pt-6 pb-4">
          <div className="flex items-center justify-between">
            {title ? <DialogTitle>{title}</DialogTitle> : <DialogTitle>{t('prescriptionPreview.title')}</DialogTitle>}
            <div className="flex gap-2 items-center">
              <span className="text-sm text-gray-500 mr-2 flex items-center gap-1"><Globe className="w-4 h-4"/> Translate:</span>
              <Button 
                size="sm" 
                variant={targetLanguage === undefined ? "default" : "outline"} 
                onClick={() => setTargetLanguage(undefined)}
                disabled={isLoading}
              >
                English
              </Button>
              <Button 
                size="sm" 
                variant={targetLanguage === 'Hindi' ? "default" : "outline"} 
                onClick={() => setTargetLanguage('Hindi')}
                disabled={isLoading}
              >
                Hindi
              </Button>
              <Button 
                size="sm" 
                variant={targetLanguage === 'Bengali' ? "default" : "outline"} 
                onClick={() => setTargetLanguage('Bengali')}
                disabled={isLoading}
              >
                Bengali
              </Button>
            </div>
          </div>
        </DialogHeader>
        <Separator />
      </div>

      {/* Content Section - Flexible */}
      <div className="flex-1 min-h-0 px-6 py-6 overflow-hidden">
        <div className="h-full grid grid-cols-1 lg:grid-cols-3 gap-6 overflow-hidden">
          {/* PDF Preview - Left/Main Section */}
          <div className="lg:col-span-2 rounded-lg border bg-muted/30 overflow-hidden h-full">
            {error && (
              <div className="p-6 h-full flex flex-col items-center justify-center text-center space-y-4">
                <div className="text-sm text-destructive font-medium">{error}</div>
                {error.includes('Template url is missing') && (
                  onNavigateToSettings ? (
                    <Button
                      variant="outline"
                      onClick={() => {
                        onOpenChange(false);
                        onNavigateToSettings();
                      }}
                    >
                      Go to Layout Settings
                    </Button>
                  ) : (
                    <div className="text-sm text-muted-foreground bg-muted p-2 rounded">
                      Please ask an Administrator to upload a prescription template to proceed.
                    </div>
                  )
                )}
              </div>
            )}
            {!error && (
              <div className="relative bg-white h-full w-full">
                {previewUrl && isLoading && (
                  <Skeleton className="absolute inset-0 rounded-lg" />
                )}
                {
                  previewUrl && (() => {
                    const embed = buildPdfEmbed(previewUrl);
                    return (
                      <iframe
                        title={t('prescriptionPreview.previewFrameTitle')}
                        src={embed.src ?? undefined}
                        srcDoc={embed.srcDoc ?? undefined}
                        className="w-full h-full rounded-lg bg-white border-0"
                        style={{ display: 'block' }}
                      />
                    );
                  })()
                }
              </div>
            )}
          </div>

          {/* Actions Panel - Right Section */}
          <div className="hidden lg:flex flex-col min-w-[220px] overflow-hidden rounded-lg border shadow-sm">
            <div className="flex-shrink-0 bg-gradient-to-b from-brand-50 to-brand-100 px-6 pt-7 pb-4 flex flex-col items-center text-center border-b border-brand-200">
              <div className="text-lg font-semibold text-brand-900 mb-1">{t('prescriptionPreview.actions.title')}</div>
              <div className="text-xs text-brand-700 mb-2">{t('prescriptionPreview.actions.description')}</div>
              <div className="text-[11px] text-brand-500">{t('prescriptionPreview.actions.tip')}</div>
            </div>
            <div className="flex-1 flex flex-col items-center justify-center gap-5 bg-white px-6 py-8">
              <Button
                variant="default"
                className="w-full bg-brand-600 hover:bg-brand-700 text-white font-semibold shadow-md transition-all hover:shadow-lg"
                disabled={!previewUrl}
                onClick={() => {
                  if (previewUrl) {
                    const link = document.createElement('a');
                    link.href = previewUrl;
                    link.download = 'prescription.pdf';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                  }
                }}
              >
                {t('prescriptionPreview.actions.download')}
              </Button>
              <Button
                variant="outline"
                className="w-full border-brand-400 text-brand-700 hover:bg-brand-50 font-semibold transition-all dark:border-brand-300 dark:text-brand-200 dark:hover:bg-brand-900/40"
                disabled={!previewUrl}
                onClick={() => {
                  if (navigator.share && previewUrl) {
                    fetch(previewUrl)
                      .then(res => res.blob())
                      .then(blob => {
                        const file = new File([blob], 'prescription.pdf', { type: 'application/pdf' });
                        navigator.share({
                          title: t('prescriptionPreview.share.title'),
                          text: t('prescriptionPreview.share.text'),
                          files: [file],
                        });
                      });
                  } else {
                    alert(t('prescriptionPreview.share.unsupported'));
                  }
                }}
              >
                {t('prescriptionPreview.actions.share')}
              </Button>
              <Button
                variant="outline"
                className="w-full border-brand-400 text-brand-700 hover:bg-brand-50 font-semibold transition-all dark:border-brand-300 dark:text-brand-200 dark:hover:bg-brand-900/40"
                disabled={!previewUrl}
                onClick={e => {
                  e.stopPropagation();
                  if (previewUrl) {
                    // Open PDF in a new window and trigger print
                    const printWindow = window.open(previewUrl, '_blank');
                    if (printWindow) {
                      printWindow.focus();
                      // Wait for the PDF to load before printing
                      printWindow.onload = () => {
                        printWindow.print();
                      };
                    }
                  }
                }}
              >
                {t('prescriptionPreview.actions.print')}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </DialogContent>
  );
};

export const PrescriptionPreviewModal = ({
  open,
  onOpenChange,
  request,
  title,
  description,
  onNavigateToSettings,
  forcePrintKeys,
  admissionAdvised,
}: PrescriptionPreviewModalProps) => {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open ? (
        <PreviewModalBody
          request={request}
          title={title}
          description={description}
          onOpenChange={onOpenChange}
          onNavigateToSettings={onNavigateToSettings}
          forcePrintKeys={forcePrintKeys}
          admissionAdvised={admissionAdvised}
        />
      ) : null}
    </Dialog>
  );
};
