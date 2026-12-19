import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { FileDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { formTemplates, type FormTemplatesOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Badge } from '@project/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@project/components/ui/card';
import { Skeleton } from '@project/components/ui/skeleton';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@project/components/ui/alert-dialog';
import PageHeader from '../components/PageHeader';
import { FileLinks } from '../components/CaseFile';
import ProposalExportButtons from '../components/ProposalExportButtons';
import FormTemplateDialog, { STAGE_LABELS, AUD_LABELS } from '../components/FormTemplateDialog';
import { useSession } from '../lib/session';
import { errMsg } from '../lib/format';

export type Tpl = FormTemplatesOutputType['items'][number];

/** Sample forms grouped by workflow stage; graduate office/admin manage them here. */
export default function FormsPage() {
  const { token } = useSession();
  const [d, setD] = useState<FormTemplatesOutputType | null>(null);
  const [edit, setEdit] = useState<Tpl | 'new' | null>(null);
  const [del, setDel] = useState<Tpl | null>(null);
  const load = useCallback((input: Partial<Parameters<typeof formTemplates>[0]> = {}) =>
    formTemplates({ token, ...input }).then(setD), [token]);
  useEffect(() => { load().catch((e) => toast.error(errMsg(e))); }, [load]);
  const remove = async () => {
    if (!del) return;
    try { await load({ deleteId: del.id }); toast.success('فرم حذف شد.'); } catch (e) { toast.error(errMsg(e)); } finally { setDel(null); }
  };
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <PageHeader icon={FileDown} title="فرم‌های نمونه" subtitle="فرم‌ها و قالب‌های رسمی هر مرحله؛ پایان‌نامه، پروپوزال و مستندات را مطابق این نمونه‌ها تنظیم کنید." />
      <Card className="border-r-4 border-r-primary">
        <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div className="min-w-0"><div className="font-bold">قالب استاندارد پروپوزال</div><p className="text-sm text-muted-foreground">همان بخش‌های فرم پروپوزال سامانه؛ پس از تکمیل فرم، خروجی تکمیل‌شده را از صفحهٔ پرونده بگیرید.</p></div>
          <ProposalExportButtons />
        </CardContent>
      </Card>
      {d?.canManage && <div className="flex justify-end"><Button onClick={() => setEdit('new')}><Plus className="ml-1 h-4 w-4" />افزودن فرم نمونه</Button></div>}
      {!d && <Skeleton className="h-48" />}
      {d && !d.items.length && <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">هنوز فرم نمونه‌ای ثبت نشده است.</p>}
      {d && Object.entries(STAGE_LABELS).map(([stage, label]) => {
        const items = d.items.filter((x) => x.stage === stage);
        if (!items.length) return null;
        return (
          <Card key={stage}>
            <CardHeader className="border-b py-3"><CardTitle className="text-base">{label}</CardTitle></CardHeader>
            <CardContent className="divide-y p-0">
              {items.map((x) => (
                <div key={x.id} className="flex flex-wrap items-start gap-3 p-4">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 font-semibold">{x.title}
                      {x.audience !== 'all' && <Badge variant="secondary">{AUD_LABELS[x.audience]}</Badge>}
                      {!x.isActive && <Badge variant="outline">غیرفعال</Badge>}</div>
                    {x.description && <p className="text-sm leading-6 text-muted-foreground">{x.description}</p>}
                    <FileLinks files={x.files.map((f) => ({ url: f.url, name: f.filename }))} />
                  </div>
                  {d.canManage && <div className="flex gap-1">
                    <Button size="icon" variant="ghost" aria-label="ویرایش" onClick={() => setEdit(x)}><Pencil className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" aria-label="حذف" onClick={() => setDel(x)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
                  </div>}
                </div>
              ))}
            </CardContent>
          </Card>
        );
      })}
      {edit && <FormTemplateDialog item={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSave={async (save) => { await load({ save }); setEdit(null); }} />}
      <AlertDialog open={!!del} onOpenChange={(o) => !o && setDel(null)}>
        <AlertDialogContent>
          <AlertDialogHeader><AlertDialogTitle>حذف فرم نمونه</AlertDialogTitle><AlertDialogDescription>«{del?.title}» حذف شود؟</AlertDialogDescription></AlertDialogHeader>
          <AlertDialogFooter><AlertDialogCancel>انصراف</AlertDialogCancel><AlertDialogAction onClick={remove}>حذف</AlertDialogAction></AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
