import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite, type ZiteAttachment } from 'zitejs/db';
import { audit, bad, canView, forbidden, has, notifyT, profileNames, requireAuth, roleHolders } from '../lib/server';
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
      attempts: z.number(), canSubmit: z.boolean(), canReview: z.boolean(),
    })),
  }),
  execute: async ({ input }) => {
    const p = await requireAuth(input.token);
    const t = await zite.theses.findOne({ id: input.thesisId });
    if (!t) bad('پرونده یافت نشد.');
    if (!(await canView(p, t))) forbidden('دسترسی به این پرونده مجاز نیست.');
    const isOwner = t.studentId === p.id;
    const canSubmit = (s: IranDocStage) => isOwner && !t.isLocked && STAGE_CONFIG[s].submitStatuses.includes(t.status ?? '');
    const canReviewAs = (s: IranDocStage) =>
      !t.isLocked && (has(p, 'graduate_office') || has(p, 'admin') || (STAGE_CONFIG[s].reviewer === 'supervisor' && t.supervisorId === p.id));
    const vars = { code: t.thesisCode ?? '', title: t.titleFa ?? '' };

    if (input.op !== 'list') {
      const stage = input.stage;
      if (!stage) bad('مرحله مشخص نشده است.');
      const cfg = STAGE_CONFIG[stage];
      if (input.op === 'submit') {
        if (!canSubmit(stage)) forbidden('ثبت این مرحله در وضعیت فعلی پرونده مجاز نیست.');
        const code = (input.trackingCode ?? '').trim();
        if (!/^[A-Za-z0-9\-/]{3,40}$/.test(code)) bad('کد رهگیری/شناسهٔ ایرانداک نامعتبر است (حروف لاتین و عدد، ۳ تا ۴۰ نویسه).');
        const d = new Date(input.doneOn ?? '');
        if (isNaN(d.getTime()) || d > new Date()) bad('تاریخ انجام نامعتبر است.');
        if (cfg.needsPercent && input.similarityPercent == null) bad('درصد همانندی گزارش تیک را وارد کنید.');
        if (!input.files?.length) bad(`بارگذاری «${cfg.fileLabel}» الزامی است.`);
        const prev = await activeStep(t.id, stage);
        if (prev?.stepStatus === 'approved') bad('این مرحله قبلاً تأیید شده است.');
        const { records: old } = await zite.iranDocSteps.findAll({ filters: { thesisId: t.id, stage, isActive: true }, limit: 20 });
        for (const r of old) await zite.iranDocSteps.update({ id: r.id, record: { isActive: false } });
        await zite.iranDocSteps.create({
          record: {
            label: `${t.thesisCode ?? ''} — ${cfg.label}`, thesisId: t.id, stage, trackingCode: code, doneOn: (input.doneOn ?? '').slice(0, 10),
            similarityPercent: cfg.needsPercent ? input.similarityPercent ?? null : null, files: input.files, stepStatus: 'submitted',
            reviewComment: null, submittedById: p.id, reviewedById: null, reviewedAt: null, isActive: true,
          },
        });
        await audit({ action: `ثبت ${cfg.label}`, actor: p.id, role: 'student', thesisId: t.id, comment: cfg.needsPercent ? `${code} — ${input.similarityPercent}٪` : code });
        const to = cfg.reviewer === 'supervisor' ? [t.supervisorId ?? ''] : (await roleHolders('graduate_office')).map((x) => x.id);
        await notifyT(to.filter(Boolean), 'generic', { subject: `${cfg.label} — پرونده ${vars.code}`, body: `دانشجو اطلاعات مرحلهٔ «${cfg.label}» را برای پرونده «${vars.title}» ثبت کرد و منتظر بررسی است.` }, t.id);
      } else {
        if (!canReviewAs(stage)) forbidden('بررسی این مرحله برای شما مجاز نیست.');
        const cur = await activeStep(t.id, stage);
        if (!cur || cur.stepStatus !== 'submitted') bad('موردی برای بررسی در این مرحله وجود ندارد.');
        const ok = input.op === 'approve';
        if (!ok && (input.comment?.trim().length ?? 0) < 3) bad('علت رد را بنویسید.');
        await reviewStep(cur.id, ok, p.id, input.comment);
        const role = has(p, 'graduate_office') ? 'graduate_office' : has(p, 'admin') ? 'admin' : 'supervisor';
        await audit({ action: `${ok ? 'تأیید' : 'رد'} ${cfg.label}`, actor: p.id, role, thesisId: t.id, comment: input.comment });
        await notifyT([t.studentId ?? ''], 'generic', {
          subject: `${cfg.label} — ${ok ? 'تأیید شد' : 'نیاز به اصلاح'}`,
          body: ok ? `مرحلهٔ «${cfg.label}» پرونده «${vars.title}» تأیید شد.` : `مرحلهٔ «${cfg.label}» رد شد: ${input.comment}. لطفاً اطلاعات اصلاح‌شده را دوباره ثبت کنید.`,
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
          reviewerLabel: cfg.reviewer === 'supervisor' ? 'استاد راهنما' : 'تحصیلات تکمیلی',
          status, trackingCode: cur?.trackingCode ?? '', doneOn: cur?.doneOn ?? '', similarityPercent: cur?.similarityPercent ?? null,
          files: files(cur?.files), reviewComment: cur?.reviewComment ?? '', reviewedBy: names[cur?.reviewedById ?? ''] ?? '', reviewedAt: cur?.reviewedAt ?? '',
          attempts: all.length, canSubmit: canSubmit(stage) && status !== 'approved', canReview: canReviewAs(stage) && status === 'submitted',
        };
      }),
    };
  },
});
