import React, { useEffect, useState } from 'react';
import { BedDouble } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
    AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useToast } from '@/hooks/use-toast';
import { admissionReferralApi, AdmissionReferralItem } from '@/features/ipd-redesign/services/admissionReferralApi';
import { STATUS_TONE, admissionReferralStatusText } from '@/features/ipd-redesign/utils/referralStatus';
import { admissionSummary } from './consult/admissionAdvice';

interface Props {
    hospitalId: string;
    patientId: string;
    /** Bump to reload after the Advise admission dialog saves. */
    version?: number;
    /** Edit reopens the Advise admission dialog (only while the advice is still pending). */
    onEdit?: () => void;
    /** Tells the pad which advice is current, so the prescription can print "Admission advised: ...". */
    onLoaded?: (referral: AdmissionReferralItem | null) => void;
}

/** Latest "advise admission" for this patient. While it is pending: chip, summary, Edit and Remove
 *  (D56, as in the prototype). Once the desk has acted: the plain status line.
 *  Renders nothing if the patient has never been advised. */
export const AdmissionStatusBanner: React.FC<Props> = ({ hospitalId, patientId, version = 0, onEdit, onLoaded }) => {
    const { toast } = useToast();
    const [referral, setReferral] = useState<AdmissionReferralItem | null>(null);
    const [confirmRemove, setConfirmRemove] = useState(false);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let cancelled = false;
        if (!hospitalId || !patientId) {
            setReferral(null);
            onLoaded?.(null);
            return;
        }
        admissionReferralApi.list({ hospitalId, patientId })
            .then(res => {
                if (cancelled) return;
                const r = res?.referrals?.[0] ?? null;
                setReferral(r);
                onLoaded?.(r);
            })
            .catch(() => { if (!cancelled) { setReferral(null); onLoaded?.(null); } });
        return () => { cancelled = true; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [hospitalId, patientId, version, reload]);

    const remove = async () => {
        if (!referral) return;
        try {
            const res = await admissionReferralApi.updateStatus({
                referralId: referral.referralId,
                statusCode: 'NOT_ADMITTED',
                notAdmittedReason: 'Removed by the referring doctor',
            });
            if (!res?.success) throw new Error(res?.message || 'Could not remove the admission advice.');
            toast({ title: 'Admission advice removed' });
            setReload(n => n + 1);
        } catch (e: unknown) {
            toast({ title: 'Could not remove the admission advice', description: e instanceof Error ? e.message : '', variant: 'destructive' });
        }
    };

    if (!referral) return null;

    if (referral.statusCode !== 'PENDING') {
        // Already taken up by the desk: show the status only. Nothing to edit or remove from the pad.
        return (
            <div className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold ${STATUS_TONE[referral.statusCode]}`} style={{ order: -2 }}>
                <BedDouble className="h-4 w-4 shrink-0" />
                <span>{admissionReferralStatusText(referral)}</span>
            </div>
        );
    }

    return (
        <>
            <div className="flex flex-wrap items-center gap-2 rounded-lg border px-3 py-2 text-sm bg-card" style={{ order: -2 }} data-testid="admission-banner">
                <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${STATUS_TONE.FOLLOW_UP}`}>
                    <BedDouble className="h-3.5 w-3.5" />Admission advised
                </span>
                <span data-testid="admission-summary">{admissionSummary(referral)}</span>
                <span className="flex-1" />
                {onEdit && <Button variant="ghost" size="sm" onClick={onEdit} data-testid="admission-edit">Edit</Button>}
                <Button variant="ghost" size="sm" onClick={() => setConfirmRemove(true)} data-testid="admission-remove">Remove</Button>
            </div>
            <AlertDialog open={confirmRemove} onOpenChange={setConfirmRemove}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Remove admission advice?</AlertDialogTitle>
                        <AlertDialogDescription>The front desk and admitting team will see it as not admitted. You can advise again any time.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Keep it</AlertDialogCancel>
                        <AlertDialogAction onClick={remove}>Remove</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
};

export default AdmissionStatusBanner;
