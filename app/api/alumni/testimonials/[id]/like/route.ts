import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureTestimonialSocialTables, isApprovedTestimonial } from '@/lib/testimonial-social';

export const dynamic = 'force-dynamic';

/**
 * POST /api/alumni/testimonials/[id]/like
 * Toggle "love" for the current user on an approved testimonial.
 */
export async function POST(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureTestimonialSocialTables();

    const testimonialId = params.id;
    if (!(await isApprovedTestimonial(testimonialId))) {
      return NextResponse.json({ error: 'Testimoni tidak ditemukan' }, { status: 404 });
    }

    const removed = await query(
      `DELETE FROM testimonial_likes WHERE testimonial_id = $1 AND user_id = $2 RETURNING 1`,
      [testimonialId, user.id]
    );

    let liked = false;
    if (removed.rows.length === 0) {
      await query(
        `INSERT INTO testimonial_likes (testimonial_id, user_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
        [testimonialId, user.id]
      );
      liked = true;
    }

    const { rows } = await query(
      `SELECT COUNT(*)::int AS count FROM testimonial_likes WHERE testimonial_id = $1`,
      [testimonialId]
    );

    return NextResponse.json({ success: true, liked, count: rows[0]?.count ?? 0 });
  } catch (error: any) {
    console.error('[Testimonial Like API] Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
