import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { formatDateIndo, isWibDateStarted } from '@/lib/utils/date-helpers'
import { isMuallimahTikrarHalaqahName } from '@/lib/juz-progression'
import { evaluateUserMtiEligibility } from '@/lib/juz-progression-server'

/**
 * GET /api/daftar-ulang/halaqah
 * Fetch available halaqah for daftar ulang
 * Now uses shared quota calculation API for consistency
 */
export async function GET(request: NextRequest) {
  try {
    const supabase = createClient()

    // Get the current user
    const { data: { user }, error: authError } = await supabase.auth.getUser()
    if (authError || !user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 }
      )
    }
    const url = new URL(request.url)
    const batchId = url.searchParams.get('batchId')

    // Get user's registration to find batch_id and calculate final juz
    let query = supabase
      .from('pendaftaran_tikrar_tahfidz')
      .select('batch_id, chosen_juz, exam_score, main_time_slot, backup_time_slot, selection_status, oral_total_score')
      .eq('user_id', user.id)

    if (batchId) {
      query = query.eq('batch_id', batchId)
    }

    const { data: registrations, error: regError } = await query
      .order('created_at', { ascending: false })

    if (regError || !registrations || registrations.length === 0) {
      return NextResponse.json(
        { error: 'No valid registration found' },
        { status: 404 }
      )
    }

    const approvedRegistration = registrations.find(reg => reg.selection_status === 'selected' || reg.selection_status === 'waitlist' || (reg.oral_total_score ?? 0) >= 80);
    const registration = approvedRegistration || registrations[0];

    const oralScore = registration.oral_total_score ?? 0;
    const isPassed = registration.selection_status === 'selected' || registration.selection_status === 'waitlist' || oralScore >= 80;

    if (!isPassed) {
      return NextResponse.json(
        { error: 'Belum lulus seleksi' },
        { status: 403 }
      )
    }

    // ===== CHECK RE-ENROLLMENT DATE (WIB) =====
    // Fetch batch data to check if re-enrollment is open
    const { data: batch } = await supabase
      .from('batches')
      .select('id, name, re_enrollment_date, selection_result_date, status, min_exam_score')
      .eq('id', registration.batch_id)
      .single()

    if (!batch) {
      return NextResponse.json(
        { error: 'Batch not found' },
        { status: 404 }
      )
    }

    const { data: userProfile } = await supabase
      .from('users')
      .select('role, roles')
      .eq('id', user.id)
      .maybeSingle()
    const isAdmin =
      userProfile?.role === 'admin' ||
      userProfile?.role === 'super_admin' ||
      (Array.isArray(userProfile?.roles) &&
        (userProfile.roles.includes('admin') || userProfile.roles.includes('super_admin')))

    // Check if selection results have been announced (WIB)
    if (!isAdmin && batch.selection_result_date && !isWibDateStarted(batch.selection_result_date)) {
      return NextResponse.json(
        {
          error: 'Pengumuman seleksi belum dibuka',
          message: `Hasil seleksi akan diumumkan pada tanggal ${formatDateIndo(batch.selection_result_date)}`
        },
        { status: 403 }
      )
    }

    // Check if re-enrollment has started (WIB)
    if (!isAdmin && batch.re_enrollment_date && !isWibDateStarted(batch.re_enrollment_date)) {
      const formattedDate = formatDateIndo(batch.re_enrollment_date)
      return NextResponse.json(
        {
          error: 'Daftar ulang belum dibuka',
          message: `Daftar ulang akan dibuka pada tanggal ${formattedDate}`
        },
        { status: 403 }
      )
    }
    // ===== END CHECK RE-ENROLLMENT DATE =====

    // Rule #5 eligibility check for Halaqah 'Mu'allimah Tikrar Tahfidz'
    const mtiEligibility = await evaluateUserMtiEligibility(user.id, registration.batch_id)

    // Use final juz placement directly from registration (without recalculation)
    const finalJuz = (registration.chosen_juz || '').toUpperCase()

    // Fetch user's existing daftar ulang submission if any
    const { data: existingSubmission } = await supabase
      .from('daftar_ulang_submissions')
      .select(`
        *,
        ujian_halaqah_obj:halaqah!daftar_ulang_submissions_ujian_halaqah_id_fkey (
          id,
          name,
          day_of_week,
          start_time,
          end_time,
          location
        ),
        tashih_halaqah_obj:halaqah!daftar_ulang_submissions_tashih_halaqah_id_fkey (
          id,
          name,
          day_of_week,
          start_time,
          end_time,
          location
        ),
        partner_user_obj:users!daftar_ulang_submissions_partner_user_id_fkey (
          id,
          full_name
        )
      `)
      .eq('user_id', user.id)
      .eq('batch_id', registration.batch_id)
      .maybeSingle()

    // Call shared quota calculation API
    const quotaUrl = new URL('/api/shared/halaqah-quota', request.url)
    quotaUrl.searchParams.set('batch_id', registration.batch_id)
    quotaUrl.searchParams.set('user_id', user.id)

    const quotaResponse = await fetch(quotaUrl.toString(), {
      headers: {
        'Cookie': request.headers.get('Cookie') || ''
      }
    })

    if (!quotaResponse.ok) {
      const errorData = await quotaResponse.json()
      return NextResponse.json(
        { error: 'Failed to fetch quota data', details: errorData.error },
        { status: quotaResponse.status }
      )
    }

    const quotaData = await quotaResponse.json()

    // Filter halaqah by thalibah's juz, Rule #5, and filter out tashih_only classes
    const processedHalaqah = (quotaData.data.halaqah || [])
      .map((h: any) => ({
        ...h,
        mentors: h.muallimah_name ? [{
          mentor_id: h.muallimah_id,
          role: 'muallimah',
          is_primary: true,
          users: {
            full_name: h.muallimah_name
          }
        }] : []
      }))
      // Rule #5: Halaqah 'Mu'allimah Tikrar Tahfidz' ONLY visible to registered Mu'allimah who are NOT Alumni (or Admin)
      .filter((h: any) => {
        if (isMuallimahTikrarHalaqahName(h.name)) {
          return mtiEligibility.canRegisterHalaqahMuallimahTikrar
        }
        return true
      })
      .filter((h: any) => {
        if (!h.muallimah_preferred_juz) return true // Muallimah teaches all juz

        const thalibahJuz = finalJuz
        const muallimahJuzList = h.muallimah_preferred_juz.split(',').map((j: string) => j.trim())

        return muallimahJuzList.some((muallimahJuz: string) => {
          if (muallimahJuz === thalibahJuz) return true
          if (thalibahJuz.startsWith(muallimahJuz)) return true
          if (muallimahJuz.startsWith(thalibahJuz)) return true
          if (muallimahJuz.toLowerCase().includes('campur')) return true
          return false
        })
      })
      .filter((h: any) => {
        if (registration.selection_status === 'waitlist') {
          return h.class_type === 'pra_tahfidz'
        }
        return h.class_type !== 'tashih_only' && h.class_type !== 'pra_tahfidz'
      })

    return NextResponse.json({
      success: true,
      data: {
        halaqah: processedHalaqah,
        user_schedule: {
          chosen_juz: registration.chosen_juz,
          main_time_slot: registration.main_time_slot,
          backup_time_slot: registration.backup_time_slot
        },
        existing_submission: existingSubmission
      }
    }, {
      headers: {
        'Cache-Control': 'no-store, no-cache, must-revalidate',
        'Pragma': 'no-cache',
        'Expires': '0'
      }
    })

  } catch (error) {
    console.error('API error:', error)
    return NextResponse.json(
      { error: 'Internal server error', details: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    )
  }
}
