import { useRef, useState } from 'react';
import { useUpload } from 'zitejs/upload';
import { toast } from 'sonner';
import { CheckCircle2, FileText, Loader2, UploadCloud, X } from 'lucide-react';
import { Button } from '@project/components/ui/button';
import { cn } from '@project/components/lib/utils';

export type UploadedFile = { url: string; filename: string };

const ALL = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png'];
const DOCS = ['pdf', 'doc', 'docx'];
const MAX_MB = 20;

/** Drop zone uploader. `docsOnly` restricts to PDF/Word (proposal, final thesis). */
export default function FileUploader({ files, onChange, docsOnly, required }: { files: UploadedFile[]; onChange: (f: UploadedFile[]) => void; docsOnly?: boolean; required?: boolean }) {
  const { upload, isUploading } = useUpload();
  const ref = useRef<HTMLInputElement>(null);
  const [drag, setDrag] = useState(false);
  const allowed = docsOnly ? DOCS : ALL;
  const handle = async (f: File) => {
    const ext = f.name.split('.').pop()?.toLowerCase() ?? '';
    if (!allowed.includes(ext)) return toast.error(docsOnly ? 'فقط فایل PDF یا Word (DOC/DOCX) مجاز است.' : 'فقط فایل‌های PDF، Word و تصویر (JPG/PNG) مجاز است.');
    if (f.size > MAX_MB * 1024 * 1024) return toast.error(`حداکثر حجم فایل ${MAX_MB} مگابایت است.`);
    const head = new Uint8Array(await f.slice(0, 4).arrayBuffer());
    const isPdf = head[0] === 0x25 && head[1] === 0x50 && head[2] === 0x44 && head[3] === 0x46;
    const isZip = head[0] === 0x50 && head[1] === 0x4b;
    const isOle = head[0] === 0xd0 && head[1] === 0xcf;
    const isJpg = head[0] === 0xff && head[1] === 0xd8;
    const isPng = head[0] === 0x89 && head[1] === 0x50;
    if (((ext === 'jpg' || ext === 'jpeg') && !isJpg) || (ext === 'png' && !isPng) || (ext === 'pdf' && !isPdf) || (ext === 'docx' && !isZip) || (ext === 'doc' && !isOle))
      return toast.error('محتوای فایل با پسوند آن مطابقت ندارد. فایل را دوباره ذخیره و بارگذاری کنید.');
    try {
      const { url } = await upload(f);
      onChange([...files, { url, filename: f.name }]);
      toast.success(`فایل «${f.name}» بارگذاری شد.`);
    } catch (e) {
      toast.error(e instanceof Error && e.message ? e.message : 'بارگذاری فایل ناموفق بود.');
    }
  };
  const pick = (e: React.ChangeEvent<HTMLInputElement>) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void handle(f); };
  return (
    <div className="space-y-2.5">
      <input ref={ref} type="file" accept={allowed.map((x) => `.${x}`).join(',')} className="hidden" onChange={pick} />
      <button type="button" disabled={isUploading} onClick={() => ref.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
        onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files?.[0]; if (f) void handle(f); }}
        className={cn('flex w-full flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center transition-colors',
          drag ? 'border-primary bg-primary/5' : required && !files.length ? 'border-amber-300 bg-amber-50/50 hover:border-primary/50 dark:bg-amber-950/20' : 'border-border hover:border-primary/40 hover:bg-muted/40')}>
        <span className="flex h-11 w-11 items-center justify-center rounded-full bg-primary/10 text-primary">
          {isUploading ? <Loader2 className="h-5 w-5 animate-spin" /> : <UploadCloud className="h-5 w-5" />}
        </span>
        <span className="text-sm font-semibold">{isUploading ? 'در حال بارگذاری…' : 'فایل را اینجا رها کنید یا برای انتخاب کلیک کنید'}</span>
        <span className="text-xs text-muted-foreground">{docsOnly ? 'PDF یا Word' : 'PDF، Word یا تصویر'} · حداکثر {MAX_MB} مگابایت{required ? ' · الزامی' : ''}</span>
      </button>
      {files.map((f, i) => (
        <div key={f.url} className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 px-3 py-2 text-sm dark:border-emerald-900 dark:bg-emerald-950/30">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
          <a href={f.url} target="_blank" rel="noreferrer" className="min-w-0 flex-1 truncate font-medium hover:underline">{f.filename}</a>
          <Button type="button" variant="ghost" size="icon" className="h-7 w-7" aria-label="حذف فایل" onClick={() => onChange(files.filter((_, j) => j !== i))}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      ))}
    </div>
  );
}
