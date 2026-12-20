import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { capacityFor, capacityOf, first, remainingOf, requireAuth } from '../lib/server';

export default createEndpoint({
  description: 'Lists professors of a department with live, role-specific capacity (supervisor and advisor)',
  inputSchema: z.object({ token: z.string(), departmentId: z.string().optional() }),
  outputSchema: z.object({
    professors: z.array(z.object({
      id: z.string(), name: z.string(), rank: z.string(), facultyType: z.string(), specialization: z.string(),
      capacity: z.number(), used: z.number(), pending: z.number(), remaining: z.number(),
      advisorCapacity: z.number(), advisorUsed: z.number(), advisorRemaining: z.number(),
    })),
  }),
  execute: async ({ input }) => {
    const me = await requireAuth(input.token);
    const dep = input.departmentId ?? first(me.department);
    if (!dep) return { professors: [] };
    const { records: all } = await zite.profiles.findAll({ filters: { department: dep }, limit: 2000 });
    const records = all.filter((r) => r.roles?.includes('professor') && !r.disabled && r.fullName);
    const cap = await capacityFor(records.map((r) => r.id));
    return {
      professors: records.map((r) => {
        const c = cap[r.id];
        return {
          id: r.id, name: r.fullName ?? '', rank: r.academicRank ?? '', facultyType: r.facultyType ?? '', specialization: r.specialization ?? '',
          capacity: r.baseCapacity ?? 0, used: c.used, pending: c.pending, remaining: remainingOf(r, c, 'supervisor'),
          advisorCapacity: capacityOf(r, 'advisor'), advisorUsed: c.advisorUsed, advisorRemaining: remainingOf(r, c, 'advisor'),
        };
      }),
    };
  },
});
