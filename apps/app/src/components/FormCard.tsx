import type { LucideIcon } from 'lucide-react';
import { AlertTriangle } from 'lucide-react';
import { cn } from '@project/components/lib/utils';

/** One consistent shell for every student action form: header, reviewer feedback, body, action footer. */
export default function FormCard({ icon: Icon, step, title, description, comment, commentTone = 'amber', footer, children, className }: {
  icon: LucideIcon; step?: string; title: string; description?: string; comment?: string; commentTone?: 'amber' | 'red';
  footer?: React.ReactNode; children: React.ReactNode; className?: string;
}) {
  return (
    <div className={cn('animate-in-up overflow-hidden rounded-2xl border bg-card shadow-sm', className)}>
      <div className="flex items-start gap-3 border-b bg-muted/30 px-4 py-4 sm:px-6">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
        <div className="min-w-0 space-y-0.5">
          {step && <div className="text-[11px] font-semibold text-primary">{step}</div>}
          <h3 className="font-bold leading-7">{title}</h3>
          {description && <p className="text-sm leading-6 text-muted-foreground">{description}</p>}
        </div>
      </div>
      <div className="space-y-5 p-4 sm:p-6">
        {comment && (
          <div className={cn('flex gap-3 rounded-xl border p-3 text-sm leading-7',
            commentTone === 'red' ? 'border-destructive/30 bg-destructive/5' : 'border-amber-300/70 bg-amber-50 dark:bg-amber-950/30')}>
            <AlertTriangle className={cn('mt-1 h-4 w-4 shrink-0', commentTone === 'red' ? 'text-destructive' : 'text-amber-600')} />
            <div><div className="text-xs font-bold">نظر بررسی‌کننده</div>{comment}</div>
          </div>
        )}
        {children}
      </div>
      {footer && <div className="flex flex-col-reverse gap-2 border-t bg-muted/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-end sm:px-6">{footer}</div>}
    </div>
  );
}
