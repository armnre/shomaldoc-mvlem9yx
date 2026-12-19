import { useState } from 'react';
import { toast } from 'sonner';
import type { FormTemplatesInputType, FormTemplatesOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Input } from '@project/components/ui/input';
import { Label } from '@project/components/ui/label';
import { Switch } from '@project/components/ui/switch';
import { Textarea } from '@project/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';
import FileUploader from './FileUploader';
import { errMsg } from '../lib/format';

type Save = NonNullable<FormTemplatesInputType['save']>;
export const STAGE_LABELS: Record<string, string> = {
  topic: 'مرحلهٔ موضوع و انتخاب استاد', proposal: 'مرحلهٔ پروپوزال', irandoc: 'مراحل ایرانداک', defense: 'مرحلهٔ دفاع', graduation: 'فراغت از تحصیل', general: 'عمومی',
};
export const AUD_LABELS: Record<string, string> = { all: 'همه', student: 'ویژهٔ دانشجو', professor: 'ویژهٔ استاد' };

export default function FormTemplateDialog({ item, onClose, onSave }: { item: FormTemplatesOutputType['items'][number] | null; onClose: () => void; onSave: (s: Save) => Promise<void> }) {
  const [v, setV] = useState<Save>(item ? { ...item, stage: item.stage as Save['stage'], audience: item.audience as Save['audience'] }
    : { title: '', stage: 'proposal', audience: 'all', description: '', files: [], sortOrder: 0, isActive: true });
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    if (v.title.trim().length < 2) return toast.error('عنوان فرم را وارد کنید.');
    if (!v.files.length) return toast.error('فایل فرم را بارگذاری کنید.');
    setBusy(true);
    try { await onSave(v); toast.success('فرم نمونه ذخیره شد.'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const sel = (label: string, value: string, map: Record<string, string>, on: (x: string) => void) => (
    <div className="space-y-1.5"><Label>{label}</Label>
      <Select value={value} onValueChange={on}><SelectTrigger><SelectValue /></SelectTrigger>
        <SelectContent>{Object.entries(map).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent></Select></div>
  );
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg" dir="rtl">
        <DialogHeader><DialogTitle>{item ? 'ویرایش فرم نمونه' : 'افزودن فرم نمونه'}</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5"><Label htmlFor="ft-title">عنوان</Label><Input id="ft-title" value={v.title} onChange={(e) => setV({ ...v, title: e.target.value })} /></div>
          <div className="grid gap-4 sm:grid-cols-2">
            {sel('مرحله', v.stage, STAGE_LABELS, (x) => setV({ ...v, stage: x as Save['stage'] }))}
            {sel('مخاطب', v.audience, AUD_LABELS, (x) => setV({ ...v, audience: x as Save['audience'] }))}
          </div>
          <div className="space-y-1.5"><Label htmlFor="ft-desc">توضیح</Label><Textarea id="ft-desc" rows={3} value={v.description} onChange={(e) => setV({ ...v, description: e.target.value })} /></div>
          <FileUploader docsOnly required files={v.files} onChange={(files) => setV({ ...v, files })} />
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2"><Label htmlFor="ft-order">ترتیب</Label><Input id="ft-order" type="number" className="w-20" value={v.sortOrder} onChange={(e) => setV({ ...v, sortOrder: Math.max(0, Number(e.target.value) || 0) })} /></div>
            <label className="flex items-center gap-2 text-sm"><Switch checked={v.isActive} onCheckedChange={(c) => setV({ ...v, isActive: c })} />فعال</label>
          </div>
        </div>
        <DialogFooter><Button variant="outline" onClick={onClose}>انصراف</Button><Button onClick={submit} disabled={busy}>{busy ? 'در حال ذخیره…' : 'ذخیره'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
