import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite, type ZiteAttachment } from 'zitejs/db';
import { STATUS_ORDER, activeCommittee, audit, bad, canView, forbidden, has, isSupervisorOf, notifyT, profileNames, requireAuth, roleHolders } from '../lib/server';
import { activeStep, IRANDOC_STAGES, reviewStep, STAGE_CONFIG, type IranDocStage } from '../lib/irandocSteps';

const files = (a?: ZiteAttachment[]) => (a ?? []).map((f) => ({ url: f.url, name: f.originalName || f.filename }));
const stageEnum = z.enum(['literature', 'similarity', 'registration']);

export default createEndpoint({
  description: 'IranDoc steps of a thesis (research background, TIK plagiarism check, final registration): list, student submits, reviewer approves or rejects',
  inputSchema: z.object({
    token: z.string(),
    thesisId: z.string(),
    op: z.enum(['list', 'submit', 'approve', 'reject']).default('list'),
    stage: stageEnum.optional(),
    trackingCode: z.string().optional(),
    doneOn: z.string().optional(),
    similarityPercent: z.number().min(0).max(100).optional(),
    files: z.array(z.object({ url: z.string(), filename: z.string() })).optional(),
    comment: z.string().optional(),
  }),
  outputSchema: z.object({
    steps: z.array(z.object({
      stage: stageEnum, label: z.string(), fileLabel: z.string(), needsPercent: z.boolean(), reviewerLabel: z.string(),
      status: z.string(), trackingCode: z.string(), doneOn: z.string(), similarityPercent: z.number().nullable(),
      files: z.array(z.object({ url: z.string(), name: z.string() })), reviewComment: z.string(), reviewedBy: z.string(), reviewedAt: z.string(),
      attempts: z.number(), canSubmit: z.boolean(), canReview: z.boolean(), officeEntry: z.boolean(),
    })),
  }),
  execute: async ({ input }) => {
    const p = await requireAuth(input.token);
    const t = await zite.theses.findOne({ id: input.thesisId });
    if (!t) bad('پرونده یافت نشد.');
    if (!(await canView(p, t))) forbidden('دسترسی به این پرونده مجاز نیست.');
    const isOwner = t.studentId === p.id;
    const isGO = has(p, 'graduate_office') || has(p, 'admin');
    const isSup = await isSupervisorOf(p, t);
    // Graduate office may record a step on the student's behalf (e.g. cases that passed the stage before steps existed); it is approved at once.
    const passed = (s: IranDocStage) => { const i = STATUS_ORDER.indexOf(t.status ?? ''); return i >= 0 && i >= STATUS_ORDER.indexOf(STAGE_CONFIG[s].submitStatuses[0]); };
    const canSubmit = (s: IranDocStage) => !t.isLocked && ((isOwner && STAGE_CONFIG[s].submitStatuses.includes(t.status ?? '')) || (isGO && (STAGE_CONFIG[s].submitStatuses.includes(t.status ?? '') || passed(s))));
    // Who may review depends on where the step is: two-level steps go supervisor → graduate office.
    const canReviewAs = (s: IranDocStage, status: string) => {
      if (t.isLocked) return false;
      const cfg = STAGE_CONFIG[s];
      if (cfg.twoLevel) return (status === 'submitted' && (isSup || has(p, 'admin'))) || (status === 'supervisor_approved' && isGO);
      return status === 'submitted' && (isGO || (cfg.reviewer === 'supervisor' && isSup));
    };
    const vars = { code: t.thesisCode ?? '', title: t.titleFa ?? '' };

    if (input.op !== 'list') {
      const stage = input.stage;
      if (!stage) bad('مرحله مشخص نشده است.');
      const cfg = STAGE_CONFIG[stage];
      if (input.op === 'submit') {
        if (!canSubmit(stage)) forbidden('ثبت این مرحله در وضعیت فعلی پرونده مجاز نیست.');
        const byOfficeEarly = !isOwner && isGO;
        const code = (input.trackingCode ?? '').trim();
        if (!/^[A-Za-z0-9\-/]{3,40}$/.test(code)) bad('کد رهگیری/شناسهٔ ایرانداک نامعتبر است (حروف لاتین و عدد، ۳ تا ۴۰ نویسه).');
        const d = new Date(input.doneOn ?? '');
        if (isNaN(d.getTime()) || d > new Date()) bad('تاریخ انجام نامعتبر است.');
        if (cfg.needsPercent && input.similarityPercent == null) bad('درصد همانندی گزارش تیک را وارد کنید.');
        if (!input.files?.length && !byOfficeEarly) bad(`بارگذاری «${cfg.fileLabel}» الزامی است.`);
        const byOffice = !isOwner && isGO;
        const prev = await activeStep(t.id, stage);
        if (prev?.stepStatus === 'approved') bad('این مرحله قبلاً تأیید شده است.');
        if (prev?.stepStatus === 'supervisor_approved') bad('این مرحله توسط استاد راهنما تأیید شده و در انتظار تأیید تحصیلات تکمیلی است.');
        const { records: old } = await zite.iranDocSteps.findAll({ filters: { thesisId: t.id, stage, isActive: true }, limit: 20 });
        for (const r of old) await zite.iranDocSteps.update({ id: r.id, record: { isActive: false } });
        await zite.iranDocSteps.create({
          record: {
            label: `${t.thesisCode ?? ''} — ${cfg.label}`, thesisId: t.id, stage, trackingCode: code, doneOn: (input.doneOn ?? '').slice(0, 10),
            similarityPercent: cfg.needsPercent ? input.similarityPercent ?? null : null, files: input.files ?? [], stepStatus: byOffice ? 'approved' : 'submitted',
            reviewComment: byOffice ? 'ثبت مستقیم توسط تحصیلات تکمیلی' : null, submittedById: p.id, reviewedById: byOffice ? p.id : null, reviewedAt: byOffice ? new Date().toISOString() : null, isActive: true,
          },
        });
        await audit({ action: byOffice ? `ثبت و تأیید ${cfg.label} توسط تحصیلات تکمیلی` : `ثبت ${cfg.label}`, actor: p.id, role: byOffice ? 'graduate_office' : 'student', thesisId: t.id, comment: cfg.needsPercent ? `${code} — ${input.similarityPercent}٪` : code });
        const to = byOffice ? [t.studentId ?? ''] : cfg.reviewer === 'supervisor' ? (await activeCommittee(t)).supervisors : (await roleHolders('graduate_office')).map((x) => x.id);
        await notifyT(to.filter(Boolean), 'generic', { subject: `${cfg.label} — پرونده ${vars.code}`, body: `دانشجو اطلاعات مرحلهٔ «${cfg.label}» را برای پرونده «${vars.title}» ثبت کرد و منتظر بررسی است.` }, t.id);
      } else {
        const cur = await activeStep(t.id, stage);
        if (!cur || !['submitted', 'supervisor_approved'].includes(cur.stepStatus ?? '')) bad('موردی برای بررسی در این مرحله وجود ندارد.');
        if (!canReviewAs(stage, cur.stepStatus ?? '')) forbidden(cur.stepStatus === 'submitted' && cfg.twoLevel ? 'این مرحله ابتدا باید توسط استاد راهنما بررسی شود.' : 'بررسی این مرحله برای شما مجاز نیست.');
        const ok = input.op === 'approve';
        if (!ok && (input.comment?.trim().length ?? 0) < 3) bad('علت رد را بنویسید.');
        const firstLevel = ok && !!cfg.twoLevel && cur.stepStatus === 'submitted';
        await reviewStep(cur.id, ok, p.id, input.comment, firstLevel ? 'supervisor_approved' : undefined);
        const role = firstLevel ? 'supervisor' : has(p, 'graduate_office') ? 'graduate_office' : has(p, 'admin') ? 'admin' : 'supervisor';
        await audit({ action: `${ok ? (firstLevel ? 'تأیید استاد راهنما —' : 'تأیید') : 'رد'} ${cfg.label}`, actor: p.id, role, thesisId: t.id, comment: input.comment });
        if (firstLevel) await notifyT((await roleHolders('graduate_office')).map((x) => x.id), 'generic', { subject: `${cfg.label} — پرونده ${vars.code} منتظر تأیید تحصیلات تکمیلی`, body: `استاد راهنما مرحلهٔ «${cfg.label}» پرونده «${vars.title}» را تأیید کرد؛ تأیید نهایی با تحصیلات تکمیلی است.` }, t.id);
        await notifyT([t.studentId ?? ''], 'generic', {
          subject: `${cfg.label} — ${ok ? (firstLevel ? 'تأیید استاد راهنما' : 'تأیید شد') : 'نیاز به اصلاح'}`,
          body: firstLevel ? `مرحلهٔ «${cfg.label}» توسط استاد راهنما تأیید شد و در انتظار تأیید نهایی تحصیلات تکمیلی است.` : ok ? `مرحلهٔ «${cfg.label}» پرونده «${vars.title}» تأیید شد.` : `مرحلهٔ «${cfg.label}» رد شد: ${input.comment}. لطفاً اطلاعات اصلاح‌شده را دوباره ثبت کنید.`,
        }, t.id);
      }
    }

    const { records } = await zite.iranDocSteps.findAll({ filters: { thesisId: t.id }, limit: 100 });
    const names = await profileNames(records.map((r) => r.reviewedById ?? '').filter(Boolean));
    return {
      steps: IRANDOC_STAGES.map((stage) => {
        const cfg = STAGE_CONFIG[stage];
        const all = records.filter((r) => r.stage === stage);
        const cur = all.filter((r) => r.isActive).sort((a, b) => (b.created ?? '').localeCompare(a.created ?? ''))[0];
        const status = cur?.stepStatus ?? 'pending';
        return {
          stage, label: cfg.label, fileLabel: cfg.fileLabel, needsPercent: cfg.needsPercent,
          reviewerLabel: cfg.twoLevel ? 'استاد راهنما، سپس تحصیلات تکمیلی' : cfg.reviewer === 'supervisor' ? 'استاد راهنما' : 'تحصیلات تکمیلی',
          status, trackingCode: cur?.trackingCode ?? '', doneOn: cur?.doneOn ?? '', similarityPercent: cur?.similarityPercent ?? null,
          files: files(cur?.files), reviewComment: cur?.reviewComment ?? '', reviewedBy: names[cur?.reviewedById ?? ''] ?? '', reviewedAt: cur?.reviewedAt ?? '',
          attempts: all.length, canSubmit: canSubmit(stage) && !['approved', 'supervisor_approved'].includes(status), canReview: canReviewAs(stage, status), officeEntry: !isOwner && isGO,
        };
      }),
    };
  },
});
