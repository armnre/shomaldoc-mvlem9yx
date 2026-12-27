import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite } from 'zitejs/db';
import { requireAuth } from '../lib/server';
import { GRAD_QUEUE_KEYS, GRAD_QUEUES } from '../lib/gradQueues';

export default createEndpoint({
  description: 'Counts of cases waiting in each graduate-office work queue (IranDoc certificate, proposal, extension, plagiarism, defense, graduation)',
  inputSchema: z.object({ token: z.string() }),
  outputSchema: z.object({
    queues: z.array(z.object({ key: z.string(), label: z.string(), count: z.number() })),
    graduatedThisYear: z.number(),
    activeTotal: z.number(),
  }),
  execute: async ({ input }) => {
    await requireAuth(input.token, ['graduate_office']);
    const cols = GRAD_QUEUE_KEYS.map((k) => `COUNT(*) FILTER (WHERE ${GRAD_QUEUES[k].sql})::int AS "${k}"`).join(', ');
    const { rows } = await zite.sql({
      query: `SELECT ${cols},
        COUNT(*) FILTER (WHERE t."status" = 'GRADUATED' AND t.updated_at > now() - interval '365 days')::int AS grad,
        COUNT(*) FILTER (WHERE t."status" NOT IN ('GRADUATED','CANCELLED','REJECTED'))::int AS active
        FROM "Theses" t WHERE t."isLocked" IS NOT TRUE OR t."status" = 'GRADUATED'`,
    });
    const r = rows[0] ?? {};
    return {
      queues: GRAD_QUEUE_KEYS.map((k) => ({ key: k, label: GRAD_QUEUES[k].label, count: Number(r[k] ?? 0) })),
      graduatedThisYear: Number(r.grad ?? 0),
      activeTotal: Number(r.active ?? 0),
    };
  },
});
