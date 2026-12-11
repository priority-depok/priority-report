'use client';

import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { UlasanModal } from '@/components/UlasanModal';
import {
  SnbtComparisonCharts,
  ScoreTargetComparisonChart,
} from './KonsultasiCharts';
import {
  Plus,
  Trash2,
  Save,
  BookOpen,
  CalendarCheck,
  CheckCircle2,
  Loader2,
  AlertCircle,
  LayoutGrid,
  Table as TableIcon,
  ChevronDown,
  ChevronUp,
  ArrowUpDown,
  MapPin,
  Award,
  FileText,
  Calendar,
} from 'lucide-react';

interface SiswaItem {
  id: number;
  nama: string;
  kelas: string | null;
  program: string | null;
  kurikulum: string | null;
}

interface SavedChoice {
  localId: string;
  jalur: 'snbp' | 'snbt' | 'mandiri' | 'sekdin';
  ptn_prodi_id?: string;
  mandiri_jalur_id?: string;
  sekdin_prodi_id?: string;
  catatan_pilihan: string;
  kampusNama: string;
  kampusFull: string;
  logoLink?: string | null;
  kota?: string | null;
  provinsi?: string | null;
  jenisPtn?: string | null;
  prodiNama: string;
  jenjang?: string;
  rumpunId?: string | null;
  jurusanNama?: string;
  justifikasi?: string | null;
  mapelMerdeka?: string[];
  mapelK13?: Record<string, string[]> | null;
  subtesPrioritas?: string[];
  portofolio?: string | null;
  kuota2026?: number | null;
  peminat2025?: number | null;
  snbtKuota?: any;
  snbtSkor?: any;
  mandiriDetail?: any;
  sekdinDetail?: any;
  sekdinInstansi?: any;
}

function calcKeketatan(kuota?: number | null, peminat?: number | null) {
  if (!kuota || !peminat || peminat === 0) return null;
  return Number(((kuota / peminat) * 100).toFixed(2));
}

function formatRp(n?: number | null) {
  if (!n) return '-';
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(n);
}

/** Logo Kampus tanpa blokir CORS/Hotlink + fallback inisial */
function CampusLogo({ src, label }: { src?: string | null; label: string }) {
  const [failed, setFailed] = useState(false);
  const initials = (label || '?').slice(0, 3).toUpperCase();

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] text-[0.6875rem] font-bold"
        style={{ backgroundColor: 'var(--brand-100)', color: 'var(--brand-600)' }}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={label}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-9 w-9 shrink-0 rounded-[10px] object-contain p-1"
      style={{ backgroundColor: '#F8FAFC' }}
    />
  );
}

export function KonsultasiClient({
  waliId,
  initialSiswaId,
  siswaList,
  ptnList,
  sekdinList,
  jadwalList,
  materiUjian,
}: {
  waliId: string;
  initialSiswaId: number | null;
  siswaList: SiswaItem[];
  ptnList: any[];
  sekdinList: any[];
  jadwalList: any[];
  materiUjian: { id: string; nama_materi: string }[];
}) {
  const supabase = createClient();

  // Client-side cache agar perpindahan kampus & sekdin instan tanpa query ulang
  type PtnCacheEntry = { prodis: any[]; mandiris: any[] };
  const ptnCacheRef = useRef(new Map<string, PtnCacheEntry>());
  const sekdinCacheRef = useRef(new Map<string, any[]>());

  const [selectedSiswaId, setSelectedSiswaId] = useState<number>(
    initialSiswaId || siswaList[0]?.id || 0
  );
  const [activeTab, setActiveTab] = useState<'snbp' | 'snbt' | 'mandiri' | 'rekap' | 'sekdin'>('snbp');
  const [viewMode, setViewMode] = useState<'table' | 'tiles'>('table');
  const [sortBy, setSortBy] = useState<'nama' | 'kuota' | 'peminat' | 'keketatan' | 'skor'>('nama');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});

  // Data siswa aktif
  const [loadingStudent, setLoadingStudent] = useState(false);
  const [lastUTBK, setLastUTBK] = useState<Record<string, number> | null>(null);
  const [lastUTBKPaket, setLastUTBKPaket] = useState<string>('');
  const [lastSKD, setLastSKD] = useState<Record<string, number> | null>(null);
  const [lastSKDPaket, setLastSKDPaket] = useState<string>('');

  const [sesiId, setSesiId] = useState<string | null>(null);
  const [catatanUmum, setCatatanUmum] = useState('');
  const [choices, setChoices] = useState<SavedChoice[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  // Selector Kampus & Prodi (On-Demand + Cached)
  const [loadingOptions, setLoadingOptions] = useState(false);
  const [selectedPtnId, setSelectedPtnId] = useState<string>('');
  const [ptnProdiOptions, setPtnProdiOptions] = useState<any[]>([]);
  const [selectedProdiId, setSelectedProdiId] = useState<string>('');
  const [mandiriOptions, setMandiriOptions] = useState<any[]>([]);
  const [selectedMandiriId, setSelectedMandiriId] = useState<string>('');

  const [selectedSekdinId, setSelectedSekdinId] = useState<string>('');
  const [sekdinProdiOptions, setSekdinProdiOptions] = useState<any[]>([]);
  const [selectedSekdinProdiId, setSelectedSekdinProdiId] = useState<string>('');

  // Modal Ulasan
  const [ulasanTarget, setUlasanTarget] = useState<{ id: string; name: string } | null>(null);

  const activeSiswa = useMemo(
    () => siswaList.find((s) => s.id === selectedSiswaId) || null,
    [siswaList, selectedSiswaId]
  );

  const materiMap = useMemo(
    () => new Map(materiUjian.map((m) => [m.id, m.nama_materi])),
    [materiUjian]
  );

  const activeJadwal = useMemo(() => {
    const key = activeTab === 'snbp' ? 'SNBP' : activeTab === 'snbt' ? 'SNBT' : activeTab === 'sekdin' ? 'SEKDIN' : null;
    if (!key) return null;
    return jadwalList.find((j) => j.jalur === key) || null;
  }, [jadwalList, activeTab]);

  function toggleExpand(id: string) {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  }

  function handleSort(col: 'nama' | 'kuota' | 'peminat' | 'keketatan' | 'skor') {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir(col === 'nama' ? 'asc' : 'desc');
    }
  }

  // 1. Load TO Terakhir & Konsultasi Tersimpan saat Siswa berubah
  useEffect(() => {
    if (!selectedSiswaId) return;
    setSaveMsg(null);
    setExpandedIds({});
    setLoadingStudent(true);

    let cancelled = false;

    async function loadStudentContext() {
      try {
        const [{ data: toRows }, { data: sesi }] = await Promise.all([
          supabase
            .from('riwayat_to')
            .select('jenis_to, paket_to, skor, tanggal_to')
            .eq('id_siswa', selectedSiswaId)
            .order('tanggal_to', { ascending: false }),
          supabase
            .from('konsultasi_sesi')
            .select('id, catatan_umum')
            .eq('siswa_id', selectedSiswaId)
            .order('updated_at', { ascending: false })
            .limit(1)
            .maybeSingle(),
        ]);

        if (cancelled) return;

        const utbk = (toRows || []).find((r) => r.jenis_to === 'UTBK' && r.skor);
        const skd = (toRows || []).find((r) => r.jenis_to === 'SKD' && r.skor);
        setLastUTBK((utbk?.skor as Record<string, number>) || null);
        setLastUTBKPaket(utbk?.paket_to || '');
        setLastSKD((skd?.skor as Record<string, number>) || null);
        setLastSKDPaket(skd?.paket_to || '');

        if (!sesi) {
          setSesiId(null);
          setCatatanUmum('');
          setChoices([]);
          return;
        }

        setSesiId(sesi.id);
        setCatatanUmum(sesi.catatan_umum || '');

        const { data: savedRows } = await supabase
          .from('konsultasi_pilihan')
          .select(`
            id, jalur, catatan_pilihan, ptn_prodi_id, mandiri_jalur_id, sekdin_prodi_id,
            ptn_prodi (
              id, nama_prodi, jenjang,
              ptn_rows ( nama, akronim, logo_link, kota, provinsi, jenis_ptn ),
              rumpun_jurusan ( id, jurusan, justifikasi, mapel_pendukung_snbp_merdeka, mapel_pendukung_snbp_k13, subtes_prioritas_snbt ),
              prodi_snbp_kuota ( portofolio, peminat_2025, kuota_2026 ),
              prodi_snbt_kuota ( portofolio, peminat_2021, peminat_2022, peminat_2023, peminat_2024, peminat_2025, kuota_2021, kuota_2022, kuota_2023, kuota_2024, kuota_2025, kuota_2026 ),
              prodi_snbt_skor ( pu, ppu, pbm, pk, lbi_saintek, lbi_soshum, lbe, pm, average )
            ),
            ptn_mandiri_rows ( *, ptn_rows ( nama, akronim, logo_link, kota, provinsi, jenis_ptn ) ),
            sekdin_prodi (
              id, nama_prodi, jenjang, jenis_formasi, lokasi_formasi, catatan_khusus,
              sekdin_rows ( nama, akronim, instansi, logo_link, persyaratan, seleksi_lanjutan ),
              prodi_skd_kuota_skor ( kuota_formasi, kuota_lanjutan, peserta, nilai_max, nilai_min )
            )
          `)
          .eq('sesi_id', sesi.id)
          .order('prioritas');

        if (cancelled) return;

        const hydrated: SavedChoice[] = (savedRows || []).map((row: any) => {
          if (row.jalur === 'mandiri' && row.ptn_mandiri_rows) {
            const m = row.ptn_mandiri_rows;
            return {
              localId: row.id,
              jalur: 'mandiri',
              mandiri_jalur_id: m.id,
              catatan_pilihan: row.catatan_pilihan || '',
              kampusNama: m.ptn_rows?.akronim || m.ptn_rows?.nama || '-',
              kampusFull: m.ptn_rows?.nama || '-',
              logoLink: m.ptn_rows?.logo_link || null,
              kota: m.ptn_rows?.kota || null,
              provinsi: m.ptn_rows?.provinsi || null,
              jenisPtn: m.ptn_rows?.jenis_ptn || null,
              prodiNama: m.nama_jalur,
              mandiriDetail: m,
            };
          }
          if (row.jalur === 'sekdin' && row.sekdin_prodi) {
            const sp = row.sekdin_prodi;
            return {
              localId: row.id,
              jalur: 'sekdin',
              sekdin_prodi_id: sp.id,
              catatan_pilihan: row.catatan_pilihan || '',
              kampusNama: sp.sekdin_rows?.akronim || sp.sekdin_rows?.nama || '-',
              kampusFull: sp.sekdin_rows?.nama || '-',
              logoLink: sp.sekdin_rows?.logo_link || null,
              kota: sp.lokasi_formasi || null,
              prodiNama: sp.nama_prodi,
              jenjang: sp.jenjang,
              sekdinDetail: {
                ...sp,
                kuotaSkor: Array.isArray(sp.prodi_skd_kuota_skor)
                  ? sp.prodi_skd_kuota_skor[0]
                  : sp.prodi_skd_kuota_skor,
              },
              sekdinInstansi: sp.sekdin_rows,
            };
          }
          const p = row.ptn_prodi;
          const rj = p?.rumpun_jurusan;
          const snbpK = Array.isArray(p?.prodi_snbp_kuota)
            ? p.prodi_snbp_kuota[0]
            : p?.prodi_snbp_kuota;
          const snbtK = Array.isArray(p?.prodi_snbt_kuota)
            ? p.prodi_snbt_kuota[0]
            : p?.prodi_snbt_kuota;
          const snbtS = Array.isArray(p?.prodi_snbt_skor)
            ? p.prodi_snbt_skor[0]
            : p?.prodi_snbt_skor;
          return {
            localId: row.id,
            jalur: row.jalur,
            ptn_prodi_id: p?.id,
            catatan_pilihan: row.catatan_pilihan || '',
            kampusNama: p?.ptn_rows?.akronim || p?.ptn_rows?.nama || '-',
            kampusFull: p?.ptn_rows?.nama || '-',
            logoLink: p?.ptn_rows?.logo_link || null,
            kota: p?.ptn_rows?.kota || null,
            provinsi: p?.ptn_rows?.provinsi || null,
            jenisPtn: p?.ptn_rows?.jenis_ptn || null,
            prodiNama: p?.nama_prodi || '-',
            jenjang: p?.jenjang,
            rumpunId: rj?.id || null,
            jurusanNama: rj?.jurusan || p?.nama_prodi,
            justifikasi: rj?.justifikasi || null,
            mapelMerdeka: Array.isArray(rj?.mapel_pendukung_snbp_merdeka)
              ? rj.mapel_pendukung_snbp_merdeka
              : [],
            mapelK13: rj?.mapel_pendukung_snbp_k13 || null,
            subtesPrioritas: Array.isArray(rj?.subtes_prioritas_snbt)
              ? rj.subtes_prioritas_snbt
              : [],
            portofolio: row.jalur === 'snbp' ? snbpK?.portofolio : snbtK?.portofolio,
            kuota2026: row.jalur === 'snbp' ? snbpK?.kuota_2026 : snbtK?.kuota_2026,
            peminat2025: row.jalur === 'snbp' ? snbpK?.peminat_2025 : snbtK?.peminat_2025,
            snbtKuota: snbtK,
            snbtSkor: snbtS,
          };
        });

        setChoices(hydrated);
      } finally {
        if (!cancelled) setLoadingStudent(false);
      }
    }

    loadStudentContext();
    return () => {
      cancelled = true;
    };
  }, [selectedSiswaId]);

  // 2. Load Prodi / Mandiri saat PTN dipilih (dengan Client-Side Cache)
  useEffect(() => {
    if (!selectedPtnId) {
      setPtnProdiOptions([]);
      setMandiriOptions([]);
      return;
    }

    const cached = ptnCacheRef.current.get(selectedPtnId);
    if (cached) {
      setPtnProdiOptions(cached.prodis);
      setMandiriOptions(cached.mandiris);
      setSelectedProdiId('');
      setSelectedMandiriId('');
      return;
    }

    let cancelled = false;
    setLoadingOptions(true);

    async function loadPtnData() {
      try {
        const [{ data: prodis }, { data: mandiris }] = await Promise.all([
          supabase
            .from('ptn_prodi')
            .select(`
              id, nama_prodi, jenjang,
              rumpun_jurusan ( id, jurusan, justifikasi, mapel_pendukung_snbp_merdeka, mapel_pendukung_snbp_k13, subtes_prioritas_snbt ),
              prodi_snbp_kuota ( portofolio, peminat_2025, kuota_2026 ),
              prodi_snbt_kuota ( portofolio, peminat_2021, peminat_2022, peminat_2023, peminat_2024, peminat_2025, kuota_2021, kuota_2022, kuota_2023, kuota_2024, kuota_2025, kuota_2026 ),
              prodi_snbt_skor ( pu, ppu, pbm, pk, lbi_saintek, lbi_soshum, lbe, pm, average )
            `)
            .eq('kampus_id', selectedPtnId)
            .order('nama_prodi'),
          supabase
            .from('ptn_mandiri_rows')
            .select('*')
            .eq('kampus_id', selectedPtnId)
            .order('nama_jalur'),
        ]);

        if (cancelled) return;
        const pList = prodis || [];
        const mList = mandiris || [];
        ptnCacheRef.current.set(selectedPtnId, { prodis: pList, mandiris: mList });
        setPtnProdiOptions(pList);
        setMandiriOptions(mList);
        setSelectedProdiId('');
        setSelectedMandiriId('');
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    }

    loadPtnData();
    return () => {
      cancelled = true;
    };
  }, [selectedPtnId]);

  // 3. Load Prodi Sekdin saat Instansi dipilih (dengan Client-Side Cache)
  useEffect(() => {
    if (!selectedSekdinId) {
      setSekdinProdiOptions([]);
      return;
    }

    const cached = sekdinCacheRef.current.get(selectedSekdinId);
    if (cached) {
      setSekdinProdiOptions(cached);
      setSelectedSekdinProdiId('');
      return;
    }

    let cancelled = false;
    setLoadingOptions(true);

    async function loadSekdinProdi() {
      try {
        const { data } = await supabase
          .from('sekdin_prodi')
          .select('*, prodi_skd_kuota_skor(*)')
          .eq('kampus_id', selectedSekdinId)
          .order('nama_prodi');

        if (cancelled) return;
        const list = data || [];
        sekdinCacheRef.current.set(selectedSekdinId, list);
        setSekdinProdiOptions(list);
        setSelectedSekdinProdiId('');
      } finally {
        if (!cancelled) setLoadingOptions(false);
      }
    }

    loadSekdinProdi();
    return () => {
      cancelled = true;
    };
  }, [selectedSekdinId]);

  function handleAddChoice() {
    if (activeTab === 'snbp' || activeTab === 'snbt') {
      const p = ptnProdiOptions.find((x) => x.id === selectedProdiId);
      const kampus = ptnList.find((k) => k.id === selectedPtnId);
      if (!p || !kampus) return;

      const rj = p.rumpun_jurusan;
      const snbpK = Array.isArray(p.prodi_snbp_kuota)
        ? p.prodi_snbp_kuota[0]
        : p.prodi_snbp_kuota;
      const snbtK = Array.isArray(p.prodi_snbt_kuota)
        ? p.prodi_snbt_kuota[0]
        : p.prodi_snbt_kuota;
      const snbtS = Array.isArray(p.prodi_snbt_skor)
        ? p.prodi_snbt_skor[0]
        : p.prodi_snbt_skor;

      setChoices((prev) => [
        ...prev,
        {
          localId: `${activeTab}_${p.id}_${Date.now()}`,
          jalur: activeTab,
          ptn_prodi_id: p.id,
          catatan_pilihan: '',
          kampusNama: kampus.akronim || kampus.nama,
          kampusFull: kampus.nama,
          logoLink: kampus.logo_link || null,
          kota: kampus.kota || null,
          provinsi: kampus.provinsi || null,
          jenisPtn: kampus.jenis_ptn || null,
          prodiNama: p.nama_prodi,
          jenjang: p.jenjang,
          rumpunId: rj?.id || null,
          jurusanNama: rj?.jurusan || p.nama_prodi,
          justifikasi: rj?.justifikasi || null,
          mapelMerdeka: Array.isArray(rj?.mapel_pendukung_snbp_merdeka)
            ? rj.mapel_pendukung_snbp_merdeka
            : [],
          mapelK13: rj?.mapel_pendukung_snbp_k13 || null,
          subtesPrioritas: Array.isArray(rj?.subtes_prioritas_snbt)
            ? rj.subtes_prioritas_snbt
            : [],
          portofolio: activeTab === 'snbp' ? snbpK?.portofolio : snbtK?.portofolio,
          kuota2026: activeTab === 'snbp' ? snbpK?.kuota_2026 : snbtK?.kuota_2026,
          peminat2025: activeTab === 'snbp' ? snbpK?.peminat_2025 : snbtK?.peminat_2025,
          snbtKuota: snbtK,
          snbtSkor: snbtS,
        },
      ]);
    } else if (activeTab === 'mandiri') {
      const m = mandiriOptions.find((x) => x.id === selectedMandiriId);
      const kampus = ptnList.find((k) => k.id === selectedPtnId);
      if (!m || !kampus) return;

      setChoices((prev) => [
        ...prev,
        {
          localId: `mandiri_${m.id}_${Date.now()}`,
          jalur: 'mandiri',
          mandiri_jalur_id: m.id,
          catatan_pilihan: '',
          kampusNama: kampus.akronim || kampus.nama,
          kampusFull: kampus.nama,
          logoLink: kampus.logo_link || null,
          kota: kampus.kota || null,
          provinsi: kampus.provinsi || null,
          jenisPtn: kampus.jenis_ptn || null,
          prodiNama: m.nama_jalur,
          mandiriDetail: m,
        },
      ]);
    } else if (activeTab === 'sekdin') {
      const sp = sekdinProdiOptions.find((x) => x.id === selectedSekdinProdiId);
      const inst = sekdinList.find((k) => k.id === selectedSekdinId);
      if (!sp || !inst) return;

      const ks = Array.isArray(sp.prodi_skd_kuota_skor)
        ? sp.prodi_skd_kuota_skor[0]
        : sp.prodi_skd_kuota_skor;
      setChoices((prev) => [
        ...prev,
        {
          localId: `sekdin_${sp.id}_${Date.now()}`,
          jalur: 'sekdin',
          sekdin_prodi_id: sp.id,
          catatan_pilihan: '',
          kampusNama: inst.akronim || inst.nama,
          kampusFull: inst.nama,
          logoLink: inst.logo_link || null,
          kota: sp.lokasi_formasi || null,
          prodiNama: sp.nama_prodi,
          jenjang: sp.jenjang,
          sekdinDetail: { ...sp, kuotaSkor: ks },
          sekdinInstansi: inst,
        },
      ]);
    }
  }

  async function handleSaveKonsultasi() {
    if (!selectedSiswaId) return;
    setSaving(true);
    setSaveMsg(null);

    try {
      let currentSesiId = sesiId;
      if (currentSesiId) {
        await supabase
          .from('konsultasi_sesi')
          .update({
            catatan_umum: catatanUmum,
            status: 'final',
            updated_at: new Date().toISOString(),
          })
          .eq('id', currentSesiId);
        await supabase.from('konsultasi_pilihan').delete().eq('sesi_id', currentSesiId);
      } else {
        const { data: newSesi, error } = await supabase
          .from('konsultasi_sesi')
          .insert({
            siswa_id: selectedSiswaId,
            wali_kelas_id: waliId,
            catatan_umum: catatanUmum,
            status: 'final',
          })
          .select('id')
          .single();
        if (error || !newSesi) throw error;
        currentSesiId = newSesi.id;
        setSesiId(currentSesiId);
      }

      if (choices.length > 0) {
        const payload = choices.map((c, idx) => ({
          sesi_id: currentSesiId,
          siswa_id: selectedSiswaId,
          jalur: c.jalur,
          prioritas: idx + 1,
          ptn_prodi_id: c.ptn_prodi_id || null,
          mandiri_jalur_id: c.mandiri_jalur_id || null,
          sekdin_prodi_id: c.sekdin_prodi_id || null,
          catatan_pilihan: c.catatan_pilihan || null,
        }));
        const { error: pilErr } = await supabase.from('konsultasi_pilihan').insert(payload);
        if (pilErr) throw pilErr;
      }

      setSaveMsg('Hasil konsultasi berhasil disimpan ke data siswa!');
    } catch (err: any) {
      setSaveMsg(`Error: ${err?.message || 'Gagal menyimpan konsultasi.'}`);
    } finally {
      setSaving(false);
    }
  }

  const siswaAvgUTBK = lastUTBK?.rata_rata ?? lastUTBK?.average ?? null;
  const siswaTotalSKD = lastSKD?.total ?? lastSKD?.rata_rata ?? null;

  const sortChoices = (list: SavedChoice[]) => {
    const arr = [...list];
    const dir = sortDir === 'asc' ? 1 : -1;
    arr.sort((a, b) => {
      if (sortBy === 'nama')
        return (
          `${a.kampusNama} ${a.prodiNama}`.localeCompare(`${b.kampusNama} ${b.prodiNama}`) * dir
        );
      if (sortBy === 'kuota') {
        const va =
          a.jalur === 'sekdin'
            ? (a.sekdinDetail?.kuotaSkor?.kuota_formasi ?? 0)
            : (a.kuota2026 ?? 0);
        const vb =
          b.jalur === 'sekdin'
            ? (b.sekdinDetail?.kuotaSkor?.kuota_formasi ?? 0)
            : (b.kuota2026 ?? 0);
        return (va - vb) * dir;
      }
      if (sortBy === 'peminat') {
        const va =
          a.jalur === 'sekdin'
            ? (a.sekdinDetail?.kuotaSkor?.peserta ?? 0)
            : (a.peminat2025 ?? 0);
        const vb =
          b.jalur === 'sekdin'
            ? (b.sekdinDetail?.kuotaSkor?.peserta ?? 0)
            : (b.peminat2025 ?? 0);
        return (va - vb) * dir;
      }
      if (sortBy === 'keketatan') {
        const ka =
          a.jalur === 'sekdin'
            ? (calcKeketatan(
                a.sekdinDetail?.kuotaSkor?.kuota_formasi,
                a.sekdinDetail?.kuotaSkor?.peserta
              ) ?? 999)
            : (calcKeketatan(a.kuota2026, a.peminat2025) ?? 999);
        const kb =
          b.jalur === 'sekdin'
            ? (calcKeketatan(
                b.sekdinDetail?.kuotaSkor?.kuota_formasi,
                b.sekdinDetail?.kuotaSkor?.peserta
              ) ?? 999)
            : (calcKeketatan(b.kuota2026, b.peminat2025) ?? 999);
        return (ka - kb) * dir;
      }
      if (sortBy === 'skor') {
        const sa =
          a.jalur === 'sekdin'
            ? Number(a.sekdinDetail?.kuotaSkor?.nilai_min ?? 0)
            : Number(a.snbtSkor?.average ?? 0);
        const sb =
          b.jalur === 'sekdin'
            ? Number(b.sekdinDetail?.kuotaSkor?.nilai_min ?? 0)
            : Number(b.snbtSkor?.average ?? 0);
        return (sa - sb) * dir;
      }
      return 0;
    });
    return arr;
  };

  const snbpChoices = useMemo(
    () => sortChoices(choices.filter((c) => c.jalur === 'snbp')),
    [choices, sortBy, sortDir]
  );
  const snbtChoices = useMemo(
    () => sortChoices(choices.filter((c) => c.jalur === 'snbt')),
    [choices, sortBy, sortDir]
  );
  const mandiriChoices = useMemo(
    () => sortChoices(choices.filter((c) => c.jalur === 'mandiri')),
    [choices, sortBy, sortDir]
  );
  const sekdinChoices = useMemo(
    () => sortChoices(choices.filter((c) => c.jalur === 'sekdin')),
    [choices, sortBy, sortDir]
  );

  /** Panel Detail Expandable (Accordion) untuk 1 Pilihan */
  function renderExpandedDetail(c: SavedChoice) {
    if (c.jalur === 'snbp' || c.jalur === 'snbt') {
      const subtests = [
        { k: 'pu', l: 'PU', t: c.snbtSkor?.pu },
        { k: 'ppu', l: 'PPU', t: c.snbtSkor?.ppu },
        { k: 'pbm', l: 'PBM', t: c.snbtSkor?.pbm },
        { k: 'pk', l: 'PK', t: c.snbtSkor?.pk },
        {
          k: 'lbi',
          l: 'LBI',
          t:
            c.snbtSkor?.lbi_saintek && c.snbtSkor?.lbi_soshum
              ? (Number(c.snbtSkor.lbi_saintek) + Number(c.snbtSkor.lbi_soshum)) / 2
              : (c.snbtSkor?.lbi_saintek ?? c.snbtSkor?.lbi_soshum),
        },
        { k: 'lbe', l: 'LBE', t: c.snbtSkor?.lbe },
        { k: 'pm', l: 'PM', t: c.snbtSkor?.pm },
      ];

      return (
        <div
          className="space-y-3 rounded-[12px] p-4 text-[0.8125rem]"
          style={{ backgroundColor: 'var(--paper-tint)' }}
        >
          <div className="flex flex-wrap gap-3 text-[0.75rem] text-[var(--ink-soft)]">
            <span className="inline-flex items-center gap-1">
              <MapPin size={13} />{' '}
              {[c.kota, c.provinsi].filter(Boolean).join(', ') || 'Lokasi tidak tersedia'}
            </span>
            <span>
              • Jenis PTN:{' '}
              <strong className="capitalize text-[var(--ink)]">{c.jenisPtn || '-'}</strong>
            </span>
            <span>
              • Portofolio:{' '}
              <strong className="text-[var(--ink)]">{c.portofolio || 'Tidak Ada'}</strong>
            </span>
          </div>

          {c.jalur === 'snbp' && (
            <div className="space-y-2">
              <p className="text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                Mapel Pendukung SNBP (Kurikulum{' '}
                {activeSiswa?.kurikulum === 'k13' ? 'K13' : 'Merdeka'})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(c.mapelMerdeka || []).map((m, i) => (
                  <span
                    key={i}
                    className="rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold"
                    style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
                  >
                    {m}
                  </span>
                ))}
              </div>
              {c.mapelK13 && (
                <p className="text-[0.75rem] text-[var(--ink-muted)]">
                  Referensi K13 — IPA: {c.mapelK13.ipa?.join(', ') || '-'} | IPS:{' '}
                  {c.mapelK13.ips?.join(', ') || '-'}
                </p>
              )}
            </div>
          )}

          {c.jalur === 'snbt' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Rincian Skor per Subtes (Target vs TO Terakhir Siswa)
                </p>
                {c.subtesPrioritas && c.subtesPrioritas.length > 0 && (
                  <span className="text-[0.75rem] font-semibold text-[var(--mango-700)]">
                    Subtes Prioritas: {c.subtesPrioritas.join(', ')}
                  </span>
                )}
              </div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
                {subtests.map((st) => {
                  const target = st.t !== null && st.t !== undefined ? Number(st.t) : null;
                  const siswaVal = lastUTBK?.[st.k] !== undefined ? Number(lastUTBK[st.k]) : null;
                  const diff = target !== null && siswaVal !== null ? siswaVal - target : null;
                  return (
                    <div
                      key={st.k}
                      className="rounded-[10px] p-2.5 text-center"
                      style={{ backgroundColor: 'var(--paper-card)' }}
                    >
                      <p className="text-[0.6875rem] font-bold text-[var(--ink-muted)]">{st.l}</p>
                      <p className="tabular-nums mt-0.5 text-[0.9375rem] font-bold text-[var(--ink)]">
                        {target !== null ? target.toFixed(0) : '-'}
                      </p>
                      {diff !== null && (
                        <p
                          className="tabular-nums mt-0.5 text-[0.6875rem] font-semibold"
                          style={{ color: diff >= 0 ? 'var(--sage-text)' : 'var(--rose-text)' }}
                        >
                          {diff >= 0 ? `+${diff.toFixed(0)}` : diff.toFixed(0)}
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {c.justifikasi && (
            <p className="text-[0.78125rem] italic text-[var(--ink-soft)]">
              Catatan Rumpun: {c.justifikasi}
            </p>
          )}
        </div>
      );
    }

    if (c.jalur === 'mandiri') {
      const m = c.mandiriDetail;
      const materiNames = Array.isArray(m?.materi_ids)
        ? m.materi_ids.map((id: string) => materiMap.get(id) || id)
        : [];
      return (
        <div
          className="space-y-2.5 rounded-[12px] p-4 text-[0.8125rem]"
          style={{ backgroundColor: 'var(--paper-tint)' }}
        >
          <div className="flex flex-wrap gap-3 text-[0.75rem] text-[var(--ink-soft)]">
            <span className="inline-flex items-center gap-1">
              <MapPin size={13} /> {[c.kota, c.provinsi].filter(Boolean).join(', ') || '-'}
            </span>
            <span>
              • Jenis: <strong className="text-[var(--ink)]">{m?.jenis_jalur || '-'}</strong>
            </span>
            <span>
              • Skema: <strong className="text-[var(--ink)]">{m?.skema || '-'}</strong>
            </span>
            <span>
              • Ujian 1:{' '}
              <strong className="tabular-nums text-[var(--ink)]">{m?.ujian1_start || '-'}</strong>
            </span>
          </div>
          {materiNames.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {materiNames.map((nm: string, i: number) => (
                <span
                  key={i}
                  className="rounded-full px-2.5 py-0.5 text-[0.71875rem] font-semibold"
                  style={{ backgroundColor: 'var(--mango-50)', color: 'var(--mango-700)' }}
                >
                  {nm}
                </span>
              ))}
            </div>
          )}
          {m?.syarat && (
            <p className="whitespace-pre-line text-[0.78125rem] text-[var(--ink-soft)]">
              {m.syarat}
            </p>
          )}
        </div>
      );
    }

    // Sekdin
    const sp = c.sekdinDetail;
    const inst = c.sekdinInstansi;
    return (
      <div
        className="space-y-2 rounded-[12px] p-4 text-[0.8125rem]"
        style={{ backgroundColor: 'var(--paper-tint)' }}
      >
        <div className="flex flex-wrap gap-3 text-[0.75rem] text-[var(--ink-soft)]">
          <span>
            Instansi: <strong className="text-[var(--ink)]">{inst?.instansi || '-'}</strong>
          </span>
          <span>
            • Formasi: <strong className="text-[var(--ink)]">{sp?.jenis_formasi || 'Umum'}</strong>
          </span>
          <span>
            • Lokasi: <strong className="text-[var(--ink)]">{sp?.lokasi_formasi || '-'}</strong>
          </span>
        </div>
        {inst?.seleksi_lanjutan?.tahap?.length > 0 && (
          <p className="text-[0.78125rem]">
            <strong>Seleksi Lanjutan ({inst.seleksi_lanjutan.sistem || '-'}):</strong>{' '}
            {inst.seleksi_lanjutan.tahap.join(' → ')}
          </p>
        )}
        {sp?.catatan_khusus && (
          <p className="text-[0.78125rem] text-[var(--mango-700)]">
            Catatan Prodi: {sp.catatan_khusus}
          </p>
        )}
        {inst?.persyaratan && (
          <p className="text-[0.75rem] text-[var(--ink-soft)]">
            Persyaratan:{' '}
            {typeof inst.persyaratan.ringkasan === 'string'
              ? inst.persyaratan.ringkasan
              : JSON.stringify(inst.persyaratan)}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* HEADER: PILIH SISWA + HIGHLIGHT BESAR SKOR UTBK & SKD TERAKHIR */}
      <div className="paper-card space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="w-full min-w-0 sm:min-w-[220px] flex-1">
            <p className="text-[0.65625rem] font-bold tracking-[0.12em] uppercase text-[var(--ink-muted)]">
              Modul Konsultasi PTN & Kedinasan
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2.5">
              <select
                value={selectedSiswaId}
                onChange={(e) => setSelectedSiswaId(Number(e.target.value))}
                className="rounded-[12px] px-3.5 py-2 text-[0.9375rem] font-bold text-[var(--ink)]"
                style={{ backgroundColor: 'var(--paper-tint)' }}
              >
                {siswaList.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama} ({s.kelas || '-'})
                  </option>
                ))}
              </select>
              {activeSiswa && (
                <span
                  className="rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                  style={{ backgroundColor: 'var(--paper-tint)', color: 'var(--ink-soft)' }}
                >
                  {activeSiswa.program} • {activeSiswa.kurikulum === 'k13' ? 'K13' : 'Merdeka'}
                </span>
              )}
              {loadingStudent && (
                <span className="inline-flex items-center gap-1 text-[0.75rem] text-[var(--ink-muted)]">
                  <Loader2 size={13} className="animate-spin" /> Memuat data siswa...
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveKonsultasi}
              className="flex items-center gap-1.5 rounded-full px-5 py-2 text-[0.8125rem] font-semibold transition disabled:opacity-60"
              style={{
                backgroundColor: 'var(--mango-500)',
                color: 'var(--ink-on-accent)',
                boxShadow: 'var(--shadow-cta-mango)',
              }}
            >
              {saving ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />}
              Simpan Konsultasi
            </button>
            <Link
              href={`/action-plan?siswaId=${selectedSiswaId}`}
              className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold"
              style={{ backgroundColor: 'var(--brand-50)', color: 'var(--brand-600)' }}
            >
              <CalendarCheck size={15} />
              Action Plan
            </Link>
            <Link
              href={`/report/${selectedSiswaId}?section=konsultasi`}
              className="flex items-center gap-1.5 rounded-full px-4 py-2 text-[0.8125rem] font-semibold"
              style={{ backgroundColor: 'var(--sage-bg)', color: 'var(--sage-text)' }}
            >
              <FileText size={15} />
              Export PDF
            </Link>
          </div>
        </div>

        {/* Highlight Besar Skor UTBK & SKD Terakhir */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div
            className="flex items-center justify-between rounded-[14px] px-4 py-3.5"
            style={{ backgroundColor: 'var(--brand-50)' }}
          >
            <div>
              <p className="text-[0.6875rem] font-bold tracking-[0.1em] uppercase text-[var(--brand-600)]">
                Skor UTBK Terakhir {lastUTBKPaket ? `• ${lastUTBKPaket}` : ''}
              </p>
              <p className="numeral-font tabular-nums mt-0.5 text-[1.75rem] font-bold leading-tight text-[var(--brand-600)]">
                {siswaAvgUTBK !== null ? Number(siswaAvgUTBK).toFixed(1) : 'Belum ada TO'}
              </p>
            </div>
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--brand-100)', color: 'var(--brand-600)' }}
            >
              <Award size={22} />
            </div>
          </div>

          <div
            className="flex items-center justify-between rounded-[14px] px-4 py-3.5"
            style={{ backgroundColor: 'var(--mango-50)' }}
          >
            <div>
              <p className="text-[0.6875rem] font-bold tracking-[0.1em] uppercase text-[var(--mango-700)]">
                Skor SKD Terakhir {lastSKDPaket ? `• ${lastSKDPaket}` : ''}
              </p>
              <p className="numeral-font tabular-nums mt-0.5 text-[1.75rem] font-bold leading-tight text-[var(--mango-700)]">
                {siswaTotalSKD !== null ? Number(siswaTotalSKD).toFixed(0) : 'Belum ada TO'}
              </p>
            </div>
            <div
              className="flex h-11 w-11 items-center justify-center rounded-full"
              style={{ backgroundColor: 'var(--mango-100)', color: 'var(--mango-700)' }}
            >
              <Award size={22} />
            </div>
          </div>
        </div>
      </div>

      {saveMsg && (
        <div
          className="flex items-center gap-2 rounded-[12px] px-4 py-2.5 text-[0.84375rem] font-medium"
          style={{
            backgroundColor: saveMsg.startsWith('Error') ? 'var(--rose-bg)' : 'var(--sage-bg)',
            color: saveMsg.startsWith('Error') ? 'var(--rose-text)' : 'var(--sage-text)',
          }}
        >
          {saveMsg.startsWith('Error') ? <AlertCircle size={16} /> : <CheckCircle2 size={16} />}
          {saveMsg}
        </div>
      )}

      {/* 5 SUB-TABS + TOGGLE VIEW MODE (TABEL / TILES) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div data-no-swipe className="flex gap-2 overflow-x-auto pb-1">
          {[
            { id: 'snbp', label: `PTN - SNBP (${snbpChoices.length})` },
            { id: 'snbt', label: `PTN - SNBT (${snbtChoices.length})` },
            { id: 'mandiri', label: `PTN - Mandiri (${mandiriChoices.length})` },
            {
              id: 'rekap',
              label: `Rekap PTN (${snbpChoices.length + snbtChoices.length + mandiriChoices.length})`,
            },
            { id: 'sekdin', label: `Sekolah Kedinasan (${sekdinChoices.length})` },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id as any)}
              className="min-h-[36px] shrink-0 rounded-full px-4 text-[0.8125rem] font-semibold transition"
              style={{
                backgroundColor: activeTab === t.id ? 'var(--brand-solid)' : 'var(--paper-card)',
                color: activeTab === t.id ? '#FFFFFF' : 'var(--ink-soft)',
                boxShadow: 'var(--shadow-paper)',
              }}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab !== 'rekap' && (
          <div
            className="flex rounded-full p-1"
            style={{ backgroundColor: 'var(--paper-card)', boxShadow: 'var(--shadow-paper)' }}
          >
            <button
              type="button"
              onClick={() => setViewMode('table')}
              className="flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[0.75rem] font-semibold transition"
              style={{
                backgroundColor: viewMode === 'table' ? 'var(--brand-solid)' : 'transparent',
                color: viewMode === 'table' ? '#FFFFFF' : 'var(--ink-soft)',
              }}
            >
              <TableIcon size={14} /> Tabel
            </button>
            <button
              type="button"
              onClick={() => setViewMode('tiles')}
              className="flex items-center gap-1.5 rounded-full px-3.5 py-1 text-[0.75rem] font-semibold transition"
              style={{
                backgroundColor: viewMode === 'tiles' ? 'var(--brand-solid)' : 'transparent',
                color: viewMode === 'tiles' ? '#FFFFFF' : 'var(--ink-soft)',
              }}
            >
              <LayoutGrid size={14} /> Tiles
            </button>
          </div>
        )}
      </div>

      {/* INFO JADWAL NASIONAL (jika tersedia untuk SNBP / SNBT / SEKDIN) */}
      {activeJadwal && (
        <div
          className="flex flex-wrap items-center gap-3 rounded-[12px] px-4 py-2.5 text-[0.78125rem]"
          style={{ backgroundColor: 'var(--paper-card)', boxShadow: 'var(--shadow-paper)' }}
        >
          <span className="inline-flex items-center gap-1.5 font-bold text-[var(--brand-600)]">
            <Calendar size={14} /> Jadwal {activeJadwal.jalur} {activeJadwal.tahun}:
          </span>
          <span className="tabular-nums text-[var(--ink-soft)]">
            Daftar: <strong>{activeJadwal.pendaftaran_start || '-'}</strong> s/d{' '}
            <strong>{activeJadwal.pendaftaran_end || '-'}</strong>
          </span>
          {activeJadwal.ujian_start && (
            <span className="tabular-nums text-[var(--ink-soft)]">
              • Ujian: <strong>{activeJadwal.ujian_start}</strong> s/d{' '}
              <strong>{activeJadwal.ujian_end || '-'}</strong>
            </span>
          )}
          {activeJadwal.pengumuman && (
            <span className="tabular-nums text-[var(--ink-soft)]">
              • Pengumuman: <strong>{activeJadwal.pengumuman}</strong>
            </span>
          )}
        </div>
      )}

      {/* FORM TAMBAH PILIHAN */}
      {activeTab !== 'rekap' && (
        <div className="paper-card flex flex-wrap items-end gap-3 p-4">
          {activeTab === 'sekdin' ? (
            <>
              <div className="w-full min-w-0 sm:min-w-[220px] flex-1">
                <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Instansi Sekdin
                </label>
                <select
                  value={selectedSekdinId}
                  onChange={(e) => setSelectedSekdinId(e.target.value)}
                  className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem]"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                >
                  <option value="">-- Pilih Sekolah Kedinasan --</option>
                  {sekdinList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.akronim} — {s.nama}
                    </option>
                  ))}
                </select>
              </div>
              <div className="w-full min-w-0 sm:min-w-[220px] flex-1">
                <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Program Studi & Formasi {loadingOptions ? '(Memuat...)' : ''}
                </label>
                <select
                  value={selectedSekdinProdiId}
                  onChange={(e) => setSelectedSekdinProdiId(e.target.value)}
                  disabled={!selectedSekdinId || loadingOptions}
                  className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem] disabled:opacity-50"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                >
                  <option value="">-- Pilih Prodi Sekdin --</option>
                  {sekdinProdiOptions.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.nama_prodi} ({sp.jenis_formasi || 'Umum'} - {sp.lokasi_formasi || '-'})
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div className="min-w-[220px] flex-1">
                <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                  Pilih PTN
                </label>
                <select
                  value={selectedPtnId}
                  onChange={(e) => setSelectedPtnId(e.target.value)}
                  className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem]"
                  style={{ backgroundColor: 'var(--paper-tint)' }}
                >
                  <option value="">-- Pilih Perguruan Tinggi Negeri --</option>
                  {ptnList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.akronim} — {p.nama}
                    </option>
                  ))}
                </select>
              </div>

              {activeTab === 'mandiri' ? (
                <div className="w-full min-w-0 sm:min-w-[220px] flex-1">
                  <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                    Pilih Jalur Mandiri {loadingOptions ? '(Memuat...)' : ''}
                  </label>
                  <select
                    value={selectedMandiriId}
                    onChange={(e) => setSelectedMandiriId(e.target.value)}
                    disabled={!selectedPtnId || loadingOptions}
                    className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem] disabled:opacity-50"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  >
                    <option value="">-- Pilih Jalur Mandiri --</option>
                    {mandiriOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nama_jalur} ({m.tipe_ujian || '-'})
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                <div className="w-full min-w-0 sm:min-w-[220px] flex-1">
                  <label className="block text-[0.71875rem] font-bold uppercase text-[var(--ink-muted)]">
                    Pilih Program Studi {loadingOptions ? '(Memuat...)' : ''}
                  </label>
                  <select
                    value={selectedProdiId}
                    onChange={(e) => setSelectedProdiId(e.target.value)}
                    disabled={!selectedPtnId || loadingOptions}
                    className="mt-1 w-full rounded-[10px] px-3 py-2 text-[0.84375rem] disabled:opacity-50"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  >
                    <option value="">-- Pilih Prodi --</option>
                    {ptnProdiOptions.map((pr) => (
                      <option key={pr.id} value={pr.id}>
                        {pr.nama_prodi} ({pr.jenjang})
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </>
          )}

          <button
            type="button"
            disabled={loadingOptions}
            onClick={handleAddChoice}
            className="flex items-center gap-1.5 rounded-full px-5 py-2 text-[0.8125rem] font-semibold text-white disabled:opacity-50"
            style={{ backgroundColor: 'var(--brand-solid)' }}
          >
            <Plus size={16} />
            Tambah Pilihan
          </button>
        </div>
      )}

      {/* KONTEN TAB SNBP & SNBT */}
      {(activeTab === 'snbp' || activeTab === 'snbt') &&
        (() => {
          const list = activeTab === 'snbp' ? snbpChoices : snbtChoices;
          return (
            <div className="space-y-5">
              {viewMode === 'table' ? (
                <div className="paper-card overflow-x-auto p-5">
                  <table className="w-full text-left text-[0.8125rem]">
                    <thead>
                      <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                        <th className="py-2 pr-3">
                          <button
                            type="button"
                            onClick={() => handleSort('nama')}
                            className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
                          >
                            Kampus & Prodi <ArrowUpDown size={12} />
                          </button>
                        </th>
                        <th className="py-2 pr-3">
                          <button
                            type="button"
                            onClick={() => handleSort('kuota')}
                            className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
                          >
                            Kuota 2026 <ArrowUpDown size={12} />
                          </button>
                        </th>
                        <th className="py-2 pr-3">
                          <button
                            type="button"
                            onClick={() => handleSort('peminat')}
                            className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
                          >
                            Peminat 2025 <ArrowUpDown size={12} />
                          </button>
                        </th>
                        <th className="py-2 pr-3">
                          <button
                            type="button"
                            onClick={() => handleSort('keketatan')}
                            className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
                          >
                            Keketatan <ArrowUpDown size={12} />
                          </button>
                        </th>
                        <th className="py-2 pr-3">
                          {activeTab === 'snbp' ? (
                            'Mapel Pendukung'
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSort('skor')}
                              className="inline-flex items-center gap-1 hover:text-[var(--ink)]"
                            >
                              Target Skor & Gap <ArrowUpDown size={12} />
                            </button>
                          )}
                        </th>
                        <th className="py-2 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody
                      className="divide-y divide-dashed"
                      style={{ borderColor: 'var(--paper-line)' }}
                    >
                      {list.map((c) => {
                        const ketat = calcKeketatan(c.kuota2026, c.peminat2025);
                        const targetAvg = c.snbtSkor?.average ? Number(c.snbtSkor.average) : null;
                        const gap =
                          targetAvg && siswaAvgUTBK !== null
                            ? Number(siswaAvgUTBK) - targetAvg
                            : null;
                        const isExpanded = Boolean(expandedIds[c.localId]);

                        return (
                          <Fragment key={c.localId}>
                            <tr>
                              <td className="py-3 pr-3">
                                <div className="flex items-center gap-2.5">
                                  <CampusLogo src={c.logoLink} label={c.kampusNama} />
                                  <div>
                                    <p className="font-bold text-[var(--ink)]">
                                      {c.kampusNama} — {c.prodiNama}
                                    </p>
                                    <p className="text-[0.75rem] text-[var(--ink-muted)]">
                                      {c.jenjang} • {c.kota || c.provinsi || '-'}
                                    </p>
                                  </div>
                                </div>
                              </td>
                              <td className="tabular-nums py-3 pr-3 font-semibold">
                                {c.kuota2026 ?? '-'}
                              </td>
                              <td className="tabular-nums py-3 pr-3">{c.peminat2025 ?? '-'}</td>
                              <td className="tabular-nums py-3 pr-3">
                                {ketat !== null ? (
                                  <span
                                    className="rounded-full px-2.5 py-0.5 font-semibold"
                                    style={{
                                      backgroundColor: 'var(--brand-50)',
                                      color: 'var(--brand-600)',
                                    }}
                                  >
                                    {ketat}%
                                  </span>
                                ) : (
                                  '-'
                                )}
                              </td>
                              <td className="py-3 pr-3">
                                {activeTab === 'snbp' ? (
                                  <div className="flex flex-wrap gap-1">
                                    {(c.mapelMerdeka || []).slice(0, 3).map((m, i) => (
                                      <span
                                        key={i}
                                        className="rounded-full px-2 py-0.5 text-[0.71875rem]"
                                        style={{ backgroundColor: 'var(--paper-tint)' }}
                                      >
                                        {m}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <div className="tabular-nums">
                                    <span className="font-bold">
                                      {targetAvg ? targetAvg.toFixed(1) : '-'}
                                    </span>
                                    {gap !== null && (
                                      <span
                                        className="ml-2 rounded-full px-2 py-0.5 text-[0.71875rem] font-semibold"
                                        style={{
                                          backgroundColor:
                                            gap >= 0 ? 'var(--sage-bg)' : 'var(--rose-bg)',
                                          color: gap >= 0 ? 'var(--sage-text)' : 'var(--rose-text)',
                                        }}
                                      >
                                        {gap >= 0 ? `+${gap.toFixed(1)}` : gap.toFixed(1)}
                                      </span>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-3 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(c.localId)}
                                  className="mr-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold"
                                  style={{
                                    backgroundColor: 'var(--paper-tint)',
                                    color: 'var(--ink-soft)',
                                  }}
                                >
                                  Detail{' '}
                                  {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                                </button>
                                {c.rumpunId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setUlasanTarget({
                                        id: c.rumpunId!,
                                        name: c.jurusanNama || c.prodiNama,
                                      })
                                    }
                                    className="mr-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold"
                                    style={{
                                      backgroundColor: 'var(--mango-50)',
                                      color: 'var(--mango-700)',
                                    }}
                                  >
                                    <BookOpen size={13} /> Ulasan
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setChoices((prev) =>
                                      prev.filter((x) => x.localId !== c.localId)
                                    )
                                  }
                                  className="inline-flex rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </td>
                            </tr>
                            {isExpanded && (
                              <tr>
                                <td colSpan={6} className="pt-1 pb-4">
                                  {renderExpandedDetail(c)}
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        );
                      })}
                      {list.length === 0 && (
                        <tr>
                          <td colSpan={6} className="py-6 text-center text-[var(--ink-muted)]">
                            Belum ada prodi dipilih. Pilih PTN & Prodi di atas lalu klik Tambah
                            Pilihan.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* MODE TILES (CARD PER PILIHAN) */
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  {list.map((c) => {
                    const ketat = calcKeketatan(c.kuota2026, c.peminat2025);
                    const targetAvg = c.snbtSkor?.average ? Number(c.snbtSkor.average) : null;
                    const gap =
                      targetAvg && siswaAvgUTBK !== null
                        ? Number(siswaAvgUTBK) - targetAvg
                        : null;
                    const isExpanded = Boolean(expandedIds[c.localId]);

                    return (
                      <div key={c.localId} className="paper-card space-y-3 p-5">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <CampusLogo src={c.logoLink} label={c.kampusNama} />
                            <div>
                              <p className="text-[0.75rem] font-semibold text-[var(--brand-600)]">
                                {c.kampusFull}
                              </p>
                              <h3 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                                {c.prodiNama}
                              </h3>
                              <p className="text-[0.75rem] text-[var(--ink-muted)]">
                                {c.jenjang} • {c.kota || c.provinsi || '-'}
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setChoices((prev) => prev.filter((x) => x.localId !== c.localId))
                            }
                            className="rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <div className="grid grid-cols-3 gap-2 text-[0.78125rem]">
                          <div
                            className="rounded-[10px] p-2.5"
                            style={{ backgroundColor: 'var(--paper-tint)' }}
                          >
                            <p className="text-[var(--ink-muted)]">Kuota 2026</p>
                            <p className="tabular-nums font-bold">{c.kuota2026 ?? '-'}</p>
                          </div>
                          <div
                            className="rounded-[10px] p-2.5"
                            style={{ backgroundColor: 'var(--paper-tint)' }}
                          >
                            <p className="text-[var(--ink-muted)]">Peminat 2025</p>
                            <p className="tabular-nums font-bold">{c.peminat2025 ?? '-'}</p>
                          </div>
                          <div
                            className="rounded-[10px] p-2.5"
                            style={{ backgroundColor: 'var(--paper-tint)' }}
                          >
                            <p className="text-[var(--ink-muted)]">
                              {activeTab === 'snbp' ? 'Keketatan' : 'Target / Gap'}
                            </p>
                            <p className="tabular-nums font-bold">
                              {activeTab === 'snbp'
                                ? ketat !== null
                                  ? `${ketat}%`
                                  : '-'
                                : `${targetAvg ? targetAvg.toFixed(0) : '-'} ${
                                    gap !== null ? `(${gap >= 0 ? '+' : ''}${gap.toFixed(0)})` : ''
                                  }`}
                            </p>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => toggleExpand(c.localId)}
                            className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                            style={{
                              backgroundColor: 'var(--paper-tint)',
                              color: 'var(--ink-soft)',
                            }}
                          >
                            {isExpanded ? 'Tutup Detail' : 'Lihat Detail Jurusan'}
                            {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>
                          {c.rumpunId && (
                            <button
                              type="button"
                              onClick={() =>
                                setUlasanTarget({
                                  id: c.rumpunId!,
                                  name: c.jurusanNama || c.prodiNama,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                              style={{
                                backgroundColor: 'var(--mango-50)',
                                color: 'var(--mango-700)',
                              }}
                            >
                              <BookOpen size={13} /> Baca Ulasan
                            </button>
                          )}
                        </div>

                        {isExpanded && renderExpandedDetail(c)}
                      </div>
                    );
                  })}
                  {list.length === 0 && (
                    <div className="paper-card p-6 text-center text-[0.875rem] text-[var(--ink-muted)] lg:col-span-2">
                      Belum ada prodi dipilih.
                    </div>
                  )}
                </div>
              )}

              {/* GRAFIK PERBANDINGAN */}
              {activeTab === 'snbt' && list.length > 0 && (
                <SnbtComparisonCharts
                  choices={list.map((c) => ({
                    localId: c.localId,
                    label: `${c.kampusNama} - ${c.prodiNama}`,
                    snbtKuota: c.snbtKuota,
                    snbtSkor: c.snbtSkor,
                  }))}
                  lastUTBK={lastUTBK}
                />
              )}

              {activeTab === 'snbp' && list.length > 0 && (
                <ScoreTargetComparisonChart
                  title="Perbandingan Keketatan SNBP (%)"
                  studentScore={null}
                  studentLabel=""
                  targets={list.map((c) => ({
                    id: c.localId,
                    label: `${c.kampusNama} — ${c.prodiNama}`,
                    score: calcKeketatan(c.kuota2026, c.peminat2025),
                    extraLabel: `${c.kuota2026 ?? 0} / ${c.peminat2025 ?? 0}`,
                  }))}
                  maxScale={50}
                />
              )}
            </div>
          );
        })()}

      {/* KONTEN TAB MANDIRI */}
      {activeTab === 'mandiri' && (
        <div
          className={
            viewMode === 'tiles'
              ? 'grid grid-cols-1 gap-4 lg:grid-cols-2'
              : 'paper-card overflow-x-auto p-5'
          }
        >
          {viewMode === 'table' ? (
            <table className="w-full text-left text-[0.8125rem]">
              <thead>
                <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                  <th className="py-2 pr-3">Kampus & Jalur</th>
                  <th className="py-2 pr-3">Tipe Ujian</th>
                  <th className="py-2 pr-3">Pendaftaran</th>
                  <th className="py-2 pr-3">Biaya</th>
                  <th className="py-2 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody
                className="divide-y divide-dashed"
                style={{ borderColor: 'var(--paper-line)' }}
              >
                {mandiriChoices.map((c) => {
                  const m = c.mandiriDetail;
                  const isExpanded = Boolean(expandedIds[c.localId]);
                  return (
                    <Fragment key={c.localId}>
                      <tr>
                        <td className="py-3 pr-3">
                          <div className="flex items-center gap-2.5">
                            <CampusLogo src={c.logoLink} label={c.kampusNama} />
                            <div>
                              <p className="font-bold text-[var(--ink)]">
                                {c.kampusNama} — {c.prodiNama}
                              </p>
                              <p className="text-[0.75rem] text-[var(--ink-muted)]">
                                {m?.jenis_jalur || 'Mandiri'}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 pr-3">{m?.tipe_ujian || '-'}</td>
                        <td className="tabular-nums py-3 pr-3">
                          {m?.pendaftaran_start || '-'} s/d {m?.pendaftaran_end || '-'}
                        </td>
                        <td className="tabular-nums py-3 pr-3 font-semibold">
                          {formatRp(m?.biaya)}
                        </td>
                        <td className="py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => toggleExpand(c.localId)}
                            className="mr-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold"
                            style={{ backgroundColor: 'var(--paper-tint)' }}
                          >
                            Detail{' '}
                            {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setChoices((prev) => prev.filter((x) => x.localId !== c.localId))
                            }
                            className="inline-flex rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                      {isExpanded && (
                        <tr>
                          <td colSpan={5} className="pt-1 pb-4">
                            {renderExpandedDetail(c)}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
                {mandiriChoices.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[var(--ink-muted)]">
                      Belum ada jalur mandiri dipilih.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          ) : (
            mandiriChoices.map((c) => {
              const m = c.mandiriDetail;
              const isExpanded = Boolean(expandedIds[c.localId]);
              return (
                <div key={c.localId} className="paper-card space-y-3 p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <CampusLogo src={c.logoLink} label={c.kampusNama} />
                      <div>
                        <span className="text-[0.75rem] font-semibold text-[var(--brand-600)]">
                          {c.kampusFull} • {m?.tipe_ujian || 'Mandiri'}
                        </span>
                        <h3 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                          {c.prodiNama}
                        </h3>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setChoices((prev) => prev.filter((x) => x.localId !== c.localId))
                      }
                      className="rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-[0.78125rem]">
                    <div
                      className="rounded-[10px] p-2.5"
                      style={{ backgroundColor: 'var(--paper-tint)' }}
                    >
                      <p className="text-[var(--ink-muted)]">Pendaftaran</p>
                      <p className="tabular-nums font-semibold">
                        {m?.pendaftaran_start || '-'} s/d {m?.pendaftaran_end || '-'}
                      </p>
                    </div>
                    <div
                      className="rounded-[10px] p-2.5"
                      style={{ backgroundColor: 'var(--paper-tint)' }}
                    >
                      <p className="text-[var(--ink-muted)]">Biaya</p>
                      <p className="tabular-nums font-semibold">
                        {formatRp(m?.biaya)} {m?.biaya_max ? `– ${formatRp(m.biaya_max)}` : ''}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleExpand(c.localId)}
                    className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                    style={{ backgroundColor: 'var(--paper-tint)' }}
                  >
                    {isExpanded ? 'Tutup Detail' : 'Lihat Detail & Syarat'}{' '}
                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                  </button>
                  {isExpanded && renderExpandedDetail(c)}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* KONTEN TAB REKAP PTN */}
      {activeTab === 'rekap' && (
        <div className="paper-card space-y-4 p-5">
          <h2 className="heading-font text-[1.0625rem] font-bold text-[var(--ink)]">
            Rekapitulasi Seluruh Pilihan PTN (SNBP, SNBT, Mandiri)
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[0.8125rem]">
              <thead>
                <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                  <th className="py-2 pr-3">Jalur</th>
                  <th className="py-2 pr-3">Kampus & Jurusan / Jalur</th>
                  <th className="py-2 pr-3">Target Skor UTBK</th>
                  <th className="py-2">Mapel Prioritas / Materi Ujian</th>
                </tr>
              </thead>
              <tbody
                className="divide-y divide-dashed"
                style={{ borderColor: 'var(--paper-line)' }}
              >
                {choices
                  .filter((c) => c.jalur !== 'sekdin')
                  .map((c) => (
                    <tr key={c.localId}>
                      <td className="py-2.5 pr-3 font-bold uppercase text-[var(--brand-600)]">
                        {c.jalur}
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="flex items-center gap-2.5">
                          <CampusLogo src={c.logoLink} label={c.kampusNama} />
                          <span className="font-semibold text-[var(--ink)]">
                            {c.kampusNama} — {c.prodiNama}
                          </span>
                        </div>
                      </td>
                      <td className="tabular-nums py-2.5 pr-3 font-semibold">
                        {c.snbtSkor?.average ? Number(c.snbtSkor.average).toFixed(1) : '-'}
                      </td>
                      <td className="py-2.5 text-[var(--ink-soft)]">
                        {c.jalur === 'snbp' && (c.mapelMerdeka?.join(', ') || '-')}
                        {c.jalur === 'snbt' && (c.subtesPrioritas?.join(', ') || '-')}
                        {c.jalur === 'mandiri' && (c.mandiriDetail?.tipe_ujian || '-')}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="pt-2">
            <label className="block text-[0.78125rem] font-bold text-[var(--ink-soft)]">
              Catatan Umum Hasil Konsultasi
            </label>
            <textarea
              rows={3}
              value={catatanUmum}
              onChange={(e) => setCatatanUmum(e.target.value)}
              placeholder="Tuliskan kesimpulan, strategi pemilihan jurusan, dan arahan untuk siswa..."
              className="mt-1.5 w-full rounded-[12px] p-3 text-[0.84375rem] text-[var(--ink)] outline-none"
              style={{ backgroundColor: 'var(--paper-tint)' }}
            />
          </div>
        </div>
      )}

      {/* KONTEN TAB SEKOLAH KEDINASAN */}
      {activeTab === 'sekdin' && (
        <div className="space-y-5">
          {viewMode === 'table' ? (
            <div className="paper-card overflow-x-auto p-5">
              <table className="w-full text-left text-[0.8125rem]">
                <thead>
                  <tr className="paper-dashed border-b text-[0.6875rem] uppercase text-[var(--ink-muted)]">
                    <th className="py-2 pr-3">Sekdin & Prodi</th>
                    <th className="py-2 pr-3">Formasi / Lanjut</th>
                    <th className="py-2 pr-3">Pendaftar</th>
                    <th className="py-2 pr-3">SKD Min–Max</th>
                    <th className="py-2 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody
                  className="divide-y divide-dashed"
                  style={{ borderColor: 'var(--paper-line)' }}
                >
                  {sekdinChoices.map((c) => {
                    const ks = c.sekdinDetail?.kuotaSkor;
                    const isExpanded = Boolean(expandedIds[c.localId]);
                    return (
                      <Fragment key={c.localId}>
                        <tr>
                          <td className="py-3 pr-3">
                            <div className="flex items-center gap-2.5">
                              <CampusLogo src={c.logoLink} label={c.kampusNama} />
                              <div>
                                <p className="font-bold text-[var(--ink)]">
                                  {c.kampusNama} — {c.prodiNama}
                                </p>
                                <p className="text-[0.75rem] text-[var(--ink-muted)]">
                                  {c.jenjang} • {c.kota || '-'}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="tabular-nums py-3 pr-3 font-semibold">
                            {ks?.kuota_formasi ?? '-'} / {ks?.kuota_lanjutan ?? '-'}
                          </td>
                          <td className="tabular-nums py-3 pr-3">{ks?.peserta ?? '-'}</td>
                          <td className="tabular-nums py-3 pr-3 font-bold">
                            {ks?.nilai_min ?? '-'} – {ks?.nilai_max ?? '-'}
                          </td>
                          <td className="py-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => toggleExpand(c.localId)}
                              className="mr-1 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[0.75rem] font-semibold"
                              style={{ backgroundColor: 'var(--paper-tint)' }}
                            >
                              Detail{' '}
                              {isExpanded ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setChoices((prev) => prev.filter((x) => x.localId !== c.localId))
                              }
                              className="inline-flex rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                            >
                              <Trash2 size={14} />
                            </button>
                          </td>
                        </tr>
                        {isExpanded && (
                          <tr>
                            <td colSpan={5} className="pt-1 pb-4">
                              {renderExpandedDetail(c)}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                  {sekdinChoices.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-6 text-center text-[var(--ink-muted)]">
                        Belum ada pilihan Sekolah Kedinasan.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {sekdinChoices.map((c) => {
                const ks = c.sekdinDetail?.kuotaSkor;
                const isExpanded = Boolean(expandedIds[c.localId]);
                return (
                  <div key={c.localId} className="paper-card space-y-3 p-5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <CampusLogo src={c.logoLink} label={c.kampusNama} />
                        <div>
                          <span className="text-[0.75rem] font-semibold text-[var(--lavender-text)]">
                            {c.kampusFull} • {c.jenjang}
                          </span>
                          <h3 className="heading-font text-[1rem] font-bold text-[var(--ink)]">
                            {c.prodiNama}
                          </h3>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setChoices((prev) => prev.filter((x) => x.localId !== c.localId))
                        }
                        className="rounded-full p-1.5 text-[var(--rose-text)] hover:bg-[var(--rose-bg)]"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[0.78125rem]">
                      <div
                        className="rounded-[10px] p-2.5"
                        style={{ backgroundColor: 'var(--paper-tint)' }}
                      >
                        <p className="text-[var(--ink-muted)]">Pendaftar</p>
                        <p className="tabular-nums font-bold">{ks?.peserta ?? '-'}</p>
                      </div>
                      <div
                        className="rounded-[10px] p-2.5"
                        style={{ backgroundColor: 'var(--paper-tint)' }}
                      >
                        <p className="text-[var(--ink-muted)]">Formasi / Lanjut</p>
                        <p className="tabular-nums font-bold">
                          {ks?.kuota_formasi ?? '-'} / {ks?.kuota_lanjutan ?? '-'}
                        </p>
                      </div>
                      <div
                        className="rounded-[10px] p-2.5"
                        style={{ backgroundColor: 'var(--paper-tint)' }}
                      >
                        <p className="text-[var(--ink-muted)]">SKD Min–Max</p>
                        <p className="tabular-nums font-bold">
                          {ks?.nilai_min ?? '-'} – {ks?.nilai_max ?? '-'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggleExpand(c.localId)}
                      className="inline-flex items-center gap-1 rounded-full px-3 py-1 text-[0.75rem] font-semibold"
                      style={{ backgroundColor: 'var(--paper-tint)' }}
                    >
                      {isExpanded ? 'Tutup Detail' : 'Lihat Detail Formasi & Seleksi'}{' '}
                      {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                    </button>
                    {isExpanded && renderExpandedDetail(c)}
                  </div>
                );
              })}
            </div>
          )}

          {/* Grafik Skor SKD Siswa vs Batas Minimum Pilihan Sekdin */}
          {sekdinChoices.length > 0 && (
            <ScoreTargetComparisonChart
              title="Perbandingan Skor SKD Siswa vs Batas Lolos Minimum Sekdin"
              studentScore={siswaTotalSKD !== null ? Number(siswaTotalSKD) : null}
              studentLabel="TO SKD Siswa"
              targets={sekdinChoices.map((c) => ({
                id: c.localId,
                label: `${c.kampusNama} — ${c.prodiNama}`,
                score: c.sekdinDetail?.kuotaSkor?.nilai_min
                  ? Number(c.sekdinDetail.kuotaSkor.nilai_min)
                  : null,
                extraLabel: `Max: ${c.sekdinDetail?.kuotaSkor?.nilai_max ?? '-'}`,
              }))}
              maxScale={550}
            />
          )}
        </div>
      )}

      {/* Modal Ulasan Jurusan */}
      <UlasanModal
        rumpunId={ulasanTarget?.id || null}
        jurusanName={ulasanTarget?.name || ''}
        onClose={() => setUlasanTarget(null)}
      />
    </div>
  );
}