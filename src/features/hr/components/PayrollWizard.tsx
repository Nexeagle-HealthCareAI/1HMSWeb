import React, { useState } from 'react';
import { format, subMonths } from 'date-fns';
import { useRunPayroll, downloadBankExport, useGetPayslipsByRun, useDispatchPayslips, useHrEmployees } from '../hrApi';
import { usePayslipPdf } from '../hooks/usePayslipPdf';
import { PayslipDocument } from './PayslipDocument';
import { HrPayslipDto } from '../types';
import { needsWarning, usePayrollCheck } from '../payrollCheck';
import { Box, Button, PageHead } from './HrUi';
import { PayrollWarning } from './PayrollWarning';

interface Props {
  hospitalId: string;
  /** Opens attendance for a month ("2026-12"); missing when this person cannot open it. */
  onOpenAttendance?: (view: 'fix' | 'day', month: string) => void;
}

export const PayrollWizard: React.FC<Props> = ({ hospitalId, onOpenAttendance }) => {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [selectedMonth, setSelectedMonth] = useState(subMonths(new Date(), 1));
  const [payrollRunId, setPayrollRunId] = useState<string | null>(null);
  const [totals, setTotals] = useState<{ net: number, count: number } | null>(null);
  const [selectedPayslipPreview, setSelectedPayslipPreview] = useState<HrPayslipDto | null>(null);
  
  const { mutate: runPayroll, isPending: isRunning, error: runError } = useRunPayroll();
  const { mutate: dispatchWhatsApp, isPending: isDispatching } = useDispatchPayslips();
  const { data: payslipsData } = useGetPayslipsByRun(payrollRunId);
  const { payslipRef, generatePdf, isGenerating } = usePayslipPdf();
  
  const check = usePayrollCheck();
  const [warning, setWarning] = useState(false);

  const [exporting, setExporting] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  const workOut = () => {
    runPayroll(
      { 
        hospitalId, 
        month: selectedMonth.getMonth() + 1, 
        year: selectedMonth.getFullYear() 
      },
      {
        onSuccess: (data) => {
          if (data.hrPayrollRunId) {
            setPayrollRunId(data.hrPayrollRunId);
            setTotals({
              net: data.totalNetDisbursement || 0,
              count: data.payslipsGenerated || 0
            });
            setStep(2);
          }
        }
      }
    );
  };

  // Attendance is checked at the moment of approving; the warning opens only when something is unsettled.
  const approve = () => {
    if (!payrollRunId) return;
    check.mutate(payrollRunId, {
      onSuccess: c => { if (needsWarning(c)) setWarning(true); else { setWarning(false); setStep(3); } },
      onError: () => setWarning(true),
    });
  };

  const handleDownload = async (format: string) => {
    if (!payrollRunId) return;
    try {
      setExporting(format);
      setLocalError(null);
      await downloadBankExport(payrollRunId, format);
    } catch (err: unknown) {
      const error = err as Error;
      setLocalError(error.message || 'Export failed');
    } finally {
      setExporting(null);
    }
  };

  const handleWhatsAppDispatch = () => {
    if (!payrollRunId) return;
    dispatchWhatsApp(payrollRunId, {
      onSuccess: () => {
        setStep(4);
      }
    });
  };

  const monthOptions = Array.from({ length: 6 }).map((_, i) => {
    const d = subMonths(new Date(), i);
    return {
      date: d,
      label: format(d, 'MMMM yyyy'),
      value: `${d.getFullYear()}-${d.getMonth() + 1}`
    };
  });

  // Salaried staff with no salary set get no payslip; say who, before and after working it out.
  const { data: staff = [] } = useHrEmployees({ hospitalId, isActive: true });
  const noSalary = staff.filter(e => e.payrollTrack === 'TRACK_A_SALARIED' && !e.hasSalaryStructure).map(e => `${e.firstName} ${e.lastName}`);
  const noSalaryNote = noSalary.length > 0 && (
    <p className="text-sm text-amber-800">
      No payslip for {noSalary.join(', ')}: no salary is set. Open their record on the Staff page and press Revise salary.
    </p>
  );

  const STEPS = ['Work it out', 'Check the total', 'Pay and send payslips'];
  const monthName = format(selectedMonth, 'MMMM yyyy');

  return (
    <div className="space-y-4">
      <PageHead
        title="Payroll"
        objective="Pay a month's salaries: work them out, check the total, then download the bank file and send payslips."
      />

      <Box>
        <div className="border-b border-gray-100 px-4 py-2.5 text-sm text-gray-600 dark:border-gray-800 dark:text-gray-400">
          {step < 4
            ? <>Step {step} of 3: <span className="font-medium text-gray-900 dark:text-white">{STEPS[step - 1]}</span>{step > 1 && <> for {monthName}</>}</>
            : <>Done for {monthName}</>}
        </div>

        <div className="space-y-4 p-4">
          {step === 1 && (
            <>
              <label className="block text-sm text-gray-700 dark:text-gray-300">
                Month
                <select
                  className="mt-1 block w-full max-w-xs rounded-md border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#0f5fb8] dark:border-gray-700 dark:bg-gray-900"
                  value={`${selectedMonth.getFullYear()}-${selectedMonth.getMonth() + 1}`}
                  onChange={(e) => {
                    const [y, m] = e.target.value.split('-');
                    setSelectedMonth(new Date(parseInt(y), parseInt(m) - 1, 1));
                  }}
                >
                  {monthOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                </select>
              </label>
              <p className="text-sm text-gray-600 dark:text-gray-400">
                Pay comes from that month's attendance, leave and duties. Fix missed punches and decide waiting leave first, or the pay will be wrong.
              </p>
              {noSalaryNote}
              {runError && <p className="text-sm text-red-700">{runError.message}</p>}
              <Button kind="primary" onClick={workOut} disabled={isRunning}>
                {isRunning ? 'Working it out…' : `Work out ${monthName}`}
              </Button>
            </>
          )}

          {step === 2 && (
            <>
              <dl className="grid max-w-md grid-cols-2 gap-y-1 text-sm">
                <dt className="text-gray-600 dark:text-gray-400">Payslips</dt>
                <dd className="font-medium text-gray-900 dark:text-white">{totals?.count || 0}</dd>
                <dt className="text-gray-600 dark:text-gray-400">Total take-home pay</dt>
                <dd className="font-medium text-gray-900 dark:text-white">₹{(totals?.net ?? 0).toLocaleString('en-IN')}</dd>
              </dl>
              {noSalaryNote}
              {runError && <p className="text-sm text-red-700">{runError.message}</p>}
              <p className="text-sm text-amber-800">Once you download the bank file or send payslips, this month's payroll is locked and cannot be worked out again.</p>
              <div className="flex gap-2">
                <Button onClick={() => setStep(1)}>Back</Button>
                <Button kind="primary" onClick={approve} disabled={check.isPending || isRunning}>
                  {isRunning ? 'Working it out…' : check.isPending ? 'Checking attendance…' : 'Approve and go to payment'}
                </Button>
              </div>
            </>
          )}

          {step === 3 && (
            <>
              {localError && <p className="text-sm text-red-700">{localError}</p>}
              <section>
                <h3 className="text-sm font-medium text-gray-900 dark:text-white">1. Download the bank file</h3>
                <p className="mb-2 text-sm text-gray-600 dark:text-gray-400">Upload it in your bank's bulk NEFT page.</p>
                <div className="flex flex-wrap gap-2">
                  {(['HDFC', 'SBI', 'GENERIC'] as const).map(bank => (
                    <Button key={bank} onClick={() => handleDownload(bank)} disabled={exporting !== null}>
                      {exporting === bank ? 'Downloading…' : bank === 'GENERIC' ? 'Other bank (CSV)' : `${bank} file`}
                    </Button>
                  ))}
                </div>
              </section>
              <section>
                <h3 className="text-sm font-medium text-gray-900 dark:text-white">2. Send payslips on WhatsApp</h3>
                <p className="mb-2 text-sm text-gray-600 dark:text-gray-400">Each of the {totals?.count || 0} staff gets their own payslip.</p>
                <Button kind="primary" onClick={handleWhatsAppDispatch} disabled={isDispatching}>
                  {isDispatching ? 'Sending…' : 'Send payslips'}
                </Button>
              </section>
              {payslipsData?.payslips && payslipsData.payslips.length > 0 && (
                <section>
                  <h3 className="mb-1 text-sm font-medium text-gray-900 dark:text-white">Payslips</h3>
                  <div className="divide-y divide-gray-100 rounded-md border border-gray-200 dark:divide-gray-800 dark:border-gray-800">
                    {payslipsData.payslips.map(ps => (
                      <div key={ps.hrPayslipId} className="flex items-center justify-between gap-3 px-3 py-2 text-sm">
                        <span className="min-w-0 truncate text-gray-900 dark:text-white">{ps.employeeName}</span>
                        <span className="ml-auto text-gray-600">₹{ps.netSalary.toLocaleString('en-IN')}</span>
                        <button
                          className="text-[#0f5fb8] underline disabled:opacity-50"
                          disabled={isGenerating && selectedPayslipPreview?.hrPayslipId === ps.hrPayslipId}
                          onClick={() => {
                            setSelectedPayslipPreview(ps);
                            generatePdf(ps, `${selectedMonth.getMonth() + 1}/${selectedMonth.getFullYear()}`);
                          }}
                        >
                          {isGenerating && selectedPayslipPreview?.hrPayslipId === ps.hrPayslipId ? 'Making PDF…' : 'PDF'}
                        </button>
                      </div>
                    ))}
                  </div>
                </section>
              )}
              <Button onClick={() => setStep(2)}>Back</Button>
            </>
          )}

          {step === 4 && (
            <p className="text-sm text-gray-800 dark:text-gray-200">
              Payslips sent to all {totals?.count} staff on WhatsApp. {monthName} payroll is closed.
            </p>
          )}
        </div>
      </Box>

      {warning && !check.isPending && (
        <PayrollWarning
          monthName={format(selectedMonth, 'MMMM')}
          check={check.data}
          onClose={() => setWarning(false)}
          onApprove={() => { setWarning(false); setStep(3); }}
          onRetry={approve}
          onWorkOutAgain={() => { setWarning(false); workOut(); }}
          onFix={onOpenAttendance && (view => onOpenAttendance(view, format(selectedMonth, 'yyyy-MM')))}
        />
      )}

      {/* Off-screen payslip used to make the PDF */}
      <div style={{ position: 'absolute', top: '-9999px', left: '-9999px' }}>
        {selectedPayslipPreview && (
          <PayslipDocument
            ref={payslipRef}
            payslip={selectedPayslipPreview}
            hospitalName="1HMS Hospital Group"
            monthYear={`${selectedMonth.getMonth() + 1}/${selectedMonth.getFullYear()}`}
          />
        )}
      </div>
    </div>
  );
};
