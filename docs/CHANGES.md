# دور جدید: سه مرحلهٔ ایرانداک در فرآیند پایان‌نامه

| مرحله | زمان ثبت توسط دانشجو | بررسی‌کننده | شرط ادامهٔ گردش‌کار |
|---|---|---|---|
| ۱. گواهی پیشینهٔ پژوهش | نگارش/اصلاح پیشینه (و تا زمان بررسی راهنما) | استاد راهنما | ارسال پیشینه بدون آن ممکن نیست؛ تأیید پیشینه توسط راهنما این مرحله را هم تأیید می‌کند |
| ۲. همانندجویی سامانهٔ تیک | بررسی/اصلاح نسخهٔ نهایی و مرحلهٔ همانندجویی | تحصیلات تکمیلی | `plagiarism_pass/fail` بدون آن ممکن نیست؛ درصد و گزارش ثبت‌شده پیش‌فرض تصمیم است |
| ۳. ثبت پایان‌نامه در ایرانداک | پس از دفاع (`DEFENDED`, `THESIS_COMPLETED`) | تحصیلات تکمیلی | `start_graduation` فقط پس از تأیید این مرحله |

- ثبت پروپوزال در ایرانداک (`IRANDOC_PENDING`) مثل قبل باقی است.
- هر مرحله: کد رهگیری، تاریخ، فایل (و درصد همانندی برای تیک)، وضعیت (در انتظار/تأیید/رد با علت)، تاریخچهٔ تلاش‌ها، اعلان به بررسی‌کننده و دانشجو، ثبت در AuditLog.
- API جدید: `iranDocSteps({token, thesisId, op: list|submit|approve|reject, stage, ...})`.
- UI: کارت «مراحل ایرانداک» در جزئیات پرونده، کارتابل دانشجو و پروندهٔ دانشجو.
- پرونده‌های در جریان: دانشجو در همان وضعیت فعلی می‌تواند مرحلهٔ مربوط را ثبت کند و قفلی ایجاد نمی‌شود.

## Migration
جدول جدید `IranDocSteps` (افزایشی، `npm run migrate`). چیزی حذف یا تغییر نوع نمی‌دهد.

---
# دور جدید: ظرفیت تفکیکی استادان به تفکیک نقش (راهنما / مشاور) و نوع همکاری

بر اساس صورتجلسهٔ تحصیلات تکمیلی: ظرفیت هر استاد در نقش راهنما و نقش مشاور جداگانه است و اساتید مدعو ظرفیت خاص خود را دارند. مقدار ظرفیت هر استاد برای هر نقش **به‌صورت دستی توسط تحصیلات تکمیلی** ثبت می‌شود.

## داده (افزایشی)
- `Profiles.advisorCapacity` — ظرفیت مشاوره. `Profiles.baseCapacity` همان ظرفیت راهنمایی باقی می‌ماند.
- `Profiles.facultyType` — «هیئت علمی» یا «مدعو».

## کنترل ظرفیت (سمت سرور)
- `capacityFor` مصرف را به تفکیک نقش می‌شمارد: راهنمایی = راهنمای اول + جایگاه‌های راهنمای دوم فعال + درخواست‌های در انتظار؛ مشاوره = جایگاه‌های مشاور فعال (و `advisorId` پرونده‌های قدیمی). پرونده‌های ردشده/لغوشده ظرفیت مصرف نمی‌کنند.
- `remainingCapacity(p, role)` — پیش‌فرض `supervisor` (رفتار قبلی درخواست/تخصیص راهنما بدون تغییر).
- `validateCommittee`: هنگام افزودن راهنمای دوم یا مشاور (توسط دانشجو در پروپوزال یا مدیر گروه)، ظرفیت همان نقش بررسی می‌شود. اعضای فعلی دوباره شمرده نمی‌شوند.

## API
- جدید: `professorCapacities({token, save?})` — فقط `graduate_office` و `admin`؛ فهرست همهٔ استادان با ظرفیت/مصرف هر نقش و ذخیرهٔ دستی. هر تغییر در AuditLog («تعیین ظرفیت استاد») با مقدار قبلی ثبت می‌شود.
- `listProfessors`: فیلدهای `facultyType, advisorCapacity, advisorUsed, advisorRemaining`.
- `adminListUsers` / `adminUpdateUser`: `advisorCapacity`, `facultyType` (اختیاری در ورودی، سازگار با کلاینت قدیمی).

## UI
- صفحهٔ جدید «ظرفیت استادان» (`/capacities`) در منوی تحصیلات تکمیلی و مدیر سیستم.
- انتخاب مشاور (مدیر گروه و فرم پروپوزال) ظرفیت مشاورهٔ باقی‌مانده را نشان می‌دهد و استاد با ظرفیت تکمیل غیرفعال است.
- فرم ویرایش کاربر: نوع همکاری، ظرفیت راهنمایی، ظرفیت مشاوره.

## Migration
```sql
ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "advisorCapacity" double precision;
ALTER TABLE "Profiles" ADD COLUMN IF NOT EXISTS "facultyType" text;
```
پس از Migration ظرفیت مشاورهٔ همه صفر است؛ تا تحصیلات تکمیلی مقدار را وارد نکند، انتخاب مشاور جدید ممکن نیست (مشاوران فعلی پرونده‌ها دست نمی‌خورند).

---
# تغییرات این branch

## API جدید
- `listMastersPrograms({token})` → دانشکده ← رشته ← گرایش؛ فقط `degree = کارشناسی ارشد` و `isActive != false`.
- `setThesisProgram({token, thesisId, faculty, major, programId})` — فقط دانشجوی صاحب پرونده، فقط در وضعیت‌های پیش از تصویب پروپوزال (`PROGRAM_EDITABLE`). اعتبارسنجی: وجود، فعال بودن، مقطع ارشد، تطابق دانشکده و رشته. ثبت در AuditLog.
- `setProposalApprovalDate({token, thesisId, approvalDate: 'YYYY-MM-DD', reason?})` — فقط `graduate_office` یا `admin`؛ فقط از IRANDOC_PENDING تا DEFENSE_SCHEDULING (قبل از زمان‌بندی دفاع). تاریخ معتبر تقویمی، نه در آینده، نه پیش از تأیید موضوع. اصلاح تاریخ ثبت‌شده علت اجباری دارد. ذخیره در `proposalApprovedAt` (نیمه‌شب تهران) — همان فیلدی که بررسی حداقل فاصلهٔ دفاع در `thesisAction` می‌خواند؛ زمان ثبت جداگانه در `approvalDateSetAt` و ثبت‌کننده در `approvalDateSetById`. AuditLog: «ثبت/اصلاح تاریخ تصویب پروپوزال» با مقدار قبلی.

## API تغییرکرده
- `saveThesisDraft`: فقط `titleFa` الزامی (۵ تا ۳۰۰ نویسه)؛ بقیه اختیاری (سازگار با کلاینت‌های قدیمی).
- `requestSupervisor`: فقط موضوع الزامی است.
- `thesisDetail`: فیلدهای جدید `approvalDateSetAt, approvalDateSetBy, programId, programFaculty, programMajor, canSetApprovalDate, canSetProgram`.
- `adminSettings`, `submitDocument`: اصلاح `z.record` برای سازگاری با zod نصب‌شده (رفع خطای typecheck).

## UI
- `TopicForm`: فقط موضوع (و عنوان انگلیسی اختیاری) با توضیح مرحله.
- `ProgramPicker` (داشبورد دانشجو): انتخاب آبشاری؛ حالت «این رشته گرایش ندارد».
- `ApprovalDateCard` (جزئیات پرونده؛ و فقط‌خواندنی در داشبورد دانشجو): تاریخ رسمی، ثبت‌کننده، زمان ثبت؛ فرم با JalaliDatePicker برای نقش مجاز.

## Migration (افزایشی، در `server/db/schema.sql`، اجرا با `npm run migrate`)
```sql
ALTER TABLE "Theses"   ADD COLUMN IF NOT EXISTS "approvalDateSetById" text;
ALTER TABLE "Theses"   ADD COLUMN IF NOT EXISTS "approvalDateSetAt" timestamptz;
ALTER TABLE "Programs" ADD COLUMN IF NOT EXISTS "faculty" text;
```
هیچ ستونی حذف یا تغییر نوع نمی‌دهد. داده‌های موجود دست نمی‌خورند. `meta.json` و `.zite/db.ts` هم‌زمان به‌روز شدند (`python3 server/scripts/gen-schema.py`).

---
# دور دوم: گردش‌کار پیشینه، هیئت استادان، فرم مرحله‌ای

## گردش‌کار
- وضعیت جدید `LITERATURE_GROUP_REVIEW`. اقدام‌های جدید `literature_gm_approve` و `literature_gm_revision` (فقط مدیر گروهِ گروه پرونده). `literature_approve` (استاد راهنما) دیگر مرحله را نهایی نمی‌کند و نسخه را `supervisor_approved` می‌کند؛ مدیر گروه فقط روی نسخه‌ای با این وضعیت اقدام می‌کند.
- علت برگشت در هر دو مرحله اجباری است (`NEEDS_COMMENT`)، در `DocumentVersions.reviewComment` و AuditLog ذخیره و به دانشجو نمایش داده می‌شود.
- `submitDocument`: پیشینه فقط پس از `topicApprovedAt`. پروپوزال فقط وقتی نسخهٔ فعال پیشینه `approved` (تأیید مدیر گروه) باشد و رشته انتخاب شده باشد.
- قفل هم‌زمانی: `withThesisLock` (روی سرور: `pg_advisory_xact_lock`).
- `nextActor`: مسئول، افراد، اقدام مورد انتظار و محل انجام، از status + `proposalStep` + گروه پرونده.
- پرونده‌های قدیمی: پرونده‌ای که پیش از استقرار در `PROPOSAL_DRAFT` یا بعد از آن است دست نمی‌خورد. پرونده‌ای که در `LITERATURE_SUPERVISOR_REVIEW` است با تأیید استاد راهنما وارد مرحلهٔ مدیر گروه می‌شود.

## هیئت استادان و سقف تعداد
- تنظیمات جدید (`adminSettings`، فقط admin): `maxSupervisors` (۱ تا ۵، شامل راهنمای اول) و `maxAdvisors` (۰ تا ۵). پیش‌فرض ۱/۱ فقط بازتاب مدل موجود (یک `supervisorId` و یک `advisorId`) است و **قانون دانشگاه نیست**. مقدار مصوب را admin وارد می‌کند. هر تغییر در AuditLog ثبت می‌شود.
- جدول جدید `ThesisCommittee`: یک ردیف برای هر جایگاه (نقش، ترتیب، ثبت‌کننده و زمان، حذف‌کننده و زمان). ردیف‌ها حذف نمی‌شوند و فقط غیرفعال می‌شوند. راهنمای اول همان `Theses.supervisorId` است و `advisorId` برای سازگاری با گزارش‌ها و صورتجلسه همان مشاور اول باقی می‌ماند.
- اعتبارسنجی Backend: سقف تعداد، استاد فعال با نقش professor در همان گروه، بدون تکرار، دانشجو نمی‌تواند استاد خود باشد.
- رفتار هنگام تغییر سقف: سقف فقط هنگام **نوشتن** (ارسال یا ارسال مجدد پروپوزال، `set_advisor`، `group_approve_topic`) اعمال می‌شود. پرونده‌های تأییدشده و پرونده‌های در حال بررسی (`PROPOSAL_REVIEW`) دست نمی‌خورند. اگر پرونده‌ای برگشت بخورد و استادانش از سقف جدید بیشتر باشند، دانشجو باید پیش از ارسال مجدد تعداد را کم کند.

## API
- جدید `saveProposalDraft({token, draft})`: ذخیرهٔ پیش‌نویس فرم (پاسخ‌ها، استادان، فایل‌ها، مرحله) فقط در `PROPOSAL_DRAFT`/`PROPOSAL_REVISION`. چیزی ارسال نمی‌شود.
- `submitDocument`: ورودی‌های اختیاری `coSupervisorIds` و `advisorIds`.
- `thesisDetail`: `committee` (با سابقه)، `committeeLimits`، `proposalDraft` (فقط برای صاحب پرونده) و `nextActor`.
- `listTheses` و `runReminders`: صندوق و یادآور مدیر گروه شامل `LITERATURE_GROUP_REVIEW` شد.

## UI
- `ProposalWizard`: هشت مرحله (دانشجو، راهنمای اول، راهنماهای دیگر\*، مشاوران\*، پژوهش (فرم پویا)، دانشکده/رشته/گرایش، فایل، مرور و ارسال). \* فقط وقتی سقف اجازه دهد. اعتبارسنجی هر مرحله پیش از ادامه انجام می‌شود. ذخیره هم روی سرور است و هم در localStorage، و با رفت‌وبرگشت یا خطای شبکه از دست نمی‌رود. دکمهٔ ارسال در برابر کلیک تکراری قفل می‌شود.
- `ProfessorSlot`: مؤلفهٔ مشترک جایگاه استاد.
- `NextActorCard`: وضعیت، آخرین اقدام و علت، مسئول بعدی، اقدام مورد انتظار، محل انجام، و هیئت استادان با سابقه.
- تنظیم سقف استادان در «تنظیمات سامانه».

## Migration (افزایشی)
```sql
ALTER TABLE "Theses" ADD COLUMN IF NOT EXISTS "proposalDraft" text;
CREATE TABLE IF NOT EXISTS "ThesisCommittee" (id uuid PK, "thesisId" text, "professorId" text, "committeeRole" text,
  "position" double precision, "isActive" boolean, "assignedById" text, "assignedAt" timestamptz,
  "removedById" text, "removedAt" timestamptz, "note" text, "label" text, created, created_at, updated_at);
```
مقدار وضعیت جدید در ستون متنی `status` ذخیره می‌شود و تغییر ساختاری ندارد.

## دی ۱۴۰۵ — فرم‌های نمونه، فرمت استاندارد پروپوزال، پروفایل استاد، راهنماهای PDF
- **فرم‌های نمونه** (`/forms`، جدول `FormTemplates`): فرم‌ها و قالب‌های رسمی به تفکیک مرحله (موضوع، پروپوزال، ایرانداک، دفاع، فراغت، عمومی) و مخاطب؛ افزودن/ویرایش/حذف توسط تحصیلات تکمیلی و مدیر.
- **فرمت استاندارد پروپوزال**: اگر فرم سفارشی تعریف نشده باشد، فرم پروپوزال بخش‌های فرمت رسمی دانشگاه را دارد (`lib/proposalFormat.ts`) و مدیر می‌تواند آن را در «پیکربندی فرآیند» ویرایش کند.
- **خروجی Word و PDF پروپوزال** (`api/proposalExport.ts`): در مرور نهایی فرم، کارت فایل پروپوزال و قالب خام در صفحهٔ فرم‌های نمونه؛ مناسب بارگذاری در ایرانداک.
- **پروفایل علمی استاد** (`api/professorProfile.ts`، فیلدهای جدید Profiles): مرتبه، حوزهٔ تخصصی، علایق پژوهشی، سوابق تحصیلی، معرفی، تماس، ساعات حضور، وب‌سایت، Scholar، ORCID؛ حوزهٔ تخصصی هنگام انتخاب استاد نمایش داده می‌شود.
- **راهنماهای PDF**: `docs/guides/pdf/student-guide.pdf` و `professor-guide.pdf`؛ لینک در منوی کناری بر اساس نقش.
- مهاجرت افزایشی: `npm run migrate` (ستون‌های جدید Profiles و جدول FormTemplates).
- **تأیید دوسطحی گواهی پیشینهٔ پژوهش (ایرانداک مرحلهٔ ۱):** استاد راهنما (وضعیت «تأیید استاد راهنما — در انتظار تحصیلات تکمیلی») ← تحصیلات تکمیلی (تأیید نهایی). تأیید نهایی مدیر گروه برای پیشینه و باز شدن مرحلهٔ پروپوزال منوط به تأیید نهایی تحصیلات تکمیلی است. اعلان به تحصیلات تکمیلی و دانشجو در هر سطح.
