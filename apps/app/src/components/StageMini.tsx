import { cn } from '@project/components/lib/utils';
import { fa, STAGES } from '../lib/format';

/** Compact "phase N of M" with a segmented bar — shows where a case is at a glance. */
export default function StageMini({ status }: { status: string }) {
  const idx = STAGES.findIndex((s) => s.statuses.includes(status));
  if (idx < 0 && status !== 'GRADUATED') return null;
  const at = status === 'GRADUATED' ? STAGES.length : idx;
  return (
    <span className="inline-flex items-center gap-2" title={STAGES[Math.min(at, STAGES.length - 1)]?.label}>
      <span className="flex gap-0.5">
        {STAGES.map((s, i) => (
          <span key={s.key} className={cn('h-1.5 w-2.5 rounded-full', i < at ? 'bg-primary' : i === at ? 'bg-sidebar-primary' : 'bg-border')} />
        ))}
      </span>
      <span className="text-[11px] text-muted-foreground">مرحلهٔ {fa(Math.min(at + 1, STAGES.length))} از {fa(STAGES.length)}</span>
    </span>
  );
}
