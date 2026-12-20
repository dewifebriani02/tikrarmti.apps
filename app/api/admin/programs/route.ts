import { createSupabaseAdmin } from '@/lib/supabase';
import { requireAdmin, getAuthorizationContext } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { revalidatePath } from 'next/cache';

const supabaseAdmin = createSupabaseAdmin();

export async function GET(request: Request) {
  try {
    // 1. Authorization check
    const authError = await requireAdmin();
    if (authError) return authError;

    const context = await getAuthorizationContext();
    if (!context) return ApiResponses.unauthorized();

    // 2. Parse query parameters
    const { searchParams } = new URL(request.url);
    const page = Math.max(parseInt(searchParams.get('page') || '1'), 1);
    const limit = Math.max(Math.min(parseInt(searchParams.get('limit') || '50'), 100), 1);
    const offset = (page - 1) * limit;
    const rawStatus = searchParams.get('status');
    const VALID_PROGRAM_STATUSES = ['draft', 'open', 'ongoing', 'completed', 'cancelled'] as const;
    const status = rawStatus && rawStatus !== 'all' && VALID_PROGRAM_STATUSES.includes(rawStatus as any) ? rawStatus : null;
    const batchId = searchParams.get('batch_id');

    // 3. Build query for programs
    let query = supabaseAdmin
      .from('programs')
      .select(`
        *,
        batch:batches(id, name, start_date, end_date, status)
      `, { count: 'exact' })
      .order('created_at', { ascending: false });

    if (status) query = query.eq('status', status);
    if (batchId && batchId !== 'all') query = query.eq('batch_id', batchId);

    const { data: programs, error, count } = await query.range(offset, offset + limit - 1);

    if (error) {
      console.error('[Admin Programs API] Query error (GET):', error);
      return ApiResponses.databaseError(error);
    }

    // 4. Enrich data with exact registration counts scoped to each program's batch
    const programList = programs || [];
    const uniqueBatchIds: string[] = Array.from(new Set(programList.map((p: any) => String(p.batch_id || "")).filter(Boolean)));

    // Fetch all program IDs per batch so main tikrar_tahfidz program can also account for
    // batch registrations whose program_id was null or pointed to a legacy batch program.
    const { data: allBatchPrograms } = uniqueBatchIds.length > 0
      ? await supabaseAdmin
          .from('programs')
          .select('id, batch_id, class_type, name')
          .in('batch_id', uniqueBatchIds)
      : { data: [] as any[] };

    const batchStaffAndTotalCounts = new Map<string, {
      batchTikrarTotal: number;
      assignedToBatchProgramsTotal: number;
      muallimahCount: number;
      musyrifahCount: number;
    }>();

    await Promise.all(
      uniqueBatchIds.map(async (bId) => {
        const siblingIds = (allBatchPrograms || [])
          .filter(p => p.batch_id === bId)
          .map(p => p.id);

        const [
          { count: batchTikrarTotal },
          { count: assignedTotal },
          { count: muallimahCount },
          { count: musyrifahCount },
        ] = await Promise.all([
          supabaseAdmin
            .from('pendaftaran_tikrar_tahfidz')
            .select('*', { count: 'exact', head: true })
            .eq('batch_id', bId),
          siblingIds.length > 0
            ? supabaseAdmin
                .from('pendaftaran_tikrar_tahfidz')
                .select('*', { count: 'exact', head: true })
                .eq('batch_id', bId)
                .in('program_id', siblingIds)
            : Promise.resolve({ count: 0 }),
          supabaseAdmin
            .from('muallimah_registrations')
            .select('*', { count: 'exact', head: true })
            .eq('batch_id', bId),
          supabaseAdmin
            .from('musyrifah_registrations')
            .select('*', { count: 'exact', head: true })
            .eq('batch_id', bId),
        ]);

        batchStaffAndTotalCounts.set(bId, {
          batchTikrarTotal: batchTikrarTotal || 0,
          assignedToBatchProgramsTotal: assignedTotal || 0,
          muallimahCount: muallimahCount || 0,
          musyrifahCount: musyrifahCount || 0,
        });
      })
    );

    const registrationCounts = programList.length > 0 ? await Promise.all(
      programList.map(async (currentProgram) => {
        const { count: directTikrarCount } = await supabaseAdmin
          .from('pendaftaran_tikrar_tahfidz')
          .select('*', { count: 'exact', head: true })
          .eq('program_id', currentProgram.id)
          .eq('batch_id', currentProgram.batch_id);

        const batchMeta = batchStaffAndTotalCounts.get(currentProgram.batch_id);
        const unassignedInBatch = Math.max(
          0,
          (batchMeta?.batchTikrarTotal || 0) - (batchMeta?.assignedToBatchProgramsTotal || 0)
        );

        // Determine whether only a single primary tikrar_tahfidz program exists in this batch
        const primaryTikrarPrograms = (allBatchPrograms || []).filter(
          p => p.batch_id === currentProgram.batch_id && p.class_type === 'tikrar_tahfidz'
        );
        const isSolePrimaryTikrar =
          currentProgram.class_type === 'tikrar_tahfidz' &&
          primaryTikrarPrograms.length === 1 &&
          primaryTikrarPrograms[0].id === currentProgram.id;

        const tikrarCount = (directTikrarCount || 0) + (isSolePrimaryTikrar ? unassignedInBatch : 0);
        const muallimahCount = batchMeta?.muallimahCount || 0;
        const musyrifahCount = batchMeta?.musyrifahCount || 0;

        const isMuallimahProgram = !currentProgram.class_type && /muallimah/i.test(currentProgram.name || '');
        const isMusyrifahProgram = !currentProgram.class_type && /musyrifah/i.test(currentProgram.name || '');

        const programRegistrationCount = isMuallimahProgram
          ? muallimahCount
          : isMusyrifahProgram
          ? musyrifahCount
          : tikrarCount;

        return {
          programId: currentProgram.id,
          tikrar_count: tikrarCount,
          muallimah_count: muallimahCount,
          musyrifah_count: musyrifahCount,
          registration_count: programRegistrationCount,
        };
      })
    ) : [];

    const enrichedData = programList.map(program => {
      const counts = registrationCounts.find(rc => rc.programId === program.id);
      const regCount = counts?.registration_count || 0;
      return {
        ...program,
        registration_count: regCount,
        tikrar_count: counts?.tikrar_count || 0,
        muallimah_count: counts?.muallimah_count || 0,
        musyrifah_count: counts?.musyrifah_count || 0,
        max_students: program.max_thalibah || 30,
        enrollment_percentage: program.max_thalibah
          ? Math.round((regCount / program.max_thalibah) * 100)
          : null
      };
    });

    return ApiResponses.paginated(enrichedData, {
      page,
      limit,
      total: count || 0
    }, undefined, 200);

  } catch (error) {
    console.error('[Admin Programs API] Unexpected error (GET):', error);
    return ApiResponses.handleUnknown(error);
  }
}

export async function POST(request: Request) {
  try {
    // 1. Authorization check
    const authError = await requireAdmin();
    if (authError) return authError;

    const context = await getAuthorizationContext();
    if (!context) return ApiResponses.unauthorized();

    const body = await request.json();

    // 2. Validate required fields
    if (!body.batch_id || !body.name) {
      return ApiResponses.customValidationError([{ field: 'general', message: 'Missing required fields: batch_id, name', code: 'REQUIRED' }]);
    }

    // 3. Verify batch exists
    const { data: batch, error: batchError } = await supabaseAdmin
      .from('batches')
      .select('id')
      .eq('id', body.batch_id)
      .maybeSingle();

    if (batchError || !batch) return ApiResponses.notFound('Batch not found');

    // 4. Upsert program
    const { data: result, error: insertError } = await supabaseAdmin
      .from('programs')
      .upsert({
        id: body.id,
        batch_id: body.batch_id,
        name: body.name,
        description: body.description,
        target_level: body.target_level,
        duration_weeks: body.duration_weeks || 13,
        max_thalibah: body.max_thalibah || 30,
        status: body.status || 'draft',
        is_free: body.is_free ?? true,
        price: body.price || 0,
      })
      .select()
      .maybeSingle();

    if (insertError) {
      console.error('[Admin Programs API] Upsert error (POST):', insertError);
      return ApiResponses.databaseError(insertError);
    }

    revalidatePath('/panel-admin/programs');

    return ApiResponses.success(result, body.id ? 'Program berhasil diperbarui' : 'Program berhasil dibuat', body.id ? 200 : 201);

  } catch (error) {
    console.error('[Admin Programs API] Unexpected error (POST):', error);
    return ApiResponses.handleUnknown(error);
  }
}
