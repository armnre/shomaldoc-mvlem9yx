import { Check } from 'lucide-react';
import { cn } from '@project/components/lib/utils';
import { fa, STAGES } from '../lib/format';

/** Horizontal phase tracker: done (filled), current (ringed + pulsing), upcoming (muted). */
export default function Stepper({ status }: { status: string }) {
  const idx = STAGES.findIndex((s) => s.statuses.includes(status));
  return (
    <div className="-mx-1 overflow-x-auto px-1 pb-1">
      <ol className="flex min-w-max items-start" aria-label="مراحل پرونده">
        {STAGES.map((s, i) => {
          const done = idx > i || status === 'GRADUATED' || (['PROPOSAL_APPROVED', 'DEFENDED'].includes(status) && i <= idx);
          const cur = idx === i && !done;
          return (
            <li key={s.key} className="flex w-[104px] flex-col items-center text-center sm:w-[112px]" aria-current={cur ? 'step' : undefined}>
              <div className="flex w-full items-center">
                <span className={cn('h-0.5 flex-1 rounded', i === 0 ? 'invisible' : done || cur ? 'bg-primary' : 'bg-border')} />
                <span className={cn('relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition-all',
                  done && 'border-primary bg-primary text-primary-foreground shadow-sm',
                  cur && 'border-sidebar-primary bg-card text-primary ring-4 ring-sidebar-primary/25',
                  !done && !cur && 'border-border bg-card text-muted-foreground')}>
                  {cur && <span className="absolute inset-0 animate-ping rounded-full bg-sidebar-primary/20" />}
                  {done ? <Check className="h-4 w-4" /> : fa(i + 1)}
                </span>
                <span className={cn('h-0.5 flex-1 rounded', i === STAGES.length - 1 ? 'invisible' : done ? 'bg-primary' : 'bg-border')} />
              </div>
              <span className={cn('mt-2 px-1 text-[11px] leading-snug sm:text-xs', cur ? 'font-bold text-foreground' : done ? 'text-foreground/80' : 'text-muted-foreground')}>{s.label}</span>
              {cur && <span className="mt-1 rounded-full bg-sidebar-primary/15 px-2 py-0.5 text-[10px] font-bold text-accent-foreground">مرحلهٔ فعلی</span>}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
