import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/server';
import { createSupabaseAdmin } from '@/lib/supabase';
import { requireAdmin, requireSuperAdmin } from '@/lib/rbac';
import { transaction } from '@/lib/db';
import { deleteDaftarUlangSubmissions } from '@/lib/daftar-ulang-cleanup';
import { upgradeRegistrationsUsersToThalibah } from '@/lib/thalibah-role-guard';

const supabaseAdmin = createSupabaseAdmin();

export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Await params (Next.js 15+ requirement)
    const { id } = await params;

    // Use Supabase SSR client to get session
    const supabase = createServerClient();

    // Get user session
    const { data: { user }, error: userError } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error('Auth error:', userError);
      return NextResponse.json({
        error: 'Unauthorized - Invalid session. Please login again.',
        needsLogin: true
      }, { status: 401 });
    }

    // Check if user is admin using admin client
    const { data: userData, error: dbError } = await supabaseAdmin
      .from('users')
      .select('roles')
      .eq('id', user.id)
      .single();

    if (dbError || !userData || (!userData.roles?.includes('admin') && !userData.roles?.includes('super_admin'))) {
      console.error('Admin check failed:', dbError, userData);
      return NextResponse.json(
        { error: 'Forbidden - Admin access required' },
        { status: 403 }
      );
    }

    // Fetch single tikrar application with all details using admin client
    // Step 1: Get the basic application data first
    let { data: appData, error: appError } = await supabaseAdmin
      .from('pendaftaran_tikrar_tahfidz')
      .select('*')
      .eq('id', id)
      .single();

    if (appError) {
      console.error('Error fetching application data:', appError);
      return NextResponse.json(
        {
          error: 'Failed to fetch application',
          details: appError.message
        },
        { status: 500 }
      );
    }

    // Step 2: Fetch related data separately if needed
    const data: any = { ...appData };

    // Get user data if user_id exists
    if (appData.user_id) {
      const { data: userData, error: userError } = await supabaseAdmin
        .from('users')
        .select('id, full_name, email, tanggal_lahir, whatsapp, telegram, alamat, kota, provinsi, zona_waktu')
        .eq('id', appData.user_id)
        .single();

      if (!userError && userData) {
        data.user = userData;
      }
    }

    // Get batch data if batch_id exists
    if (appData.batch_id) {
      const { data: batchData, error: batchError } = await supabaseAdmin
        .from('batches')
        .select('id, name, start_date, end_date')
        .eq('id', appData.batch_id)
        .single();

      if (!batchError && batchData) {
        data.batch = batchData;
      }
    }

    // Get program data if program_id exists
    if (appData.program_id) {
      const { data: programData, error: programError } = await supabaseAdmin
        .from('programs')
        .select('id, name, description')
        .eq('id', appData.program_id)
        .single();

      if (!programError && programData) {
        data.program = programData;
      }
    }

    // Get approver data if approved_by exists
    if (appData.approved_by) {
      const { data: approverData, error: approverError } = await supabaseAdmin
        .from('users')
        .select('id, full_name, email')
        .eq('id', appData.approved_by)
        .single();

      if (!approverError && approverData) {
        data.approver = approverData;
      }
    }

    
    return NextResponse.json({
      success: true,
      data: data
    });

  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}

// Fields the admin edit form (TikrarTab) may change. Anything else in the body is ignored.
const EDITABLE_FIELDS = [
  'full_name', 'status', 'selection_status', 'chosen_juz', 'wa_phone', 'telegram_phone',
  'domicile', 'address', 'birth_date', 'age', 'infaq_amount', 'timezone', 'main_time_slot',
  'backup_time_slot', 'permission_name', 'permission_phone', 'ready_for_team', 'motivation',
  'questions', 'understands_program', 'understands_commitment', 'time_commitment',
  'tried_simulation', 'no_negotiation', 'no_travel_plans', 'saved_contact', 'has_permission',
  'has_telegram', 'oral_total_score', 'written_quiz_score',
] as const;
const NUMERIC_FIELDS = new Set(['age', 'oral_total_score', 'written_quiz_score']);
// Nullable columns where the edit form sends '' for "no value"
const NULL_IF_EMPTY_FIELDS = new Set(['birth_date', 'ready_for_team', 'status', 'selection_status', 'infaq_amount']);
// NOT NULL boolean columns (rendered as checkboxes)
const BOOLEAN_FIELDS = new Set([
  'understands_program', 'understands_commitment', 'time_commitment', 'tried_simulation',
  'no_negotiation', 'no_travel_plans', 'saved_contact', 'has_telegram',
]);
// Mirrors the CHECK constraints on pendaftaran_tikrar_tahfidz
const ENUM_FIELDS: Record<string, readonly (string | null)[]> = {
  status: ['pending', 'approved', 'rejected', 'withdrawn', null],
  selection_status: ['pending', 'selected', 'not_selected', 'waitlist', null],
  ready_for_team: ['ready', 'not_ready', 'considering', 'infaq', null],
  has_permission: ['yes', 'janda', ''],
};

/** Normalize one form value to what the column accepts. */
function normalizeField(field: string, value: unknown): unknown {
  if (typeof value === 'string') {
    value = value.trim();
  }
  if (NUMERIC_FIELDS.has(field)) {
    if (value === '' || value === undefined || value === null) return null;
    const num = Number(value);
    return isNaN(num) ? null : num;
  }
  if (NULL_IF_EMPTY_FIELDS.has(field)) {
    if (value === '' || value === undefined || value === null) return null;
  }
  if (field === 'birth_date') {
    if (value === '' || value === undefined || value === null) return null;
    if (value instanceof Date) {
      return value.toISOString().slice(0, 10);
    }
    if (typeof value === 'string') {
      const dateMatch = value.match(/^(\d{4}-\d{2}-\d{2})/);
      if (dateMatch) return dateMatch[1];
    }
    return null;
  }
  if (BOOLEAN_FIELDS.has(field)) return value === true || value === 'true';
  if (field === 'ready_for_team') {
    // Map legacy or alternative values
    if (value === 'yes' || value === 'true') return 'ready';
    if (value === 'no' || value === 'false') return 'not_ready';
  }
  if (field === 'has_permission') {
    // Older form versions rendered this varchar column as a checkbox or yes/no
    if (value === true || value === 'true' || value === 'yes') return 'yes';
    if (value === 'janda') return 'janda';
    if (value === false || value === null || value === undefined || value === 'false' || value === 'no' || value === '') return '';
  }
  return value;
}

/**
 * PATCH /api/admin/tikrar/[id] — admin edit of a tikrar registration (allow-listed fields).
 */
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const { id } = await params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ error: 'Data tidak valid' }, { status: 400 });
    }

    const updateData: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (!(field in body)) continue;
      const rawValue = body[field];
      // If status or selection_status is sent as empty string (or null/undefined when unselected),
      // leave the field unchanged rather than wiping existing status or rejecting the edit.
      if ((field === 'status' || field === 'selection_status') && (rawValue === '' || rawValue === null || rawValue === undefined)) {
        continue;
      }
      const value = normalizeField(field, rawValue);
      const allowed = ENUM_FIELDS[field];
      if (allowed && !allowed.includes(value as string | null)) {
        return NextResponse.json({ error: `Nilai ${field} tidak valid: ${String(value)}` }, { status: 400 });
      }
      updateData[field] = value;
    }
    if (Object.keys(updateData).length === 0) {
      return NextResponse.json({ error: 'Tidak ada data yang diubah' }, { status: 400 });
    }
    updateData.updated_at = new Date().toISOString();

    const { data, error } = await supabaseAdmin
      .from('pendaftaran_tikrar_tahfidz')
      .update(updateData)
      .eq('id', id)
      .select('id')
      .single();

    if (error || !data) {
      console.error('[PATCH admin/tikrar] Error:', error);
      return NextResponse.json({ error: error?.message || 'Pendaftaran tidak ditemukan' }, { status: error ? 500 : 404 });
    }

    // Pra-Tikrar (waitlist) skips Daftar Ulang -> auto-upgrade calon_thalibah to thalibah
    if (updateData.selection_status === 'waitlist') {
      await upgradeRegistrationsUsersToThalibah([id]);
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}

/**
 * DELETE /api/admin/tikrar/[id] — superadmin only deletes a tikrar registration.
 */
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const authError = await requireSuperAdmin();
    if (authError) return authError;

    const { id } = await params;
    const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    if (!id || !UUID_REGEX.test(id)) {
      return NextResponse.json({ error: 'Pendaftaran tidak ditemukan' }, { status: 404 });
    }

    // Submissions cascade-delete with the registration, but their halaqah roster rows do not:
    // clean those up first, then delete the registration, all in one transaction.
    const deletedCount = await transaction(async (client) => {
      await deleteDaftarUlangSubmissions(client, { registrationId: id });
      const result = await client.query('DELETE FROM pendaftaran_tikrar_tahfidz WHERE id = $1', [id]);
      return result.rowCount ?? 0;
    });

    if (deletedCount === 0) {
      return NextResponse.json({ error: 'Pendaftaran tidak ditemukan' }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Server error:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
