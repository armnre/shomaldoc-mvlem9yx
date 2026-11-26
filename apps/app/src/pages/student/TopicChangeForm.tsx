import { useState } from 'react';
import { Replace } from 'lucide-react';
import FormCard from '../../components/FormCard';
import { toast } from 'sonner';
import { requestTopicChange } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Textarea } from '@project/components/ui/textarea';
import FileUploader, { type UploadedFile } from '../../components/FileUploader';
import { useSession } from '../../lib/session';
import { errMsg, fa } from '../../lib/format';

export default function TopicChangeForm({ currentTitle, onDone }: { currentTitle: string; onDone: () => void }) {
  const { token } = useSession();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [reason, setReason] = useState('');
  const [files, setFiles] = useState<UploadedFile[]>([]);
  const [busy, setBusy] = useState(false);
  const valid = title.trim().length >= 5 && title.trim() !== currentTitle.trim() && reason.trim().length >= 20;
  const submit = async () => {
    setBusy(true);
    try {
      await requestTopicChange({ token, newTitle: title, newTitleEn: titleEn, reason, files });
      toast.success('درخواست تغییر موضوع ثبت و برای بررسی ارسال شد.');
      setOpen(false);
      onDone();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  if (!open) return (
    <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-3 rounded-2xl border border-dashed bg-card p-4 text-right transition-colors hover:border-primary/50 hover:bg-primary/[0.03]">
      <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-muted text-muted-foreground"><Replace className="h-4 w-4" /></span>
      <div><div className="text-sm font-semibold">درخواست تغییر موضوع</div><div className="text-xs text-muted-foreground">در صورت نیاز به اصلاح عنوان، درخواست خود را ثبت کنید.</div></div>
    </button>
  );
  return (
    <FormCard icon={Replace} title="درخواست تغییر موضوع"
      footer={<><Button variant="ghost" onClick={() => setOpen(false)}>انصراف</Button><Button className="sm:min-w-36" disabled={!valid || busy} onClick={submit}>{busy ? 'در حال ارسال…' : 'ارسال درخواست'}</Button></>}>
        <div className="rounded-xl bg-muted p-3 text-sm leading-7"><span className="text-muted-foreground">موضوع فعلی: </span>{currentTitle}</div>
        <div className="space-y-1.5"><Label htmlFor="nt">عنوان جدید (فارسی)</Label><Input id="nt" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
        <div className="space-y-1.5"><Label htmlFor="nte">عنوان جدید (انگلیسی)</Label><Input id="nte" dir="ltr" value={titleEn} onChange={(e) => setTitleEn(e.target.value)} /></div>
        <div className="space-y-1.5">
          <Label htmlFor="rs">دلیل تغییر</Label>
          <Textarea id="rs" rows={4} value={reason} onChange={(e) => setReason(e.target.value)} />
          <p className="text-xs text-muted-foreground">{fa(reason.trim().length)} نویسه (حداقل ۲۰)</p>
        </div>
        <FileUploader files={files} onChange={setFiles} />
    </FormCard>
  );
}
