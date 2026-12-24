-- =============================================================================
-- Migration: 20261224_mti_9_fitur_updates.sql
-- Purpose: Schema support for List Terbaru 24 Dec (9 MTI Features):
--   #1 & #2: Post-exam alumni batch continuation decisions (lanjut vs cuti)
--   #3     : MTI Academic Calendar & Weekly Curriculum Settings
--   #4 & #5: Kader Mu'allimah group flag on users
--   #6     : Admin override for Alumni without Juz 30 completion
--   #8 & #9: Hierarchical Juz teaching eligibility (computed from existing tables)
-- =============================================================================

-- 1. User flags for Kader Mu'allimah (#4) & Admin Pra-Tikrar Override (#6)
ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS is_kader_muallimah BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.users
  ADD COLUMN IF NOT EXISTS admin_allow_tikrar_without_juz30 BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX IF NOT EXISTS idx_users_is_kader_muallimah
  ON public.users (is_kader_muallimah)
  WHERE is_kader_muallimah = TRUE;

-- 2. Post-exam alumni continuation & admin override columns on pendaftaran_tikrar_tahfidz
ALTER TABLE public.pendaftaran_tikrar_tahfidz
  ADD COLUMN IF NOT EXISTS alumni_post_exam_lanjut BOOLEAN NOT NULL DEFAULT FALSE;

ALTER TABLE public.pendaftaran_tikrar_tahfidz
  ADD COLUMN IF NOT EXISTS admin_class_override TEXT NULL;

-- 3. Post-exam alumni decision table (#1 & #2)
CREATE TABLE IF NOT EXISTS public.alumni_batch_decisions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  source_batch_id UUID NULL REFERENCES public.batches(id) ON DELETE SET NULL,
  target_batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  exam_attempt_id UUID NULL,
  decision TEXT NOT NULL CHECK (decision IN ('lanjut', 'cuti')),
  chosen_program TEXT NULL CHECK (chosen_program IN ('tikrar_tahfidz', 'pra_tikrar')),
  chosen_juz TEXT NULL,
  notes TEXT NULL,
  decided_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, target_batch_id)
);

CREATE INDEX IF NOT EXISTS idx_alumni_batch_decisions_user
  ON public.alumni_batch_decisions (user_id, target_batch_id);

CREATE INDEX IF NOT EXISTS idx_alumni_batch_decisions_target_batch
  ON public.alumni_batch_decisions (target_batch_id, decision);

-- 4. MTI Weekly Curriculum table (#3)
CREATE TABLE IF NOT EXISTS public.mti_curriculum_weeks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NOT NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  week_number INTEGER NOT NULL CHECK (week_number >= 1 AND week_number <= 30),
  title TEXT NOT NULL,
  phase TEXT NOT NULL DEFAULT 'ziyadah'
    CHECK (phase IN ('persiapan', 'tashih', 'ziyadah', 'murojaah', 'ujian', 'libur', 'kelulusan')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  target_hafalan TEXT NULL,
  materi_fokus TEXT NULL,
  notes TEXT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (batch_id, week_number)
);

CREATE INDEX IF NOT EXISTS idx_mti_curriculum_weeks_batch
  ON public.mti_curriculum_weeks (batch_id, week_number);

-- 5. MTI Calendar Events table (#3)
CREATE TABLE IF NOT EXISTS public.mti_calendar_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  batch_id UUID NULL REFERENCES public.batches(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NULL,
  event_type TEXT NOT NULL DEFAULT 'kbm'
    CHECK (event_type IN ('kbm', 'ujian', 'libur', 'infaq', 'pendaftaran', 'daftar_ulang', 'wisuda', 'kajian', 'lainnya')),
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  start_time TEXT NULL,
  end_time TEXT NULL,
  target_juz TEXT NULL,
  is_published BOOLEAN NOT NULL DEFAULT TRUE,
  created_by UUID NULL REFERENCES public.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mti_calendar_events_dates
  ON public.mti_calendar_events (start_date, end_date);

CREATE INDEX IF NOT EXISTS idx_mti_calendar_events_batch
  ON public.mti_calendar_events (batch_id);
