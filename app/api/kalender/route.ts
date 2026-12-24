import { NextRequest, NextResponse } from 'next/server';
import { getAuthorizationContext } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { getKalenderData } from '@/lib/kalender-service';

export async function GET(request: NextRequest) {
  try {
    const response = new NextResponse();
    const auth = await getAuthorizationContext({ response });
    if (!auth) return ApiResponses.unauthorized();

    const { searchParams } = new URL(request.url);
    const batchId = searchParams.get('batch_id');
    const isAdmin =
      auth.roles.includes('admin') || auth.roles.includes('super_admin');

    const data = await getKalenderData(batchId, {
      includeUnpublished: false,
    });

    return ApiResponses.success({
      ...data,
      isAdmin,
    });
  } catch (error: any) {
    console.error('[API /api/kalender GET] Error:', error);
    return ApiResponses.serverError(
      error?.message || 'Gagal memuat Kalender Kurikulum MTI'
    );
  }
}
