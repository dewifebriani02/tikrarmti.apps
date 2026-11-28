import { requireAdmin } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { whatsappService } from '@/lib/services/whatsapp';
import { DevPipelineConfig } from '@/components/admin/dev-tickets/types';

export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const row = await queryOne(
      "SELECT value FROM system_settings WHERE key = 'dev_pipeline_config'"
    );

    const defaultConfig: DevPipelineConfig = {
      cron_hour: 19,
      cron_minute: 0,
      auto_run_enabled: true,
      report_group_name: 'MTI Aplikasi & Pelaporan',
      report_group_id: '',
      approver_emails: ['dewifebriani@gmail.com'],
    };

    const config: DevPipelineConfig = {
      ...defaultConfig,
      ...(row?.value || {}),
    };

    // Optionally fetch available groups from WatZap to make it easy for admin to select
    const { searchParams } = new URL(request.url);
    let groups: Array<{ groupId: string; name: string }> = [];

    if (searchParams.get('fetch_groups') === 'true') {
      try {
        const groupsRes = await whatsappService.getGroups();
        if (groupsRes.success) {
          groups = groupsRes.groups;
        }
      } catch (e) {
        console.warn('[DevTickets Config] Error getting groups:', e);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        config,
        groups,
      },
    });
  } catch (error: any) {
    console.error('[DevTickets Config GET] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}

export async function POST(request: NextRequest) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const body = await request.json();
    const {
      cron_hour = 19,
      cron_minute = 0,
      auto_run_enabled = true,
      report_group_name = 'MTI Aplikasi & Pelaporan',
      report_group_id = '',
      approver_emails = ['dewifebriani@gmail.com'],
    } = body;

    const newConfig: DevPipelineConfig = {
      cron_hour: Number(cron_hour),
      cron_minute: Number(cron_minute),
      auto_run_enabled: Boolean(auto_run_enabled),
      report_group_name: String(report_group_name).trim(),
      report_group_id: String(report_group_id).trim(),
      approver_emails: Array.isArray(approver_emails) ? approver_emails : ['dewifebriani@gmail.com'],
    };

    await query(
      `INSERT INTO system_settings (key, value, updated_at)
       VALUES ('dev_pipeline_config', $1, NOW())
       ON CONFLICT (key) DO UPDATE
       SET value = EXCLUDED.value, updated_at = NOW()`,
      [JSON.stringify(newConfig)]
    );

    return NextResponse.json({
      success: true,
      message: 'Konfigurasi Autonomous AI Pipeline berhasil disimpan.',
      data: newConfig,
    });
  } catch (error: any) {
    console.error('[DevTickets Config POST] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}
