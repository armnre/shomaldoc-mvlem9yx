import { FileCheck2, FileWarning } from 'lucide-react';
import type { ThesisDetailOutputType } from 'zitejs/api';
import { Card, CardContent } from '@project/components/ui/card';
import { cn } from '@project/components/lib/utils';
import { FileLinks } from './CaseFile';
import ProposalExportButtons from './ProposalExportButtons';
import { fa } from '../lib/format';

const LABEL: Record<string, string> = { submitted: 'در انتظار بررسی', approved: 'تأیید شده', revision: 'نیازمند اصلاح', superseded: 'جایگزین شده' };

/** Shows the active proposal file (or that it is missing) right on the case. */
export default function ProposalFileCard({ d }: { d: ThesisDetailOutputType }) {
  const v = d.versions.find((x) => x.kind === 'proposal' && x.isActive);
  if (!v && !d.thesis?.proposalApprovedAt && !['PROPOSAL_DRAFT', 'PROPOSAL_REVISION', 'PROPOSAL_REVIEW'].includes(d.thesis?.status ?? '')) return null;
  const ok = !!v && v.files.length > 0;
  return (
    <Card className={cn('border-r-4', ok ? 'border-r-emerald-500' : 'border-r-amber-500')}>
      <CardContent className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <span className={cn('flex h-11 w-11 items-center justify-center rounded-xl', ok ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300')}>
          {ok ? <FileCheck2 className="h-5 w-5" /> : <FileWarning className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1 space-y-1">
          <div className="font-bold">فایل پروپوزال {v && <span className="text-xs font-normal text-muted-foreground">· نسخهٔ {fa(v.versionNumber)} · {LABEL[v.reviewStatus] ?? v.reviewStatus}</span>}</div>
          {ok ? <FileLinks files={v!.files} /> : <p className="text-sm text-muted-foreground">هنوز فایل پروپوزال بارگذاری نشده است.</p>}
        </div>
        {d.thesis && <ProposalExportButtons thesisId={d.thesis.id} />}
      </CardContent>
    </Card>
  );
}
