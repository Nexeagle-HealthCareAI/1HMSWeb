import React from 'react';
import { Badge } from '@/components/ui/badge';

export type Tone = 'ok' | 'warn' | 'bad' | 'neutral' | 'info';
const TONES: Record<Tone, string> = {
  ok: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300',
  warn: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300',
  bad: 'bg-red-50 text-red-700 border-red-200 dark:bg-red-950 dark:text-red-300',
  neutral: 'bg-muted text-muted-foreground border-border',
  info: 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300',
};
export const Chip: React.FC<{ tone: Tone; children: React.ReactNode }> = ({ tone, children }) => (
  <Badge variant="outline" className={`font-semibold whitespace-nowrap ${TONES[tone]}`}>{children}</Badge>
);
