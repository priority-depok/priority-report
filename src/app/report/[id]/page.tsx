import { notFound, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { AppShell } from '@/components/AppShell';
import { ReportClient } from './ReportClient';

export default async function ReportPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ section?: string }>;
}) {
  const { id } = await params;
  const { section } = await searchParams;
  const siswaId = Number(id);
  if (isNaN(siswaId)) notFound();

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profile } = await supabase
    .from('profiles')
    .select('nama, role')
    .eq('id', user.id)
    .single();

  const { data: siswa } = await supabase
    .from('siswa_list')
    .select('id, nama, program, kelas, kurikulum, email, tanggal_masuk, wali_kelas_id')
    .eq('id', siswaId)
    .single();

  if (!siswa) notFound();

  // Ambil nama wali kelas siswa (jika ada)
  let waliNama = profile?.nama || 'Wali Kelas';
  if (siswa.wali_kelas_id) {
    const { data: wali } = await supabase
      .from('profiles')
      .select('nama')
      .eq('id', siswa.wali_kelas_id)
      .maybeSingle();
    if (wali?.nama) waliNama = wali.nama;
  }

  // Tarik seluruh data Progress, Konsultasi, & Action Plan secara paralel
  const [
    { data: capaian },
    { data: tugas },
    { data: sikap },
    { data: catatan },
    { data: presensi },
    { data: riwayatTO },
    { data: sesi },
    { data: actionPlan },
    { data: materiUjian },
  ] = await Promise.all([
    supabase.from('siswa_capaian').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
    supabase.from('siswa_tugas').select('*').eq('id_siswa', siswaId).order('tanggal_akhir', { ascending: false }),
    supabase.from('siswa_sikap_aktif').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
    supabase.from('siswa_catatan').select('*').eq('id_siswa', siswaId).order('periode', { ascending: false }),
    supabase.from('siswa_presensi').select('*').eq('id_siswa', siswaId).order('tanggal', { ascending: false }),
    supabase.from('riwayat_to').select('*').eq('id_siswa', siswaId).order('tanggal_to', { ascending: false }),
    supabase
      .from('konsultasi_sesi')
      .select('id, tanggal_konsultasi, catatan_umum, status')
      .eq('siswa_id', siswaId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from('action_plans')
      .select('*')
      .eq('siswa_id', siswaId)
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase.from('materi_ujian_rows').select('id, nama_materi'),
  ]);

  const paketList = Array.from(new Set((riwayatTO || []).map((r) => r.paket_to)));

  const [{ data: soalList }, { data: pilihanRows }, { data: actionItems }] = await Promise.all([
    paketList.length
      ? supabase.from('soal_id').select('id, paket, subtes, subtes_akronim, materi').in('paket', paketList)
      : Promise.resolve({ data: [] }),
    sesi?.id
      ? supabase
          .from('konsultasi_pilihan')
          .select(`
            id, jalur, prioritas, catatan_pilihan,
            ptn_prodi (
              id, nama_prodi, jenjang,
              ptn_rows ( nama, akronim, logo_link, kota, provinsi ),
              rumpun_jurusan ( mapel_pendukung_snbp_merdeka, subtes_prioritas_snbt ),
              prodi_snbp_kuota ( peminat_2025, kuota_2026 ),
              prodi_snbt_kuota ( peminat_2021, peminat_2022, peminat_2023, peminat_2024, peminat_2025, kuota_2021, kuota_2022, kuota_2023, kuota_2024, kuota_2025, kuota_2026 ),
              prodi_snbt_skor ( pu, ppu, pbm, pk, lbi_saintek, lbi_soshum, lbe, pm, average )
            ),
            ptn_mandiri_rows ( *, ptn_rows ( nama, akronim, logo_link ) ),
            sekdin_prodi (
              id, nama_prodi, jenjang, jenis_formasi, lokasi_formasi,
              sekdin_rows ( nama, akronim, instansi, logo_link, seleksi_lanjutan ),
              prodi_skd_kuota_skor ( kuota_formasi, kuota_lanjutan, peserta, nilai_max, nilai_min )
            )
          `)
          .eq('sesi_id', sesi.id)
          .order('prioritas')
      : Promise.resolve({ data: [] }),
    actionPlan?.id
      ? supabase
          .from('action_plan_items')
          .select('*')
          .eq('action_plan_id', actionPlan.id)
          .order('bulan', { ascending: true })
          .order('minggu_ke', { ascending: true, nullsFirst: false })
          .order('urutan', { ascending: true })
      : Promise.resolve({ data: [] }),
  ]);

  const initialSection =
    section === 'report' || section === 'konsultasi' || section === 'action-plan'
      ? section
      : 'all';

  return (
    <AppShell
      userName={profile?.nama || user.email || 'Pengguna'}
      userRole={profile?.role || 'wali_kelas'}
    >
      <ReportClient
        initialSection={initialSection}
        siswa={siswa}
        waliNama={waliNama}
        capaian={capaian || []}
        tugas={tugas || []}
        sikap={sikap || []}
        catatan={catatan || []}
        presensi={presensi || []}
        riwayatTO={riwayatTO || []}
        soalList={soalList || []}
        konsultasiSesi={sesi || null}
        konsultasiPilihan={pilihanRows || []}
        materiUjian={materiUjian || []}
        actionPlan={actionPlan || null}
        actionItems={actionItems || []}
      />
    </AppShell>
  );
}