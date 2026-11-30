import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import {
  ensureTestimonialSocialTables,
  isApprovedTestimonial,
  isAdminUser,
  MAX_COMMENT_LENGTH,
} from '@/lib/testimonial-social';

export const dynamic = 'force-dynamic';

const COMMENTS_SQL = `
  SELECT
    c.id,
    c.content,
    c.mentions,
    c.created_at,
    c.user_id,
    u.full_name
  FROM testimonial_comments c
  LEFT JOIN users u ON u.id = c.user_id
  WHERE c.testimonial_id = $1
  ORDER BY c.created_at ASC
`;

function shapeComment(row: any, currentUserId: string, isAdmin: boolean) {
  return {
    id: row.id,
    content: row.content,
    mentions: Array.isArray(row.mentions) ? row.mentions : [],
    created_at: row.created_at,
    author_name: row.full_name || 'Hamba Allah',
    is_mine: row.user_id === currentUserId,
    can_delete: row.user_id === currentUserId || isAdmin,
  };
}

/** GET /api/alumni/testimonials/[id]/comments */
export async function GET(_request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureTestimonialSocialTables();

    const { rows } = await query(COMMENTS_SQL, [params.id]);
    const isAdmin = isAdminUser(user);

    return NextResponse.json({
      success: true,
      data: rows.map((r: any) => shapeComment(r, user.id, isAdmin)),
    });
  } catch (error: any) {
    console.error('[Testimonial Comments GET API] Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * POST /api/alumni/testimonials/[id]/comments
 * Body: { content: string, mentions?: string[] }  (mentions = user ids picked from the @ list)
 */
export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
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

    const body = await request.json().catch(() => ({}));
    const content = typeof body.content === 'string' ? body.content.trim() : '';

    if (!content) {
      return NextResponse.json({ error: 'Komentar tidak boleh kosong' }, { status: 400 });
    }
    if (content.length > MAX_COMMENT_LENGTH) {
      return NextResponse.json({ error: `Komentar maksimal ${MAX_COMMENT_LENGTH} karakter` }, { status: 400 });
    }

    // Keep only mentions that are real users AND actually appear as "@Name" in the comment text
    const requestedIds: string[] = Array.isArray(body.mentions)
      ? Array.from(new Set(body.mentions.filter((m: any) => typeof m === 'string'))).slice(0, 10) as string[]
      : [];

    let mentions: { id: string; name: string }[] = [];
    if (requestedIds.length > 0) {
      const { rows } = await query(
        `SELECT id, full_name FROM users WHERE id::text = ANY($1::text[])`,
        [requestedIds]
      );
      mentions = rows
        .filter((r: any) => r.full_name && content.includes(`@${r.full_name}`))
        .map((r: any) => ({ id: r.id, name: r.full_name }));
    }

    const { rows } = await query(
      `INSERT INTO testimonial_comments (testimonial_id, user_id, content, mentions)
       VALUES ($1, $2, $3, $4::jsonb)
       RETURNING id`,
      [testimonialId, user.id, content, JSON.stringify(mentions)]
    );

    const { rows: created } = await query(`${COMMENTS_SQL.replace('WHERE c.testimonial_id = $1', 'WHERE c.id = $1')}`, [rows[0].id]);

    return NextResponse.json({
      success: true,
      data: shapeComment(created[0], user.id, isAdminUser(user)),
    });
  } catch (error: any) {
    console.error('[Testimonial Comments POST API] Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** DELETE /api/alumni/testimonials/[id]/comments?commentId=... (author or admin) */
export async function DELETE(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    await ensureTestimonialSocialTables();

    const commentId = request.nextUrl.searchParams.get('commentId');
    if (!commentId) {
      return NextResponse.json({ error: 'commentId diperlukan' }, { status: 400 });
    }

    const isAdmin = isAdminUser(user);
    const { rows } = await query(
      isAdmin
        ? `DELETE FROM testimonial_comments WHERE id::text = $1 AND testimonial_id = $2 RETURNING 1`
        : `DELETE FROM testimonial_comments WHERE id::text = $1 AND testimonial_id = $2 AND user_id = $3 RETURNING 1`,
      isAdmin ? [commentId, params.id] : [commentId, params.id, user.id]
    );

    if (rows.length === 0) {
      return NextResponse.json({ error: 'Komentar tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('[Testimonial Comments DELETE API] Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
