import { z } from 'zod';
import { createEndpoint } from 'zitejs/backend';
import { zite, type ProfilesRecordType } from 'zitejs/db';
import { audit, bad, first, forbidden, requireAuth } from '../lib/server';

const s = (v?: string | null) => v ?? '';
const view = async (p: ProfilesRecordType) => {
  const depId = first(p.department);
  const dep = depId ? await zite.departments.findOne({ id: depId }) : undefined;
  return {
    id: p.id, fullName: s(p.fullName), academicRank: s(p.academicRank), facultyType: s(p.facultyType), departmentName: s(dep?.name),
    email: s(p.email), phone: s(p.phone), specialization: s(p.specialization), researchInterests: s(p.researchInterests),
    education: s(p.education), bio: s(p.bio), officeHours: s(p.officeHours), website: s(p.website), scholarUrl: s(p.scholarUrl),
    orcid: s(p.orcid), profileUpdatedAt: s(p.profileUpdatedAt),
  };
};
const url = z.string().trim().max(300).refine((v) => !v || /^https?:\/\//i.test(v), 'نشانی باید با http:// یا https:// شروع شود.');

/** Professor profile: every professor reads/updates their own; any signed-in user can read a professor's public profile (used by other modules). */
export default createEndpoint({
  description: 'Reads a professor profile (own or by id) and lets a professor update their own academic profile',
  inputSchema: z.object({
    token: z.string(),
    profileId: z.string().optional(),
    save: z.object({
      academicRank: z.enum(['مربی', 'استادیار', 'دانشیار', 'استاد']).or(z.literal('')),
      email: z.string().trim().max(200).refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'ایمیل نامعتبر است.'),
      phone: z.string().trim().max(20).refine((v) => !v || /^0?9\d{9}$|^0\d{10}$/.test(v.replace(/[\s-]/g, '')), 'شمارهٔ تلفن نامعتبر است.'),
      specialization: z.string().trim().max(200),
      researchInterests: z.string().trim().max(2000),
      education: z.string().trim().max(3000),
      bio: z.string().trim().max(4000),
      officeHours: z.string().trim().max(500),
      website: url, scholarUrl: url,
      orcid: z.string().trim().max(40).refine((v) => !v || /^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(v), 'شناسهٔ ORCID باید به شکل 0000-0000-0000-0000 باشد.'),
    }).optional(),
  }),
  outputSchema: z.object({
    id: z.string(), fullName: z.string(), academicRank: z.string(), facultyType: z.string(), departmentName: z.string(),
    email: z.string(), phone: z.string(), specialization: z.string(), researchInterests: z.string(), education: z.string(),
    bio: z.string(), officeHours: z.string(), website: z.string(), scholarUrl: z.string(), orcid: z.string(), profileUpdatedAt: z.string(),
  }),
  execute: async ({ input }) => {
    const me = await requireAuth(input.token);
    if (input.save) {
      if (!me.roles?.includes('professor')) forbidden('فقط استادان می‌توانند پروفایل علمی خود را ویرایش کنند.');
      const v = input.save;
      if (!v.specialization) bad('حوزهٔ تخصصی الزامی است.');
      await zite.profiles.update({
        id: me.id,
        record: {
          ...(v.academicRank ? { academicRank: v.academicRank } : {}),
          email: v.email || null, phone: v.phone.replace(/[\s-]/g, '') || null, specialization: v.specialization,
          researchInterests: v.researchInterests || null, education: v.education || null, bio: v.bio || null, officeHours: v.officeHours || null,
          website: v.website || null, scholarUrl: v.scholarUrl || null, orcid: v.orcid || null, profileUpdatedAt: new Date().toISOString(),
        },
      });
      await audit({ action: 'به‌روزرسانی پروفایل استاد', actor: me.id, role: 'professor', comment: me.fullName ?? '' });
      return view((await zite.profiles.findOne({ id: me.id })) ?? me);
    }
    if (!input.profileId || input.profileId === me.id) return view(me);
    const p = await zite.profiles.findOne({ id: input.profileId });
    if (!p || !p.roles?.includes('professor') || p.disabled) bad('استاد یافت نشد.');
    const out = await view(p);
    // Contact details stay with staff; students see the academic profile only.
    const staff = ['professor', 'group_manager', 'graduate_office', 'admin'].some((r) => me.roles?.includes(r));
    return staff ? out : { ...out, phone: '' };
  },
});
