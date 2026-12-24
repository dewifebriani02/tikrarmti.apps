import { NextResponse } from 'next/server';
import { getCurrentUser } from '@/lib/auth';
import { queryOne } from '@/lib/db';
import { canAccessMurojaah40x } from '@/lib/murojaah-access';
import { ensureWaContactColumn } from '@/lib/wa-contact';
import { ensureMtiFeatureSchema } from '@/lib/juz-progression-server';

export async function GET() {
  try {
    const user = await getCurrentUser();

    if (!user) {
      return NextResponse.json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Not authenticated'
        },
        authenticated: false
      }, { status: 401 });
    }

    await Promise.all([ensureWaContactColumn(), ensureMtiFeatureSchema()]);
    const [canAccessMurojaah, extraFlagsRow] = await Promise.all([
      canAccessMurojaah40x(user),
      queryOne<{
        wa_contact_saved_at: string | null;
        is_kader_muallimah: boolean | null;
        admin_allow_tikrar_without_juz30: boolean | null;
      }>(
        'SELECT wa_contact_saved_at, is_kader_muallimah, admin_allow_tikrar_without_juz30 FROM users WHERE id = $1',
        [user.id]
      ),
    ]);

    const userResponse = {
      id: user.id,
      email: user.email,
      full_name: user.full_name || user.email?.split('@')[0],
      nama_kunyah: user.nama_kunyah,
      roles: user.roles || (user.role ? [user.role] : ['calon_thalibah']),
      role: user.role,
      canAccessMurojaah,
      avatar_url: user.avatar_url,
      created_at: user.created_at,
      whatsapp: user.whatsapp,
      telegram: user.telegram,
      negara: user.negara,
      provinsi: user.provinsi,
      kota: user.kota,
      alamat: user.alamat,
      zona_waktu: user.zona_waktu,
      tanggal_lahir: user.tanggal_lahir,
      tempat_lahir: user.tempat_lahir,
      jenis_kelamin: user.jenis_kelamin,
      pekerjaan: user.pekerjaan,
      alasan_daftar: user.alasan_daftar,
      student_id_number: user.student_id_number,
      current_juz: user.current_juz,
      wa_contact_saved_at: extraFlagsRow?.wa_contact_saved_at ?? null,
      is_kader_muallimah: Boolean(extraFlagsRow?.is_kader_muallimah),
      admin_allow_tikrar_without_juz30: Boolean(extraFlagsRow?.admin_allow_tikrar_without_juz30),
    };

    return NextResponse.json({
      success: true,
      data: userResponse,
      user: userResponse,
      timestamp: new Date().toISOString()
    }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate, proxy-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    });

  } catch (error: any) {
    console.error('API error in /api/auth/me:', error);
    return NextResponse.json({
      success: false,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Internal server error',
      },
      timestamp: new Date().toISOString()
    }, { status: 500 });
  }
}
