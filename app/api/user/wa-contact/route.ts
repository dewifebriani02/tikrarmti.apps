import { NextRequest, NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { ensureWaContactColumn, MTI_WA_DISPLAY, MTI_WA_LINK } from '@/lib/wa-contact';

export const dynamic = 'force-dynamic';

/** GET /api/user/wa-contact - status konfirmasi simpan nomor WhatsApp MTI untuk user yang login */
export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    await ensureWaContactColumn();
    const { rows } = await query(`SELECT wa_contact_saved_at FROM users WHERE id = $1`, [user.id]);
    const savedAt = rows[0]?.wa_contact_saved_at || null;

    return NextResponse.json({
      success: true,
      saved: !!savedAt,
      savedAt,
      number: MTI_WA_DISPLAY,
      link: MTI_WA_LINK,
    });
  } catch (error: any) {
    console.error('[WA Contact GET] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/** POST /api/user/wa-contact  body: { saved: boolean } */
export async function POST(request: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const body = await request.json().catch(() => ({}));
    const saved = body.saved === true;

    await ensureWaContactColumn();
    await query(
      `UPDATE users SET wa_contact_saved_at = ${saved ? 'NOW()' : 'NULL'} WHERE id = $1`,
      [user.id]
    );

    return NextResponse.json({ success: true, saved });
  } catch (error: any) {
    console.error('[WA Contact POST] Error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
