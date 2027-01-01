import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, Circle, Clock, FileText, Landmark, XCircle } from 'lucide-react';
import { iranDocSteps, type IranDocStepsOutputType } from 'zitejs/api';
import { Badge } from '@project/components/ui/badge';
import { Button } from '@project/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Skeleton } from '@project/components/ui/skeleton';
import { Textarea } from '@project/components/ui/textarea';
import DatePicker from './JalaliDatePicker';
import FileUploader, { type UploadedFile } from './FileUploader';
import { useSession } from '../lib/session';
import { errMsg, fa, jalali } from '../lib/format';

type Step = IranDocStepsOutputType['steps'][number];

const STATUS: Record<string, { label: string; icon: typeof Circle; cls: string }> = {
  pending: { label: 'انجام نشده', icon: Circle, cls: 'text-muted-foreground' },
  submitted: { label: 'در انتظار بررسی', icon: Clock, cls: 'text-amber-600' },
  supervisor_approved: { label: 'تأیید استاد راهنما — در انتظار تحصیلات تکمیلی', icon: Clock, cls: 'text-sky-600' },
  approved: { label: 'تأیید شد', icon: CheckCircle2, cls: 'text-emerald-600' },
  rejected: { label: 'نیاز به اصلاح', icon: XCircle, cls: 'text-destructive' },
};
const HELP: Record<string, string> = {
  literature: 'پیش از ارسال پیشینهٔ تحقیق، جست‌وجوی پیشینهٔ پژوهش را در ایرانداک انجام دهید و گواهی آن را بارگذاری کنید. تأیید با استاد راهنما است.',
  similarity: 'پس از آماده‌شدن نسخهٔ نهایی، آن را در سامانهٔ تیک (tik.irandoc.ac.ir) همانندجویی کنید و کد رهگیری، درصد همانندی و گزارش را ثبت کنید. تأیید با تحصیلات تکمیلی است.',
  registration: 'پس از دفاع، نسخهٔ نهایی پایان‌نامه را در ایرانداک ثبت کنید و کد رهگیری و گواهی ثبت را بارگذاری کنید. تأیید با تحصیلات تکمیلی است و شرط آغاز فارغ‌التحصیلی است.',
};

/** The three IranDoc steps of a thesis: research background, TIK plagiarism check, final registration. */
export default function IranDocSteps({ thesisId, onChange }: { thesisId: string; onChange?: () => void }) {
  const { token } = useSession();
  const [steps, setSteps] = useState<Step[] | null>(null);
  const load = useCallback(() => iranDocSteps({ token, thesisId }).then((r) => setSteps(r.steps)).catch((e) => toast.error(errMsg(e))), [token, thesisId]);
  useEffect(() => { load(); }, [load]);
  const run = async (args: Omit<Parameters<typeof iranDocSteps>[0], 'token' | 'thesisId'>, msg: string) => {
    const r = await iranDocSteps({ token, thesisId, ...args });
    setSteps(r.steps);
    toast.success(msg);
    onChange?.();
  };
  return (
    <Card>
      <CardHeader className="pb-3"><CardTitle className="flex items-center gap-2 text-base"><Landmark className="h-4 w-4 text-primary" />مراحل ایرانداک</CardTitle></CardHeader>
      <CardContent>
        {!steps ? <div className="space-y-3">{[0, 1, 2].map((i) => <Skeleton key={i} className="h-14 w-full" />)}</div> : (
          <ol className="space-y-3">{steps.map((s, i) => <StepRow key={s.stage} n={i + 1} s={s} run={run} />)}</ol>
        )}
      </CardContent>
    </Card>
  );
}

type Run = (args: Omit<Parameters<typeof iranDocSteps>[0], 'token' | 'thesisId'>, msg: string) => Promise<void>;

function StepRow({ n, s, run }: { n: number; s: Step; run: Run }) {
  const st = STATUS[s.status] ?? STATUS.pending;
  const Icon = st.icon;
  const [open, setOpen] = useState(false);
  return (
    <li className="rounded-lg border p-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-start gap-2">
          <Icon className={`mt-0.5 h-5 w-5 shrink-0 ${st.cls}`} />
          <div className="min-w-0">
            <div className="font-medium">{fa(n)}. {s.label}</div>
            <div className="text-xs text-muted-foreground">بررسی‌کننده: {s.reviewerLabel}</div>
          </div>
        </div>
        <Badge variant="outline" className={st.cls}>{st.label}</Badge>
      </div>
      {s.status !== 'pending' && <StepDetails s={s} />}
      {s.canReview && <ReviewBox s={s} run={run} />}
      {s.canSubmit && (open
        ? <SubmitForm s={s} run={run} onClose={() => setOpen(false)} />
        : <div className="mt-3"><p className="mb-2 text-xs text-muted-foreground">{HELP[s.stage]}</p><Button size="sm" onClick={() => setOpen(true)}>{s.officeEntry ? 'ثبت مستقیم توسط تحصیلات تکمیلی' : s.status === 'pending' ? 'ثبت اطلاعات این مرحله' : s.status === 'rejected' ? 'ثبت اطلاعات اصلاح‌شده' : 'ویرایش اطلاعات ثبت‌شده'}</Button></div>)}
    </li>
  );
}

function StepDetails({ s }: { s: Step }) {
  return (
    <div className="mt-2 space-y-1 pr-7 text-sm">
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground">
        <span>کد رهگیری: <b dir="ltr" className="text-foreground">{s.trackingCode}</b></span>
        {s.doneOn && <span>تاریخ: {jalali(s.doneOn)}</span>}
        {s.similarityPercent != null && <span>درصد همانندی: <b className="text-foreground">{fa(s.similarityPercent)}٪</b></span>}
      </div>
      <div className="flex flex-wrap gap-2">{s.files.map((f) => <a key={f.url} href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary hover:underline"><FileText className="h-3.5 w-3.5" />{f.name}</a>)}</div>
      {s.reviewComment && <p className={s.status === 'rejected' ? 'text-destructive' : 'text-muted-foreground'}>نظر {s.reviewedBy || s.reviewerLabel}: {s.reviewComment}</p>}
      {s.status === 'approved' && s.reviewedAt && <p className="text-xs text-muted-foreground">تأیید توسط {s.reviewedBy || s.reviewerLabel} — {jalali(s.reviewedAt)}</p>}
    </div>
  );
}

function SubmitForm({ s, run, onClose }: { s: Step; run: Run; onClose: () => void }) {
  const [code, setCode] = useState(s.trackingCode);
  const [date, setDate] = useState<Date | undefined>();
  const [pct, setPct] = useState(s.similarityPercent != null ? String(s.similarityPercent) : '');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const pctOk = !s.needsPercent || (pct.trim() !== '' && Number(pct) >= 0 && Number(pct) <= 100);
  const valid = code.trim().length >= 3 && !!date && date <= new Date() && (files.length > 0 || s.officeEntry) && pctOk;
  const submit = async () => {
    if (!date) return;
    setBusy(true);
    try {
      await run({ op: 'submit', stage: s.stage, trackingCode: code.trim(), doneOn: date.toISOString().slice(0, 10), similarityPercent: s.needsPercent ? Number(pct) : undefined, files }, s.officeEntry ? 'مرحله ثبت و تأیید شد.' : 'اطلاعات مرحله برای بررسی ارسال شد.');
      onClose();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="mt-3 space-y-3 rounded-md bg-muted/40 p-3">
      <p className="text-xs text-muted-foreground">{HELP[s.stage]}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5"><Label>کد رهگیری ایرانداک</Label><Input dir="ltr" value={code} onChange={(e) => setCode(e.target.value)} /></div>
        <div className="space-y-1.5"><Label>تاریخ انجام</Label><DatePicker value={date} onChange={setDate} /></div>
        {s.needsPercent && <div className="space-y-1.5"><Label>درصد همانندی (گزارش تیک)</Label><Input type="number" min={0} max={100} step="0.1" dir="ltr" value={pct} onChange={(e) => setPct(e.target.value)} /></div>}
      </div>
      <div className="space-y-1.5"><Label>{s.fileLabel} ({s.officeEntry ? 'اختیاری' : 'الزامی'})</Label><FileUploader files={files} onChange={setFiles} /></div>
      <div className="flex gap-2"><Button size="sm" onClick={submit} disabled={!valid || busy}>{busy ? 'در حال ارسال…' : s.officeEntry ? 'ثبت و تأیید توسط تحصیلات تکمیلی' : 'ارسال برای بررسی'}</Button><Button size="sm" variant="outline" onClick={onClose}>انصراف</Button></div>
    </div>
  );
}

function ReviewBox({ s, run }: { s: Step; run: Run }) {
  const [comment, setComment] = useState('');
  const [busy, setBusy] = useState(false);
  const act = async (op: 'approve' | 'reject') => {
    setBusy(true);
    try { await run({ op, stage: s.stage, comment: comment.trim() || undefined }, op === 'approve' ? 'مرحله تأیید شد.' : 'مرحله برای اصلاح به دانشجو برگشت.'); setComment(''); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <div className="mt-3 space-y-2 rounded-md border border-dashed p-3">
      <Textarea rows={2} placeholder="توضیح (برای رد الزامی است)" value={comment} onChange={(e) => setComment(e.target.value)} />
      <div className="flex gap-2">
        <Button size="sm" onClick={() => act('approve')} disabled={busy}>تأیید</Button>
        <Button size="sm" variant="outline" className="text-destructive" onClick={() => act('reject')} disabled={busy || comment.trim().length < 3}>رد و بازگشت به دانشجو</Button>
      </div>
    </div>
  );
}
