import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { NextResponse } from 'next/server'
import { createSupabaseAdmin } from '@/lib/supabase'
import { syncApprovedSubmissionToHalaqahStudents } from '@/lib/halaqah-students-sync'
import { upgradeUserToThalibah } from '@/lib/thalibah-role-guard'

/**
 * Approve daftar ulang submission
 * - Changes status from 'submitted' to 'approved'
 * - Upgrades calon_thalibah to 'thalibah' (preserving staff roles if any)
 * - Adds thalibah to halaqah_students (ujian and/or tashih)
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id: submissionId } = await params
  const supabase = createClient()
  const supabaseAdmin = createSupabaseAdmin()

  // 1. Validasi Auth - hanya admin
  const { data: { user: authUser }, error: authError } = await supabase.auth.getUser()
  if (!authUser || authError) {
    return NextResponse.json({ success: false, error: 'Unauthorized. Silakan login kembali.' }, { status: 401 })
  }

  // Check if user is admin
  const { data: currentUser, error: userError } = await supabase
    .from('users')
    .select('roles')
    .eq('id', authUser.id)
    .single()

  if (userError || !currentUser || !currentUser.roles?.includes('admin')) {
    return NextResponse.json({ success: false, error: 'Ukhti tidak memiliki akses untuk menyetujui daftar ulang.' }, { status: 403 })
  }

  try {
    // 2. Get daftar ulang submission with details
    const { data: submission, error: submissionError } = await supabase
      .from('daftar_ulang_submissions')
      .select('*')
      .eq('id', submissionId)
      .single()

    if (submissionError || !submission) {
      return NextResponse.json({ success: false, error: 'Daftar ulang tidak ditemukan.' }, { status: 404 })
    }

    if (submission.status !== 'submitted') {
      return NextResponse.json({ success: false, error: 'Hanya submission dengan status submitted yang bisa disetujui.' }, { status: 400 })
    }

    // 3. Update daftar_ulang_submissions status to 'approved'
    const { error: updateError } = await supabase
      .from('daftar_ulang_submissions')
      .update({
        status: 'approved',
        reviewed_at: new Date().toISOString(),
        reviewed_by: authUser.id
      })
      .eq('id', submissionId)

    if (updateError) {
      console.error('Error updating daftar ulang status:', updateError)
      return NextResponse.json({ success: false, error: 'Gagal mengupdate status daftar ulang.' }, { status: 500 })
    }

    // 4. Upgrade user role to thalibah safely
    try {
      await upgradeUserToThalibah(submission.user_id)
    } catch (roleUpdateError) {
      console.error('Error updating user role:', roleUpdateError)
    }

    // 5. Add/reactivate thalibah in halaqah_students without creating duplicates
    await syncApprovedSubmissionToHalaqahStudents(supabaseAdmin, submission, authUser.id)

    // Revalidate paths
    revalidatePath('/dashboard')
    revalidatePath('/perjalanan-saya')
    revalidatePath('/daftar-ulang')

    return NextResponse.json({
      success: true,
      message: 'Daftar ulang berhasil disetujui! Thalibah telah ditambahkan ke halaqah.'
    })

  } catch (error: any) {
    console.error('Approve daftar ulang error:', error)
    return NextResponse.json({
      success: false,
      error: error?.message || 'Terjadi kesalahan tidak terduga'
    }, { status: 500 })
  }
}
