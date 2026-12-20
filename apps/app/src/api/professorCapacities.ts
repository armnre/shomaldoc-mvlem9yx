import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { audit, bad, capacityFor, capacityOf, first, remainingOf, requireAuth } from '../lib/server';

/** Graduate office / admin: lists every professor with role-specific capacity and usage, and saves capacities manually. */
export default createEndpoint({
  description: 'Graduate office: lists professors with supervisor/advisor capacity and usage, and sets each capacity manually',
  inputSchema: z.object({
    token: z.string(),
    save: z.object({
      profileId: z.string(),
      facultyType: z.enum(['هیئت علمی', 'مدعو']),
      baseCapacity: z.number().int().min(0).max(50),
      advisorCapacity: z.number().int().min(0).max(50),
    }).optional(),
  }),
  outputSchema: z.object({
    professors: z.array(z.object({
      id: z.string(), name: z.string(), rank: z.string(), facultyType: z.string(), departmentId: z.string(), disabled: z.boolean(),
      capacity: z.number(), used: z.number(), pending: z.number(), remaining: z.number(),
      advisorCapacity: z.number(), advisorUsed: z.number(), advisorRemaining: z.number(),
    })),
  }),
  execute: async ({ input }) => {
    const me = await requireAuth(input.token, ['graduate_office', 'admin']);
    if (input.save) {
      const s = input.save;
      const target = await zite.profiles.findOne({ id: s.profileId });
      if (!target || !target.roles?.includes('professor')) bad('استاد یافت نشد.');
      await zite.profiles.update({ id: target.id, record: { facultyType: s.facultyType, baseCapacity: s.baseCapacity, advisorCapacity: s.advisorCapacity } });
      await audit({
        action: 'تعیین ظرفیت استاد', actor: me.id, role: me.roles?.includes('graduate_office') ? 'graduate_office' : 'admin',
        from: `${target.facultyType ?? '—'} / راهنما ${target.baseCapacity ?? 0} / مشاور ${target.advisorCapacity ?? 0}`,
        to: `${s.facultyType} / راهنما ${s.baseCapacity} / مشاور ${s.advisorCapacity}`, comment: target.fullName ?? '',
      });
    }
    const { records: all } = await zite.profiles.findAll({ limit: 2000 });
    const profs = all.filter((r) => r.roles?.includes('professor') && r.fullName);
    const cap = await capacityFor(profs.map((r) => r.id));
    return {
      professors: profs
        .map((r) => {
          const c = cap[r.id];
          return {
            id: r.id, name: r.fullName ?? '', rank: r.academicRank ?? '', facultyType: r.facultyType ?? '', departmentId: first(r.department) ?? '', disabled: !!r.disabled,
            capacity: r.baseCapacity ?? 0, used: c.used, pending: c.pending, remaining: remainingOf(r, c, 'supervisor'),
            advisorCapacity: capacityOf(r, 'advisor'), advisorUsed: c.advisorUsed, advisorRemaining: remainingOf(r, c, 'advisor'),
          };
        })
        .sort((a, b) => a.name.localeCompare(b.name, 'fa')),
    };
  },
});
