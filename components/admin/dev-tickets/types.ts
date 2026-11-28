export interface DevTicketType {
  id: string;
  ticket_number: number;
  title: string;
  module: string;
  priority: 'urgent' | 'high' | 'normal' | 'low';
  
  // Kondisi Sekarang (As-Is)
  current_input?: string | null;
  current_process?: string | null;
  current_output?: string | null;
  
  // Kondisi yang Diharapkan (To-Be)
  expected_input?: string | null;
  expected_process?: string | null;
  expected_output?: string | null;
  
  // User Pelapor
  reporter_user_id?: string | null;
  reporter_name?: string | null;
  reporter_wa?: string | null;
  reporter_notes?: string | null;
  
  // Pembuat Tiket (Admin)
  created_by_user_id?: string | null;
  created_by_name?: string | null;
  
  // Approval
  status: 'draft' | 'pending_approval' | 'approved' | 'rejected' | 'in_progress' | 'testing' | 'released' | 'cancelled';
  approval_notes?: string | null;
  approved_by?: string | null;
  approved_at?: string | null;
  
  // Execution Log
  execution_started_at?: string | null;
  execution_completed_at?: string | null;
  execution_summary?: string | null;
  execution_files_changed?: string | null;
  git_commit_hash?: string | null;
  
  // Notifikasi Group
  wa_group_reported_at?: string | null;
  wa_group_message_id?: string | null;
  wa_group_report_status?: 'pending' | 'sent' | 'failed' | null;
  
  // Chat Japri
  reporter_chat_draft?: string | null;
  reporter_chat_sent_at?: string | null;
  reporter_chat_status?: 'pending' | 'sent' | 'failed' | 'skipped' | null;
  
  created_at: string;
  updated_at: string;
}

export interface DevPipelineConfig {
  cron_hour: number;
  cron_minute: number;
  auto_run_enabled: boolean;
  report_group_name: string;
  report_group_id: string;
  approver_emails: string[];
}
