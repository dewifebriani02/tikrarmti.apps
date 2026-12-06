import { createClient } from '@/lib/supabase/server'
import { NextResponse } from 'next/server'
import { revalidatePath } from 'next/cache'
import { upgradeUserToThalibah } from '@/lib/thalibah-role-guard'

/**
 * Upgrade selected users to thalibah role
 * POST /api/admin/tikrar/upgrade-selected
 * Body: { userIds?: string[] } - optional, if not provided upgrades all selected users
 */
export async function POST(request: Request) {
  const supabase = createClient()

  // 1. Check authentication
  const { data: { user }, error: authError } = await supabase.auth.getUser()
  if (!user || authError) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // 2. Check if user is admin
  const { data: userData } = await supabase
    .from('users')
    .select('roles')
    .eq('id', user.id)
    .single()

  if (!userData?.roles?.includes('admin')) {
    return NextResponse.json({ error: 'Forbidden - Admin only' }, { status: 403 })
  }

  try {
    const { userIds } = await request.json()

    // Get all selected users if userIds not provided
    let usersToUpgrade: any[] = []

    if (userIds && userIds.length > 0) {
      // Get specific users
      const { data: users } = await supabase
        .from('users')
        .select('id, email, full_name, roles')
        .in('id', userIds)

      usersToUpgrade = users || []
    } else {
      // Get all users with 'selected' status in pendaftaran_tikrar_tahfidz
      const { data: registrations } = await supabase
        .from('pendaftaran_tikrar_tahfidz')
        .select('user_id, user:users!id(id, email, full_name, roles)')
        .eq('selection_status', 'selected')

      usersToUpgrade = registrations?.map((reg: any) => reg.user).filter(Boolean) || []
    }

    const results = {
      success: [] as string[],
      failed: [] as { id: string; email: string; error: string }[],
      alreadyThalibah: [] as string[]
    }

    // Upgrade each user safely (preserving staff roles if any)
    for (const target of usersToUpgrade) {
      try {
        if (target.roles?.includes('thalibah') && !target.roles?.includes('calon_thalibah')) {
          results.alreadyThalibah.push(target.email || target.id)
          continue
        }

        const changed = await upgradeUserToThalibah(target.id)
        if (changed) {
          results.success.push(target.email || target.id)

          await supabase.from('system_logs').insert({
            error_message: `User ${target.email || target.id} upgraded to thalibah`,
            error_name: 'ROLE_UPGRADE',
            context: {
              user_id: target.id,
              email: target.email,
              old_roles: target.roles,
            },
            user_id: target.id,
            severity: 'INFO',
            tags: ['thalibah', 'role', 'upgrade', 'manual']
          })
        } else {
          results.alreadyThalibah.push(target.email || target.id)
        }
      } catch (error: any) {
        results.failed.push({
          id: target.id,
          email: target.email || 'unknown',
          error: error?.message || 'Unknown error'
        })
      }
    }

    // Revalidate paths to refresh data
    revalidatePath('/admin')
    revalidatePath('/dashboard')

    return NextResponse.json({
      success: true,
      message: `Upgraded ${results.success.length} users to thalibah`,
      results
    })

  } catch (error: any) {
    console.error('Upgrade selected users error:', error)
    return NextResponse.json({
      error: error?.message || 'Failed to upgrade users'
    }, { status: 500 })
  }
}
