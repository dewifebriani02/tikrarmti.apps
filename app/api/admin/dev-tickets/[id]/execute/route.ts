import { withAhad } from '@/lib/utils/day-name';
import { requireAdmin, getAuthorizationContext } from '@/lib/rbac';
import { ApiResponses } from '@/lib/api-responses';
import { NextRequest, NextResponse } from 'next/server';
import { query, queryOne } from '@/lib/db';
import { DevTicketType, DevPipelineConfig } from '@/components/admin/dev-tickets/types';
import { whatsappService } from '@/lib/services/whatsapp';

export const dynamic = 'force-dynamic';

interface RouteContext {
  params: { id: string };
}

function formatGroupReport(ticket: DevTicketType, summary: string, filesChanged?: string, commitHash?: string) {
  const dateStr = withAhad(new Date().toLocaleDateString('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }));

  return `*Laporan Deployment & Rilis Fitur MTI* 🚀
━━━━━━━━━━━━━━━━━━━━
📅 *Waktu:* ${dateStr} WIB
🎫 *No. Tiket:* #${ticket.ticket_number}
📌 *Judul:* *${ticket.title}*
🏷️ *Modul:* ${ticket.module}
⚡ *Prioritas:* ${ticket.priority.toUpperCase()}

📝 *Ringkasan Pengerjaan:*
${summary.trim()}

${filesChanged ? `📂 *File Perubahan:*\n${filesChanged.trim()}\n` : ''}${commitHash ? `🔖 *Commit Hash:* \`${commitHash}\`\n` : ''}${ticket.reporter_name ? `👤 *Pelapor Terkait:* ${ticket.reporter_name}\n` : ''}
✅ *Status:* BERHASIL DIRILIS KE PRODUCTION (markaztikrar.id)
━━━━━━━━━━━━━━━━━━━━
_Markaz Tikrar Indonesia • Automated AI Deployment Pipeline_`;
}

/**
 * POST /api/admin/dev-tickets/[id]/execute
 * Actions:
 * - 'start': marks ticket as in_progress
 * - 'release': marks ticket as released, updates summary/files/commit, sends WA group report, optionally sends reporter WA
 * - 'send_reporter_chat': send direct WA to reporter
 * - 'send_group_report': manually trigger or retry sending group report
 */
export async function POST(request: NextRequest, { params }: RouteContext) {
  try {
    const authError = await requireAdmin();
    if (authError) return authError;

    const ticketId = params.id;
    const body = await request.json();
    const { action = 'release' } = body;

    const ticket = await queryOne<DevTicketType>(
      'SELECT * FROM admin_dev_tickets WHERE id = $1',
      [ticketId]
    );

    if (!ticket) {
      return ApiResponses.notFound('Tiket tidak ditemukan');
    }

    // Get pipeline configuration
    const configRow = await queryOne(
      "SELECT value FROM system_settings WHERE key = 'dev_pipeline_config'"
    );
    const config: DevPipelineConfig = configRow?.value || {
      cron_hour: 19,
      cron_minute: 0,
      auto_run_enabled: true,
      report_group_name: 'MTI Aplikasi & Pelaporan',
      report_group_id: '',
      approver_emails: ['dewifebriani@gmail.com'],
    };

    if (action === 'start') {
      const updated = await queryOne<DevTicketType>(
        `UPDATE admin_dev_tickets
         SET status = 'in_progress',
             execution_started_at = NOW(),
             updated_at = NOW()
         WHERE id = $1
         RETURNING *`,
        [ticketId]
      );
      return NextResponse.json({
        success: true,
        message: `Tiket #${ticket.ticket_number} kini dalam status IN_PROGRESS.`,
        data: updated,
      });
    }

    if (action === 'send_reporter_chat') {
      const draft = (body.reporter_chat_draft || ticket.reporter_chat_draft || '').trim();
      const phone = (body.reporter_wa || ticket.reporter_wa || '').trim();

      if (!phone) {
        return ApiResponses.badRequest('Nomor WhatsApp pelapor belum diisi');
      }
      if (!draft) {
        return ApiResponses.badRequest('Draft pesan WhatsApp pelapor masih kosong');
      }

      const waRes = await whatsappService.sendTextMessage(phone, draft, {
        sourceTag: 'dev_ticket_reporter',
        recipientName: ticket.reporter_name || 'Pelapor MTI',
      });

      if (!waRes.success) {
        await query(
          `UPDATE admin_dev_tickets
           SET reporter_chat_status = 'failed',
               updated_at = NOW()
           WHERE id = $1`,
          [ticketId]
        );
        return ApiResponses.badRequest(waRes.error || 'Gagal mengirim pesan WhatsApp ke pelapor');
      }

      const updated = await queryOne<DevTicketType>(
        `UPDATE admin_dev_tickets
         SET reporter_chat_sent_at = NOW(),
             reporter_chat_status = 'sent',
             reporter_chat_draft = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [draft, ticketId]
      );

      return NextResponse.json({
        success: true,
        message: `Pesan WhatsApp berhasil dikirim ke pelapor (${phone}).`,
        data: updated,
      });
    }

    if (action === 'send_group_report') {
      const summary = (body.summary || ticket.execution_summary || ticket.title).trim();
      const files = body.files_changed || ticket.execution_files_changed;
      const commit = body.commit_hash || ticket.git_commit_hash;
      const groupMsg = formatGroupReport(ticket, summary, files, commit);

      let targetGroupId = config.report_group_id?.trim();

      // If group ID is not set in config, search for it dynamically by name
      if (!targetGroupId) {
        const groupsRes = await whatsappService.getGroups();
        if (groupsRes.success && groupsRes.groups.length > 0) {
          const matched = groupsRes.groups.find(
            (g) =>
              g.name.toLowerCase().includes('aplikasi') &&
              g.name.toLowerCase().includes('pelaporan')
          ) || groupsRes.groups.find((g) => g.name.toLowerCase().includes('aplikasi'));
          if (matched) {
            targetGroupId = matched.groupId;
          }
        }
      }

      if (!targetGroupId) {
        return ApiResponses.badRequest(
          'Group ID WhatsApp untuk "MTI Aplikasi & Pelaporan" belum ditemukan. Silakan atur Group ID pada Pengaturan Pipeline Tiket.'
        );
      }

      const sendRes = await whatsappService.sendGroupMessage(targetGroupId, groupMsg, {
        sourceTag: 'dev_ticket_group_report',
        recipientName: config.report_group_name || 'MTI Aplikasi & Pelaporan',
      });

      if (!sendRes.success) {
        await query(
          `UPDATE admin_dev_tickets
           SET wa_group_report_status = 'failed',
               updated_at = NOW()
           WHERE id = $1`,
          [ticketId]
        );
        return ApiResponses.badRequest(sendRes.error || 'Gagal mengirim laporan ke grup WhatsApp');
      }

      const updated = await queryOne<DevTicketType>(
        `UPDATE admin_dev_tickets
         SET wa_group_reported_at = NOW(),
             wa_group_report_status = 'sent',
             wa_group_message_id = $1,
             updated_at = NOW()
         WHERE id = $2
         RETURNING *`,
        [sendRes.messageId || null, ticketId]
      );

      return NextResponse.json({
        success: true,
        message: 'Laporan rilis berhasil dikirim ke grup WhatsApp MTI Aplikasi & Pelaporan!',
        data: updated,
      });
    }

    if (action === 'release') {
      const summary = (body.summary || ticket.expected_output || ticket.title).trim();
      const filesChanged = body.files_changed || ticket.execution_files_changed || null;
      const commitHash = body.commit_hash || ticket.git_commit_hash || null;
      const sendWaGroup = body.send_wa_group ?? true;
      const sendReporterChat = body.send_reporter_chat ?? false;

      let waGroupStatus: 'pending' | 'sent' | 'failed' | null = null;
      let waGroupMsgId: string | null = null;

      if (sendWaGroup) {
        let targetGroupId = config.report_group_id?.trim();
        if (!targetGroupId) {
          const groupsRes = await whatsappService.getGroups();
          if (groupsRes.success && groupsRes.groups.length > 0) {
            const matched = groupsRes.groups.find(
              (g) =>
                g.name.toLowerCase().includes('aplikasi') &&
                g.name.toLowerCase().includes('pelaporan')
            ) || groupsRes.groups.find((g) => g.name.toLowerCase().includes('aplikasi'));
            if (matched) {
              targetGroupId = matched.groupId;
            }
          }
        }

        if (targetGroupId) {
          const groupMsg = formatGroupReport(ticket, summary, filesChanged, commitHash);
          const sendRes = await whatsappService.sendGroupMessage(targetGroupId, groupMsg, {
            sourceTag: 'dev_ticket_group_report',
            recipientName: config.report_group_name || 'MTI Aplikasi & Pelaporan',
          });

          if (sendRes.success) {
            waGroupStatus = 'sent';
            waGroupMsgId = sendRes.messageId || null;
          } else {
            console.warn('[DevTickets Release] Send WA group warning:', sendRes.error);
            waGroupStatus = 'failed';
          }
        } else {
          console.warn('[DevTickets Release] No group ID found for MTI Aplikasi & Pelaporan');
        }
      }

      let reporterChatStatus = ticket.reporter_chat_status;
      let reporterChatSentAt = ticket.reporter_chat_sent_at;

      if (sendReporterChat && ticket.reporter_wa && ticket.reporter_chat_draft) {
        const waRes = await whatsappService.sendTextMessage(ticket.reporter_wa, ticket.reporter_chat_draft, {
          sourceTag: 'dev_ticket_reporter',
          recipientName: ticket.reporter_name || 'Pelapor MTI',
        });
        if (waRes.success) {
          reporterChatStatus = 'sent';
          reporterChatSentAt = new Date().toISOString();
        } else {
          reporterChatStatus = 'failed';
        }
      }

      const updated = await queryOne<DevTicketType>(
        `UPDATE admin_dev_tickets
         SET status = 'released',
             execution_completed_at = NOW(),
             execution_summary = $1,
             execution_files_changed = $2,
             git_commit_hash = $3,
             wa_group_reported_at = CASE WHEN $4 = 'sent' THEN NOW() ELSE wa_group_reported_at END,
             wa_group_report_status = COALESCE($4, wa_group_report_status),
             wa_group_message_id = COALESCE($5, wa_group_message_id),
             reporter_chat_status = COALESCE($6, reporter_chat_status),
             reporter_chat_sent_at = CASE WHEN $6 = 'sent' THEN NOW() ELSE reporter_chat_sent_at END,
             updated_at = NOW()
         WHERE id = $7
         RETURNING *`,
        [
          summary,
          filesChanged,
          commitHash,
          waGroupStatus,
          waGroupMsgId,
          reporterChatStatus,
          ticketId,
        ]
      );

      return NextResponse.json({
        success: true,
        message: `Tiket #${ticket.ticket_number} berhasil ditandai RELEASED dan laporan diproses.`,
        data: updated,
      });
    }

    return ApiResponses.badRequest('Aksi tidak valid');
  } catch (error: any) {
    console.error('[DevTickets Execute] Error:', error);
    return ApiResponses.serverError(error.message || 'Internal server error');
  }
}
