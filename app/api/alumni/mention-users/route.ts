import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureTestimonialSocialTables } from '@/lib/testimonial-social';

export const dynamic = 'force-dynamic';

/**
 * GET /api/alumni/mention-users?q=nama
 * Suggestions for @mention: alumni who wrote an approved testimonial or joined a
 * testimonial discussion. Only id and full name are returned.
 */
export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureTestimonialSocialTables();

    const q = (request.nextUrl.searchParams.get('q') || '').trim().slice(0, 50);
    const pattern = `%${q.replace(/[%_\\]/g, '\\$&')}%`;

    const { rows } = await query(
      `SELECT DISTINCT u.id, u.full_name
       FROM users u
       WHERE u.full_name IS NOT NULL
         AND u.full_name ILIKE $1
         AND (
           EXISTS (SELECT 1 FROM testimonials t WHERE t.user_id = u.id AND t.is_approved = true)
           OR EXISTS (SELECT 1 FROM testimonial_comments c WHERE c.user_id = u.id)
         )
       ORDER BY u.full_name
       LIMIT 8`,
      [pattern]
    );

    return NextResponse.json({ success: true, data: rows });
  } catch (error: any) {
    console.error('[Mention Users API] Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
