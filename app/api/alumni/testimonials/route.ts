import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureTestimonialSocialTables } from '@/lib/testimonial-social';

export async function GET(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureTestimonialSocialTables();

    const sql = `
      SELECT 
        t.id,
        t.content,
        t.rating,
        t.batch_name,
        t.program_name,
        t.created_at,
        t.is_approved,
        (SELECT COUNT(*)::int FROM testimonial_likes l WHERE l.testimonial_id = t.id::text) AS like_count,
        EXISTS (SELECT 1 FROM testimonial_likes l WHERE l.testimonial_id = t.id::text AND l.user_id = $1) AS liked_by_me,
        (SELECT COUNT(*)::int FROM testimonial_comments c WHERE c.testimonial_id = t.id::text) AS comment_count,
        CASE WHEN u.id IS NOT NULL THEN
          json_build_object(
            'full_name', u.full_name,
            'kota', u.kota
          )
        ELSE NULL END as user
      FROM testimonials t
      LEFT JOIN users u ON u.id = t.user_id
      WHERE t.is_approved = true
      ORDER BY t.created_at DESC;
    `;

    const { rows } = await query(sql, [user.id]);

    return NextResponse.json({
      success: true,
      data: rows
    });
  } catch (error: any) {
    console.error('[Alumni Testimonials GET API] Server error:', error);
    return NextResponse.json({ error: 'Internal server error', details: error.message }, { status: 500 });
  }
}
