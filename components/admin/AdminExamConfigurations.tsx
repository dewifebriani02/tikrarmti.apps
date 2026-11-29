'use client';

import React, { useState, useEffect } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { toast } from 'sonner';
import { Loader2, Save, Settings, Clock } from 'lucide-react';

interface ExamConfig {
  id?: string;
  max_attempts: number;
  passing_score: number;
  duration_minutes: number;
  enable_timer?: boolean;
  package_a_questions: number;
  package_b_questions: number;
  questions_per_attempt: number;
  shuffle_questions: boolean;
  is_active: boolean;
}

export function AdminExamConfigurations() {
  const [config, setConfig] = useState<ExamConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    fetchConfig();
  }, []);

  const fetchConfig = async () => {
    try {
      const res = await fetch('/api/admin/exams/config');
      const data = await res.json();
      if (data.success && data.data) {
        const pkgA = Number(data.data.package_a_questions ?? 50);
        const pkgB = Number(data.data.package_b_questions ?? 50);
        setConfig({
          ...data.data,
          enable_timer: data.data.enable_timer !== false,
          package_a_questions: pkgA,
          package_b_questions: pkgB,
          questions_per_attempt: pkgA + pkgB || Number(data.data.questions_per_attempt ?? 100),
        });
      } else {
        // Default config
        setConfig({
          max_attempts: 3,
          passing_score: 80,
          duration_minutes: 300,
          enable_timer: true,
          package_a_questions: 50,
          package_b_questions: 50,
          questions_per_attempt: 100,
          shuffle_questions: true,
          is_active: true
        });
      }
    } catch (err) {
      console.error('Failed to fetch config', err);
      toast.error('Gagal mengambil pengaturan ujian');
    } finally {
      setIsLoading(false);
    }
  };

  const handlePackageAChange = (val: number) => {
    if (!config) return;
    const pkgA = Math.max(0, val);
    const pkgB = Math.max(0, config.package_b_questions ?? 50);
    setConfig({
      ...config,
      package_a_questions: pkgA,
      questions_per_attempt: pkgA + pkgB
    });
  };

  const handlePackageBChange = (val: number) => {
    if (!config) return;
    const pkgA = Math.max(0, config.package_a_questions ?? 50);
    const pkgB = Math.max(0, val);
    setConfig({
      ...config,
      package_b_questions: pkgB,
      questions_per_attempt: pkgA + pkgB
    });
  };

  const handleSave = async () => {
    if (!config) return;
    
    setIsSaving(true);
    try {
      const payload = {
        ...config,
        enable_timer: config.enable_timer !== false,
        questions_per_attempt: (config.package_a_questions || 0) + (config.package_b_questions || 0)
      };
      const res = await fetch('/api/admin/exams/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (data.success) {
        toast.success('Pengaturan ujian berhasil disimpan');
        const pkgA = Number(data.data.package_a_questions ?? 50);
        const pkgB = Number(data.data.package_b_questions ?? 50);
        setConfig({
          ...data.data,
          enable_timer: data.data.enable_timer !== false,
          package_a_questions: pkgA,
          package_b_questions: pkgB,
          questions_per_attempt: pkgA + pkgB
        });
      } else {
        toast.error(data.error || 'Gagal menyimpan pengaturan');
      }
    } catch (err) {
      console.error('Failed to save config', err);
      toast.error('Terjadi kesalahan saat menyimpan');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-green-900" />
      </div>
    );
  }

  if (!config) return null;

  const totalFullJuzQuestions = (config.package_a_questions || 0) + (config.package_b_questions || 0);

  return (
    <div className="space-y-6">
      <Card className="rounded-3xl border-gray-100 bg-white shadow-xl">
        <CardContent className="p-8 space-y-6">
          <div className="flex items-center gap-3 border-b border-gray-100 pb-4">
            <div className="p-2.5 rounded-2xl bg-green-50 text-green-800">
              <Settings className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-gray-900">Pengaturan Parameter Ujian Tertulis</h2>
              <p className="text-xs text-gray-500">Konfigurasi batas kelulusan, timer waktu, kuota soal per paket, dan distribusi acak.</p>
            </div>
          </div>

          {/* Quota Setting Card */}
          <div className="p-5 rounded-2xl bg-gradient-to-br from-emerald-50/80 via-teal-50/50 to-green-50/80 border border-emerald-200/80 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-black text-emerald-950 flex items-center gap-2">
                  <span>Distribusi Kuota Soal MCQ per Paket</span>
                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-emerald-600 text-white">
                    Sistem 2 Paket
                  </span>
                </h3>
                <p className="text-xs text-emerald-800 mt-0.5">
                  Ujian 1/2 Juz (Paket A) hanya mengambil soal Paket A. Ujian 1 Juz penuh mengambil gabungan Paket A + Paket B.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-emerald-950">Kuota Paket A (Halaman Depan)</Label>
                <Input
                  type="number"
                  min={0}
                  max={200}
                  value={config.package_a_questions}
                  onChange={e => handlePackageAChange(parseInt(e.target.value) || 0)}
                  className="rounded-xl bg-white border-emerald-300 focus:border-green-600 focus:ring-green-600 font-bold"
                />
                <p className="text-[11px] text-emerald-800">Default: 50 soal Paket A.</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-emerald-950">Kuota Paket B (Halaman Belakang)</Label>
                <Input
                  type="number"
                  min={0}
                  max={200}
                  value={config.package_b_questions}
                  onChange={e => handlePackageBChange(parseInt(e.target.value) || 0)}
                  className="rounded-xl bg-white border-emerald-300 focus:border-green-600 focus:ring-green-600 font-bold"
                />
                <p className="text-[11px] text-emerald-800">Default: 50 soal Paket B.</p>
              </div>

              <div className="space-y-1.5">
                <Label className="text-xs font-bold text-emerald-950">Total Maks. (1 Juz Penuh)</Label>
                <Input
                  type="number"
                  value={totalFullJuzQuestions}
                  disabled
                  className="rounded-xl bg-emerald-100/80 border-emerald-300 text-emerald-950 font-black cursor-not-allowed"
                />
                <p className="text-[11px] text-emerald-800">
                  Otomatis: {config.package_a_questions} A + {config.package_b_questions} B = {totalFullJuzQuestions} soal.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="space-y-2">
              <Label className="text-sm font-bold text-gray-700">Maksimal Percobaan</Label>
              <Input 
                type="number" 
                min={1}
                value={config.max_attempts}
                onChange={e => setConfig({ ...config, max_attempts: parseInt(e.target.value) || 1 })}
                className="rounded-xl border-gray-200 focus:border-green-600 focus:ring-green-600"
              />
              <p className="text-xs text-gray-500">Batas maksimal mengulang ujian seleksi sebelum diturunkan juznya.</p>
            </div>

            <div className="space-y-2">
              <Label className="text-sm font-bold text-gray-700">Nilai Kelulusan (Passing Score)</Label>
              <Input 
                type="number" 
                min={0}
                max={100}
                value={config.passing_score}
                onChange={e => setConfig({ ...config, passing_score: parseInt(e.target.value) || 0 })}
                className="rounded-xl border-gray-200 focus:border-green-600 focus:ring-green-600"
              />
              <p className="text-xs text-gray-500">Batas nilai minimum kelulusan ujian tertulis (misal: 80).</p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-bold text-gray-700">Durasi Ujian (Menit)</Label>
                <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${config.enable_timer !== false ? 'bg-emerald-100 text-emerald-800' : 'bg-gray-100 text-gray-500'}`}>
                  {config.enable_timer !== false ? 'Timer Aktif' : 'Timer Nonaktif'}
                </span>
              </div>
              <Input 
                type="number" 
                min={1}
                disabled={config.enable_timer === false}
                value={config.duration_minutes}
                onChange={e => setConfig({ ...config, duration_minutes: parseInt(e.target.value) || 1 })}
                className="rounded-xl border-gray-200 focus:border-green-600 focus:ring-green-600 disabled:opacity-50 disabled:bg-gray-50"
              />
              <p className="text-xs text-gray-500">
                {config.enable_timer !== false
                  ? `Maksimal pengerjaan: ${config.duration_minutes} menit (${(config.duration_minutes / 60).toFixed(1)} jam).`
                  : 'Timer dinonaktifkan (peserta dapat mengerjakan tanpa batas waktu).'}
              </p>
            </div>
          </div>

          {/* Toggle Timer Aktif / Nonaktif */}
          <div className="pt-4 border-t border-gray-100 flex items-center justify-between p-4 rounded-2xl bg-amber-50/60 border border-amber-200/80">
            <div className="space-y-1">
              <Label className="text-sm font-bold text-amber-950 flex items-center gap-2">
                <Clock className="w-4 h-4 text-amber-600" />
                <span>Aktifkan Batas Waktu / Countdown Timer</span>
              </Label>
              <p className="text-xs text-amber-800">
                Jika diaktifkan, countdown timer akan berjalan mundur dan otomatis men-submit ujian saat waktu habis. Jika dinonaktifkan, timer ditiadakan sehingga thalibah bebas mengerjakan tanpa batasan waktu.
              </p>
            </div>
            <Checkbox 
              checked={config.enable_timer !== false}
              onCheckedChange={v => setConfig({ ...config, enable_timer: !!v })}
              className="w-5 h-5"
            />
          </div>

          <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
            <div className="space-y-1">
              <Label className="text-sm font-bold text-gray-700">Acak Soal (Shuffle Proporsional per Bagian)</Label>
              <p className="text-xs text-gray-500">Mengacak dan mendistribusikan soal secara merata dari tiap bagian/kategori pada masing-masing paket.</p>
            </div>
            <Checkbox 
              checked={config.shuffle_questions}
              onCheckedChange={v => setConfig({ ...config, shuffle_questions: !!v })}
            />
          </div>

          <div className="pt-6 flex justify-end">
            <Button
              onClick={handleSave}
              disabled={isSaving}
              className="rounded-xl px-8 bg-green-900 hover:bg-green-800 text-white font-bold h-12"
            >
              {isSaving ? <Loader2 className="w-5 h-5 animate-spin mr-2" /> : <Save className="w-5 h-5 mr-2" />}
              Simpan Pengaturan
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
