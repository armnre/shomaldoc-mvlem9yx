import { CalendarDays } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { fa, jalali } from '../lib/format';

export type DateTone = 'primary' | 'green' | 'amber' | 'red' | 'sky' | 'violet' | 'gray';

export const DATE_TONES: Record<DateTone, string> = {
  primary: 'border-primary/20 bg-primary/5 text-primary',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-300',
  amber: 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300',
  red: 'border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300',
  sky: 'border-sky-200 bg-sky-50 text-sky-700 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-300',
  violet: 'border-violet-200 bg-violet-50 text-violet-700 dark:border-violet-900 dark:bg-violet-950/40 dark:text-violet-300',
  gray: 'border-border bg-muted/60 text-muted-foreground',
};

/** "۳ روز پیش" / "۵ روز دیگر" / "امروز". */
export function relDays(iso?: string) {
  if (!iso) return '';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  const days = Math.round((d.getTime() - Date.now()) / 86_400_000);
  if (days === 0) return 'امروز';
  return days > 0 ? `${fa(days)} روز دیگر` : `${fa(-days)} روز پیش`;
}

/** Colored date pill so key dates stand out at a glance. */
export default function DateChip({ iso, tone = 'primary', withTime, relative, className }: { iso?: string; tone?: DateTone; withTime?: boolean; relative?: boolean; className?: string }) {
  if (!iso) return <span className="text-sm text-muted-foreground">—</span>;
  const rel = relative ? relDays(iso) : '';
  return (
    <span className={cn('chip', DATE_TONES[tone], className)}>
      <CalendarDays className="h-3.5 w-3.5" />
      {jalali(iso, withTime)}
      {rel && <span className="opacity-70">· {rel}</span>}
    </span>
  );
}
