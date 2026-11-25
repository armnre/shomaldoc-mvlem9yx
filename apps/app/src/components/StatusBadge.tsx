import { cn } from '@project/components/lib/utils';
import { STATUS } from '../lib/format';

export const TONES = {
  gray: 'border-border bg-muted text-muted-foreground',
  amber: 'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-900 dark:bg-amber-950/50 dark:text-amber-200',
  blue: 'border-sky-200 bg-sky-50 text-sky-800 dark:border-sky-900 dark:bg-sky-950/50 dark:text-sky-200',
  green: 'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200',
  red: 'border-red-200 bg-red-50 text-red-800 dark:border-red-900 dark:bg-red-950/50 dark:text-red-200',
};
export const DOTS = { gray: 'bg-muted-foreground', amber: 'bg-amber-500', blue: 'bg-sky-500', green: 'bg-emerald-500', red: 'bg-red-500' };

export default function StatusBadge({ status, className }: { status: string; className?: string }) {
  const s = STATUS[status] ?? { label: status || '—', tone: 'gray' as const };
  const live = s.tone === 'amber' || s.tone === 'blue';
  return (
    <span className={cn('chip', TONES[s.tone], className)}>
      <span className="relative flex h-2 w-2">
        {live && <span className={cn('absolute inline-flex h-full w-full animate-ping rounded-full opacity-60', DOTS[s.tone])} />}
        <span className={cn('relative inline-flex h-2 w-2 rounded-full', DOTS[s.tone])} />
      </span>
      {s.label}
    </span>
  );
}
