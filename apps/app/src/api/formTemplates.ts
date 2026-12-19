import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { audit, bad, requireAuth } from '../lib/server';

const STAGES = ['topic', 'proposal', 'irandoc', 'defense', 'graduation', 'general'] as const;
const AUD = ['student', 'professor', 'all'] as const;
const item = z.object({
  id: z.string(), title: z.string(), stage: z.string(), audience: z.string(), description: z.string(),
  files: z.array(z.object({ url: z.string(), filename: z.string() })), sortOrder: z.number(), isActive: z.boolean(),
});

/** Sample forms (Word/PDF) per workflow stage. Everyone signed in downloads them; graduate office/admin manage them. */
export default createEndpoint({
  description: 'Lists the sample forms students and professors use at each stage; graduate office/admin add, edit and remove them',
  inputSchema: z.object({
    token: z.string(),
    save: z.object({
      id: z.string().optional(), title: z.string().trim().min(2).max(200), stage: z.enum(STAGES), audience: z.enum(AUD),
      description: z.string().trim().max(1000), files: z.array(z.object({ url: z.string(), filename: z.string() })).min(1).max(5),
      sortOrder: z.number().int().min(0).max(999), isActive: z.boolean(),
    }).optional(),
    deleteId: z.string().optional(),
  }),
  outputSchema: z.object({ canManage: z.boolean(), items: z.array(item) }),
  execute: async ({ input }) => {
    const me = await requireAuth(input.token);
    const canManage = !!me.roles?.some((r) => r === 'graduate_office' || r === 'admin');
    if ((input.save || input.deleteId) && !canManage) bad('مدیریت فرم‌های نمونه فقط برای تحصیلات تکمیلی و مدیر سامانه است.');
    const role = me.roles?.includes('graduate_office') ? 'graduate_office' : 'admin';
    if (input.save) {
      const s = input.save;
      if (s.files.some((f) => !f.url.startsWith('/api/_file/') && !/^https:\/\//.test(f.url))) bad('فایل نامعتبر است.');
      const record = { title: s.title, stage: s.stage, audience: s.audience, description: s.description || null, files: s.files, sortOrder: s.sortOrder, isActive: s.isActive };
      if (s.id) {
        if (!(await zite.formTemplates.findOne({ id: s.id }))) bad('فرم یافت نشد.');
        await zite.formTemplates.update({ id: s.id, record });
      } else await zite.formTemplates.create({ record: { ...record, createdById: me.id } });
      await audit({ action: s.id ? 'ویرایش فرم نمونه' : 'افزودن فرم نمونه', actor: me.id, role, comment: s.title });
    }
    if (input.deleteId) {
      const t = await zite.formTemplates.findOne({ id: input.deleteId });
      if (!t) bad('فرم یافت نشد.');
      await zite.formTemplates.delete({ id: t.id });
      await audit({ action: 'حذف فرم نمونه', actor: me.id, role, comment: t.title ?? '' });
    }
    const { records } = await zite.formTemplates.findAll({ limit: 500 });
    const isStudentOnly = !canManage && !me.roles?.some((r) => r !== 'student');
    const isProfOnly = !canManage && !me.roles?.includes('student');
    const items = records
      .filter((r) => canManage || (r.isActive !== false && !(isStudentOnly && r.audience === 'professor') && !(isProfOnly && r.audience === 'student')))
      .map((r) => ({
        id: r.id, title: r.title ?? '', stage: r.stage ?? 'general', audience: r.audience ?? 'all', description: r.description ?? '',
        files: (r.files ?? []).map((f) => ({ url: f.url, filename: f.originalName || f.filename })), sortOrder: r.sortOrder ?? 0, isActive: r.isActive !== false,
      }))
      .sort((a, b) => a.sortOrder - b.sortOrder || a.title.localeCompare(b.title, 'fa'));
    return { canManage, items };
  },
});
