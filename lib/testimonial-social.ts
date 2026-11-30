import { query } from '@/lib/db';

// Social features for alumni testimonials: love (like), comments and @mentions.
// Tables are created lazily (same approach as registration_edit_history) so no manual
// migration is needed on the VPS. testimonial_id is TEXT to stay independent of the
// testimonials.id column type.

let tablesEnsured = false;

export async function ensureTestimonialSocialTables(): Promise<void> {
  if (tablesEnsured) return;

  await query(`
    CREATE TABLE IF NOT EXISTS public.testimonial_likes (
      testimonial_id TEXT NOT NULL,
      user_id UUID NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      PRIMARY KEY (testimonial_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS public.testimonial_comments (
      id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      testimonial_id TEXT NOT NULL,
      user_id UUID NOT NULL,
      content TEXT NOT NULL,
      mentions JSONB NOT NULL DEFAULT '[]'::jsonb,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE INDEX IF NOT EXISTS idx_testimonial_comments_testimonial
      ON public.testimonial_comments (testimonial_id, created_at);
  `);

  tablesEnsured = true;
}

export const MAX_COMMENT_LENGTH = 500;

export async function isApprovedTestimonial(testimonialId: string): Promise<boolean> {
  const { rows } = await query(
    `SELECT 1 FROM testimonials WHERE id::text = $1 AND is_approved = true LIMIT 1`,
    [testimonialId]
  );
  return rows.length > 0;
}

export function isAdminUser(user: any): boolean {
  const roles: string[] = user?.roles || [];
  return roles.includes('admin') || roles.includes('super_admin') || user?.role === 'admin' || user?.role === 'super_admin';
}
