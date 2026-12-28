import React from 'react';
import { Button } from '@/components/ui/button';

interface Props {
  title: string;
  message?: string;
  action?: { label: string; onClick: () => void };
}

/** One centred white card for "nothing to show" screens (spec 5, 6 and 3.6). */
export const EmptyCard: React.FC<Props> = ({ title, message, action }) => (
  <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center">
    <h2 className="text-lg font-bold text-slate-900">{title}</h2>
    {message && <p className="mt-1.5 text-sm text-slate-600">{message}</p>}
    {action && (
      <Button className="mt-5" onClick={action.onClick}>
        {action.label}
      </Button>
    )}
  </div>
);
