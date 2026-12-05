import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { FileSpreadsheet, Upload } from 'lucide-react';
import { adminImportUsers, type AdminImportUsersInputType, type AdminImportUsersOutputType } from 'zitejs/api';
import { Button } from '@project/components/ui/button';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@project/components/ui/dialog';
import { Checkbox } from '@project/components/ui/checkbox';
import { useSession } from '../../lib/session';
import { errMsg, fa } from '../../lib/format';
import { readXlsxSheets } from '../../lib/xlsx';
import { bestSheet, parseSheet } from '../../lib/importRows';
import { Input } from '@project/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@project/components/ui/select';

type Kind = AdminImportUsersInputType['kind'];
type Sheets = { name: string; rows: string[][] }[];

export default function ImportUsersDialog({ onClose, onDone }: { onClose: () => void; onDone: () => void }) {
  const { token } = useSession();
  const [file, setFile] = useState<{ name: string; sheets: Sheets } | null>(null);
  const [sheet, setSheet] = useState(0);
  const [defaultCap, setDefaultCap] = useState(5);
  const [includeInactive, setIncludeInactive] = useState(false);
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [result, setResult] = useState<AdminImportUsersOutputType | null>(null);

  const pick = async (f?: File) => {
    if (!f) return;
    try {
      const sheets = await readXlsxSheets(f);
      setSheet(bestSheet(sheets)); setFile({ name: f.name, sheets }); setResult(null);
    } catch (e) { toast.error(errMsg(e)); }
  };
  const info = useMemo(() => {
    if (!file) return null;
    try { return parseSheet(file.sheets[sheet].rows, { defaultCapacity: defaultCap }); } catch (e) { return errMsg(e); }
  }, [file, sheet, defaultCap]);
  const parsed = info && typeof info !== 'string'
    ? { kind: info.kind as Kind, rows: info.rows.filter((r) => includeInactive || r.active) } : null;
  const run = async () => {
    if (!parsed) return;
    setBusy(true);
    try {
      // Send in small batches: password hashing is deliberately slow, so one huge request could time out.
      const total: AdminImportUsersOutputType = { created: 0, updated: 0, skipped: 0, departmentsCreated: [], programsCreated: [], errors: [] };
      for (let i = 0; i < parsed.rows.length; i += 15) {
        setProgress(Math.round((i / parsed.rows.length) * 100));
        const part = await adminImportUsers({ token, kind: parsed.kind, resetPasswords: reset, rows: parsed.rows.slice(i, i + 15).map(({ username, fullName, department, studentNumber, nationalCode, programName, degree, eligible, academicRank, capacity, phone, active, hasCapacity }) => ({ username, fullName, department, studentNumber, nationalCode, programName, degree, eligible, academicRank, capacity, phone, active, hasCapacity })) });
        total.created += part.created; total.updated += part.updated; total.skipped += part.skipped;
        total.departmentsCreated.push(...part.departmentsCreated); total.programsCreated.push(...part.programsCreated);
        total.errors.push(...part.errors.map((e) => ({ ...e, row: e.row + i })));
      }
      const r = total;
      setResult(r);
      toast.success(`${fa(r.created)} کاربر جدید و ${fa(r.updated)} به‌روزرسانی`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); onDone(); }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent dir="rtl" className="max-h-[90vh] w-[calc(100vw-1.5rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>ورود گروهی از اکسل</DialogTitle></DialogHeader>
        <div className="space-y-4 text-sm">
          <p className="text-muted-foreground">خروجی اکسل گلستان (دانشجویان یا استادان) را انتخاب کنید. نوع فایل و مناسب‌ترین برگه خودکار تشخیص داده می‌شود؛ تلفن همراه برای ارسال پیامک ذخیره می‌شود و گروه‌ها و رشته‌های جدید خودکار ساخته می‌شوند.</p>
          <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border-2 border-dashed p-6 text-center hover:bg-muted/50">
            <FileSpreadsheet className="h-8 w-8 text-primary" />
            <span>{file ? file.name : 'انتخاب فایل اکسل'}</span>
            <input type="file" accept=".xlsx" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          </label>
          {file && file.sheets.length > 1 && (
            <div className="space-y-1">
              <div className="text-xs text-muted-foreground">برگهٔ اکسل</div>
              <Select value={String(sheet)} onValueChange={(v) => setSheet(Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{file.sheets.map((s, i) => <SelectItem key={i} value={String(i)}>{s.name} ({fa(Math.max(0, s.rows.length - 1))} ردیف)</SelectItem>)}</SelectContent>
              </Select>
            </div>
          )}
          {typeof info === 'string' && <div className="rounded-lg border border-destructive/40 p-3 text-xs">{info}</div>}
          {info && typeof info !== 'string' && parsed && (
            <div className="space-y-2 rounded-lg bg-muted p-3">
              <div>نوع: <b>{parsed.kind === 'student' ? 'دانشجویان' : 'استادان'}</b> · قابل ورود: <b>{fa(parsed.rows.length)}</b>
                {info.hasPhone && <> · با موبایل: <b>{fa(parsed.rows.filter((r) => r.phone).length)}</b></>}</div>
              {info.inactive > 0 && (
                <label className="flex items-start gap-2 text-xs"><Checkbox checked={includeInactive} onCheckedChange={(c) => setIncludeInactive(!!c)} className="mt-0.5" />
                  {fa(info.inactive)} نفر {parsed.kind === 'student' ? 'تحصیلشان پایان یافته' : '«پایان کار» هستند'}؛ آن‌ها هم وارد شوند (غیرفعال).</label>
              )}
              {parsed.kind === 'professor' && !info.hasCapacity && (
                <label className="flex items-center gap-2 text-xs">ظرفیت راهنمایی پیش‌فرض استادان جدید:
                  <Input type="number" min={0} max={50} value={defaultCap} onChange={(e) => setDefaultCap(Math.max(0, Math.min(50, Number(e.target.value) || 0)))} className="h-8 w-20" /></label>
              )}
              <ul className="space-y-1 text-xs text-muted-foreground">
                {parsed.rows.slice(0, 3).map((r, i) => <li key={i} className="truncate">{r.username} — {r.fullName} — {r.department || 'بدون گروه'}</li>)}
              </ul>
            </div>
          )}
          <div className="rounded-lg border p-3 text-xs leading-6">
            <b>رمز اولیه:</b> دانشجویان ← کد ملی · استادان ← همان نام کاربری. همه در نخستین ورود ملزم به تغییر رمز هستند.
          </div>
          <label className="flex items-start gap-2 text-xs"><Checkbox checked={reset} onCheckedChange={(c) => setReset(!!c)} className="mt-0.5" />رمز کاربرانی که از قبل در سامانه هستند هم به رمز اولیه بازنشانی شود (پیش‌فرض: رمز فعلی‌شان حفظ می‌شود).</label>
          {result && (
            <div className="space-y-1 rounded-lg bg-muted p-3 text-xs">
              <div>جدید: <b>{fa(result.created)}</b> · به‌روزرسانی: <b>{fa(result.updated)}</b> · تکراری در فایل: <b>{fa(result.skipped)}</b> · خطا: <b>{fa(result.errors.length)}</b></div>
              {result.departmentsCreated.length > 0 && <div>گروه‌های ساخته‌شده: {result.departmentsCreated.join('، ')}</div>}
              {result.programsCreated.length > 0 && <div>رشته‌های ساخته‌شده: {result.programsCreated.join('، ')}</div>}
            </div>
          )}
          {result && result.errors.length > 0 && (
            <div className="max-h-48 space-y-1 overflow-y-auto rounded-lg border border-destructive/40 p-3 text-xs">
              {result.errors.map((e, i) => <div key={i}>ردیف {fa(e.row)} ({e.username}): {e.message}</div>)}
            </div>
          )}
        </div>
        <DialogFooter className="flex-col-reverse gap-2 sm:flex-row">
          <Button variant="outline" onClick={onClose}>بستن</Button>
          <Button onClick={run} disabled={!parsed || busy}><Upload className="ml-1 h-4 w-4" />{busy ? `در حال ورود… ${fa(progress)}٪` : 'شروع ورود'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
