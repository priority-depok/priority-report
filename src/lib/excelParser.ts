import * as XLSX from 'xlsx';

export type ImportTable =
  | 'ptn_rows'
  | 'sekdin_rows'
  | 'rumpun_jurusan'
  | 'materi_ujian_rows'
  | 'ptn_prodi'
  | 'sekdin_prodi'
  | 'prodi_snbp_kuota'
  | 'prodi_snbt_kuota'
  | 'prodi_snbt_skor'
  | 'prodi_skd_kuota_skor'
  | 'ptn_mandiri_rows'
  | 'siswa_list'
  | 'siswa_capaian'
  | 'siswa_tugas'
  | 'siswa_sikap_aktif'
  | 'siswa_catatan'
  | 'siswa_presensi'
  | 'soal_id'
  | 'riwayat_to';

export interface TableConfig {
  value: ImportTable;
  label: string;
  group: 'kampus' | 'siswa';
  conflictKey?: string;
  chunkSize?: number;
}

// Urutan grup 'kampus' SUDAH SESUAI urutan Foreign Key Supabase
export const TABLE_CONFIGS: TableConfig[] = [
  // --- MASTER KAMPUS & PRODI ---
  { value: 'ptn_rows', label: '1. Daftar PTN (ptn_rows)', group: 'kampus', conflictKey: 'id', chunkSize: 200 },
  { value: 'sekdin_rows', label: '2. Daftar Sekdin (sekdin_rows)', group: 'kampus', conflictKey: 'id', chunkSize: 100 },
  { value: 'rumpun_jurusan', label: '3. Rumpun & Jurusan (rumpun_jurusan)', group: 'kampus', conflictKey: 'id', chunkSize: 200 },
  { value: 'materi_ujian_rows', label: '4. Materi Ujian Mandiri (materi_ujian_rows)', group: 'kampus', conflictKey: 'id', chunkSize: 100 },
  { value: 'ptn_prodi', label: '5. Prodi PTN (ptn_prodi)', group: 'kampus', conflictKey: 'id', chunkSize: 300 },
  { value: 'sekdin_prodi', label: '6. Prodi Sekdin (sekdin_prodi)', group: 'kampus', conflictKey: 'id', chunkSize: 200 },
  { value: 'prodi_snbp_kuota', label: '7. Kuota SNBP (prodi_snbp_kuota)', group: 'kampus', conflictKey: 'prodi_id', chunkSize: 300 },
  { value: 'prodi_snbt_kuota', label: '8. Kuota SNBT (prodi_snbt_kuota)', group: 'kampus', conflictKey: 'prodi_id', chunkSize: 300 },
  { value: 'prodi_snbt_skor', label: '9. Skor SNBT (prodi_snbt_skor)', group: 'kampus', conflictKey: 'prodi_id', chunkSize: 300 },
  { value: 'prodi_skd_kuota_skor', label: '10. Kuota & Skor SKD (prodi_skd_kuota_skor)', group: 'kampus', conflictKey: 'prodi_id', chunkSize: 200 },
  { value: 'ptn_mandiri_rows', label: '11. Jalur Mandiri PTN (ptn_mandiri_rows)', group: 'kampus', conflictKey: 'id', chunkSize: 50 },

  // --- DATA SISWA & TRY OUT ---
  { value: 'siswa_list', label: 'Daftar Siswa (siswa_list)', group: 'siswa', conflictKey: 'id', chunkSize: 200 },
  { value: 'siswa_capaian', label: 'Capaian Materi (siswa_capaian)', group: 'siswa', conflictKey: 'logs_id', chunkSize: 200 },
  { value: 'siswa_tugas', label: 'Tugas Siswa (siswa_tugas)', group: 'siswa', conflictKey: 'logs_id', chunkSize: 200 },
  { value: 'siswa_sikap_aktif', label: 'Sikap & Keaktifan (siswa_sikap_aktif)', group: 'siswa', conflictKey: 'logs_id', chunkSize: 200 },
  { value: 'siswa_catatan', label: 'Catatan Wali Kelas (siswa_catatan)', group: 'siswa', conflictKey: 'logs_id', chunkSize: 200 },
  { value: 'siswa_presensi', label: 'Presensi (siswa_presensi)', group: 'siswa', conflictKey: 'session_id,id_siswa', chunkSize: 200 },
  { value: 'soal_id', label: 'Master Soal TO (soal_id)', group: 'siswa', conflictKey: 'id', chunkSize: 200 },
  { value: 'riwayat_to', label: 'Riwayat Try Out (riwayat_to)', group: 'siswa', chunkSize: 100 },
];

export function parseExcelDate(val: unknown): string | null {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'number') {
    const parsed = XLSX.SSF.parse_date_code(val);
    if (!parsed || parsed.y < 2000) return null;
    const m = String(parsed.m).padStart(2, '0');
    const d = String(parsed.d).padStart(2, '0');
    return `${parsed.y}-${m}-${d}`;
  }
  const str = String(val).trim();
  if (!str) return null;
  const dateObj = new Date(str);
  if (isNaN(dateObj.getTime()) || dateObj.getFullYear() < 2000) return null;
  return dateObj.toISOString().slice(0, 10);
}

export function parseBool(val: unknown): boolean {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  const s = String(val ?? '').trim().toLowerCase();
  return s === 'true' || s === '1' || s === 'ya';
}

export function parseNum(val: unknown): number | null {
  if (val === null || val === undefined || val === '') return null;
  const n = typeof val === 'string' ? Number(val.replace(',', '.')) : Number(val);
  return isNaN(n) ? null : n;
}

export function parseIntSafe(val: unknown): number | null {
  const n = parseNum(val);
  return n === null ? null : Math.round(n);
}

export function parseJsonSafe(val: unknown): unknown {
  if (val === null || val === undefined || val === '') return null;
  if (typeof val === 'object') return val;
  try {
    return JSON.parse(String(val));
  } catch {
    return null;
  }
}

function parseScoreJson(val: unknown): Record<string, number> | null {
  const obj = parseJsonSafe(val);
  if (!obj || typeof obj !== 'object') return null;
  const cleaned: Record<string, number> = {};
  for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
    const key = k.replace('-', '_').toLowerCase();
    const num = parseNum(v);
    if (num !== null) cleaned[key] = num;
  }
  return cleaned;
}

export function parseSheetForTable(
  wb: XLSX.WorkBook,
  targetTable: ImportTable,
  fallbackFirstSheet = false
): { rows: Record<string, unknown>[]; warnings: string[]; foundSheet: boolean } {
  const hasSheet = wb.SheetNames.includes(targetTable);
  if (!hasSheet && !fallbackFirstSheet) {
    return { rows: [], warnings: [], foundSheet: false };
  }

  const sheetName = hasSheet ? targetTable : wb.SheetNames[0];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(wb.Sheets[sheetName], {
    defval: null,
  });

  const warnings: string[] = [];
  const cleaned: Record<string, unknown>[] = [];

  raw.forEach((row, idx) => {
    const norm: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(row)) {
      const nk = k.trim().toLowerCase().replace(/[-\s]+/g, '_');
      norm[nk] = v;
    }

    switch (targetTable) {
      case 'ptn_rows':
        if (!norm.id || !norm.nama) return;
        cleaned.push({
          id: String(norm.id).trim(),
          nama: String(norm.nama).trim(),
          akronim: norm.akronim ? String(norm.akronim).trim() : null,
          univ_code: parseIntSafe(norm.univ_code),
          web: norm.web ? String(norm.web).trim() : null,
          logo_link: norm.logo_link ? String(norm.logo_link).trim() : null,
          jenis_ptn: norm.jenis_ptn ? String(norm.jenis_ptn).trim() : null,
          provinsi: norm.provinsi ? String(norm.provinsi).trim() : null,
          kota: norm.kota ? String(norm.kota).trim() : null,
        });
        break;

      case 'sekdin_rows':
        if (!norm.id || !norm.nama) return;
        cleaned.push({
          id: String(norm.id).trim(),
          nama: String(norm.nama).trim(),
          akronim: norm.akronim ? String(norm.akronim).trim() : null,
          instansi: norm.instansi ? String(norm.instansi).trim() : null,
          instansi_akronim: norm.instansi_akronim ? String(norm.instansi_akronim).trim() : null,
          univ_code: parseIntSafe(norm.univ_code),
          web: norm.web ? String(norm.web).trim() : null,
          logo_link: norm.logo_link ? String(norm.logo_link).trim() : null,
          persyaratan: parseJsonSafe(norm.persyaratan),
          seleksi_lanjutan: parseJsonSafe(norm.seleksi_lanjutan),
        });
        break;

      case 'rumpun_jurusan':
        if (!norm.id || !norm.jurusan) return;
        cleaned.push({
          id: String(norm.id).trim(),
          rumpun: String(norm.rumpun || 'Umum').trim(),
          jurusan: String(norm.jurusan).trim(),
          link_ulasan: norm.link_ulasan ? String(norm.link_ulasan).trim() : null,
          mapel_pendukung_snbp_merdeka: parseJsonSafe(norm.mapel_pendukung_snbp_merdeka),
          mapel_pendukung_snbp_k13: parseJsonSafe(norm.mapel_pendukung_snbp_k13),
          subtes_prioritas_snbt: parseJsonSafe(norm.subtes_prioritas_snbt),
          justifikasi: norm.justifikasi ? String(norm.justifikasi).trim() : null,
        });
        break;

      case 'materi_ujian_rows':
        if (!norm.id || !norm.nama_materi) return;
        cleaned.push({
          id: String(norm.id).trim(),
          nama_materi: String(norm.nama_materi).trim(),
          deskripsi: norm.deskripsi ? String(norm.deskripsi).trim() : null,
          silabus_topik: parseJsonSafe(norm.silabus_topik),
        });
        break;

      case 'ptn_prodi':
        if (!norm.id || !norm.nama_prodi) return;
        cleaned.push({
          id: String(norm.id).trim(),
          kampus_id: norm.kampus_id ? String(norm.kampus_id).trim() : null,
          prodi_code: parseIntSafe(norm.prodi_code),
          rumpun_jurusan_id: norm.rumpun_jurusan_id ? String(norm.rumpun_jurusan_id).trim() : null,
          nama_prodi: String(norm.nama_prodi).trim(),
          jenjang: norm.jenjang ? String(norm.jenjang).trim() : null,
          is_psdku: parseBool(norm.is_psdku),
        });
        break;

      case 'sekdin_prodi':
        if (!norm.id || !norm.nama_prodi) return;
        cleaned.push({
          id: String(norm.id).trim(),
          kampus_id: norm.kampus_id ? String(norm.kampus_id).trim() : null,
          prodi_code: parseIntSafe(norm.prodi_code),
          jenis_formasi: norm.jenis_formasi ? String(norm.jenis_formasi).trim() : null,
          lokasi_formasi: norm.lokasi_formasi ? String(norm.lokasi_formasi).trim() : null,
          nama_prodi: String(norm.nama_prodi).trim(),
          jenjang: norm.jenjang ? String(norm.jenjang).trim() : null,
          catatan_khusus: norm.catatan_khusus ? String(norm.catatan_khusus).trim() : null,
        });
        break;

      case 'prodi_snbp_kuota':
        if (!norm.prodi_id) return;
        cleaned.push({
          prodi_id: String(norm.prodi_id).trim(),
          portofolio: norm.portofolio ? String(norm.portofolio).trim() : null,
          peminat_2025: parseIntSafe(norm.peminat_2025),
          kuota_2026: parseIntSafe(norm.kuota_2026),
          is_new: parseBool(norm.is_new),
        });
        break;

      case 'prodi_snbt_kuota':
        if (!norm.prodi_id) return;
        cleaned.push({
          prodi_id: String(norm.prodi_id).trim(),
          portofolio: norm.portofolio ? String(norm.portofolio).trim() : null,
          peminat_2021: parseIntSafe(norm.peminat_2021),
          peminat_2022: parseIntSafe(norm.peminat_2022),
          peminat_2023: parseIntSafe(norm.peminat_2023),
          peminat_2024: parseIntSafe(norm.peminat_2024),
          peminat_2025: parseIntSafe(norm.peminat_2025),
          kuota_2021: parseIntSafe(norm.kuota_2021),
          kuota_2022: parseIntSafe(norm.kuota_2022),
          kuota_2023: parseIntSafe(norm.kuota_2023),
          kuota_2024: parseIntSafe(norm.kuota_2024),
          kuota_2025: parseIntSafe(norm.kuota_2025),
          kuota_2026: parseIntSafe(norm.kuota_2026),
        });
        break;

      case 'prodi_snbt_skor':
        if (!norm.prodi_id) return;
        cleaned.push({
          prodi_id: String(norm.prodi_id).trim(),
          pu: parseNum(norm.pu),
          ppu: parseNum(norm.ppu),
          pbm: parseNum(norm.pbm),
          pk: parseNum(norm.pk),
          lbi_saintek: parseNum(norm.lbi_saintek),
          lbi_soshum: parseNum(norm.lbi_soshum),
          lbe: parseNum(norm.lbe),
          pm: parseNum(norm.pm),
          average: parseNum(norm.average),
        });
        break;

      case 'prodi_skd_kuota_skor':
        if (!norm.prodi_id) return;
        cleaned.push({
          prodi_id: String(norm.prodi_id).trim(),
          kuota_formasi: parseIntSafe(norm.kuota_formasi),
          kuota_lanjutan: parseIntSafe(norm.kuota_lanjutan),
          peserta: parseIntSafe(norm.peserta),
          nilai_max: parseNum(norm.nilai_max),
          nilai_min: parseNum(norm.nilai_min),
        });
        break;

      case 'ptn_mandiri_rows':
        if (!norm.id || !norm.nama_jalur) return;
        cleaned.push({
          id: String(norm.id).trim(),
          kampus_id: norm.kampus_id ? String(norm.kampus_id).trim() : null,
          nama_jalur: String(norm.nama_jalur).trim(),
          jenis_jalur: norm.jenis_jalur ? String(norm.jenis_jalur).trim() : null,
          program: parseJsonSafe(norm.program),
          tipe_ujian: norm.tipe_ujian ? String(norm.tipe_ujian).trim() : null,
          skema: norm.skema ? String(norm.skema).trim() : null,
          materi_ids: parseJsonSafe(norm.materi_ids),
          attachment: parseJsonSafe(norm.attachment),
          biaya: parseIntSafe(norm.biaya),
          biaya_max: parseIntSafe(norm.biaya_max ?? norm.biaya_maxx),
          prodi_select: parseIntSafe(norm.prodi_select),
          is_dynamic: parseBool(norm.is_dynamic),
          kuota_prodi: parseJsonSafe(norm.kuota_prodi),
          keterangan: norm.keterangan ? String(norm.keterangan).trim() : null,
          syarat: norm.syarat ? String(norm.syarat).trim() : null,
          pendaftaran_start: parseExcelDate(norm.pendaftaran_start),
          pendaftaran_end: parseExcelDate(norm.pendaftaran_end),
          ujian1_start: parseExcelDate(norm.ujian1_start),
          ujian1_end: parseExcelDate(norm.ujian1_end),
          ujian1_keterangan: norm.ujian1_keterangan ? String(norm.ujian1_keterangan).trim() : null,
          pengumuman1: parseExcelDate(norm.pengumuman1),
          pengumuman1_keterangan: norm.pengumuman1_keterangan ? String(norm.pengumuman1_keterangan).trim() : null,
          ujian2_start: parseExcelDate(norm.ujian2_start),
          ujian2_end: parseExcelDate(norm.ujian2_end),
          ujian2_keterangan: norm.ujian2_keterangan ? String(norm.ujian2_keterangan).trim() : null,
          pengumuman2: parseExcelDate(norm.pengumuman2),
          pengumuman2_keterangan: norm.pengumuman2_keterangan ? String(norm.pengumuman2_keterangan).trim() : null,
          web_jalur: norm.web_jalur ? String(norm.web_jalur).trim() : null,
          prediksi_pendaftaran_start: parseExcelDate(norm.prediksi_pendaftaran_start),
          prediksi_pendaftaran_end: parseExcelDate(norm.prediksi_pendaftaran_end),
          prediksi_ujian1_start: parseExcelDate(norm.prediksi_ujian1_start),
          prediksi_ujian1_end: parseExcelDate(norm.prediksi_ujian1_end),
          prediksi_ujian1_keterangan: norm.prediksi_ujian1_keterangan ? String(norm.prediksi_ujian1_keterangan).trim() : null,
          prediksi_pengumuman1: parseExcelDate(norm.prediksi_pengumuman1),
          prediksi_pengumuman1_keterangan: norm.prediksi_pengumuman1_keterangan ? String(norm.prediksi_pengumuman1_keterangan).trim() : null,
          prediksi_ujian2_start: parseExcelDate(norm.prediksi_ujian2_start),
          prediksi_ujian2_end: parseExcelDate(norm.prediksi_ujian2_end),
          prediksi_ujian2_keterangan: norm.prediksi_ujian2_keterangan ? String(norm.prediksi_ujian2_keterangan).trim() : null,
          prediksi_pengumuman2: parseExcelDate(norm.prediksi_pengumuman2),
          prediksi_pengumuman2_keterangan: norm.prediksi_pengumuman2_keterangan ? String(norm.prediksi_pengumuman2_keterangan).trim() : null,
        });
        break;

      case 'siswa_list':
        if (!norm.id || !norm.nama) {
          warnings.push(`Baris ${idx + 2}: id/nama kosong (dilewati).`);
          return;
        }
        cleaned.push({
          id: Number(norm.id),
          nama: String(norm.nama).trim(),
          program: norm.program || null,
          kelas: norm.kelas || null,
          kurikulum: norm.kurikulum === 'k13' ? 'k13' : 'merdeka',
          email: norm.email || null,
          nama_akun: norm.nama_akun || null,
          nama_akun_default: norm.nama_akun_default || null,
          tanggal_masuk: parseExcelDate(norm.tanggal_masuk),
        });
        break;

      case 'riwayat_to':
        if (!norm.paket_to) return;
        const paketStr = String(norm.paket_to);
        const upperPaket = paketStr.toUpperCase();
        const jenis =
        norm.jenis_to ||
        (upperPaket.includes('SKD') ? 'SKD' : upperPaket.includes('TKA') ? 'TKA' : 'UTBK');
        cleaned.push({
          id_siswa: parseIntSafe(norm.id_siswa),
          nama: norm.nama || null,
          lokasi_cabang: norm.lokasi_cabang || null,
          jenis_to: jenis,
          paket_to: paketStr,
          tanggal_to: parseExcelDate(norm.tanggal_to),
          total_benar: parseIntSafe(norm.total_benar) ?? 0,
          pengerjaan: parseJsonSafe(norm.pengerjaan),
          skor: parseScoreJson(norm.skor),
        });
        break;

      default:
        // siswa_capaian, siswa_tugas, siswa_sikap_aktif, siswa_catatan, siswa_presensi, soal_id
        if (targetTable !== 'soal_id') {
          if (!norm.id_siswa && norm.id) norm.id_siswa = norm.id;
          delete norm.nama_siswa;
          delete norm.nama;
          delete norm.id;
        }
        if (norm.periode) norm.periode = parseExcelDate(norm.periode);
        if (norm.tanggal) norm.tanggal = parseExcelDate(norm.tanggal);
        if (norm.tanggal_akhir) norm.tanggal_akhir = parseExcelDate(norm.tanggal_akhir);
        if (norm.tanggal_kumpul) {
          const parsedDate = parseExcelDate(norm.tanggal_kumpul);
          if (!parsedDate) warnings.push(`Baris ${idx + 2}: tanggal_kumpul tidak valid (diset null).`);
          norm.tanggal_kumpul = parsedDate;
        }
        cleaned.push(norm);
        break;
    }
  });

  // Deduplikasi otomatis berdasarkan conflictKey
  const cfg = TABLE_CONFIGS.find((t) => t.value === targetTable);
  let finalRows = cleaned;

  if (cfg?.conflictKey) {
    const keys = cfg.conflictKey.split(',');
    const uniqueMap = new Map<string, Record<string, unknown>>();
    let duplicateCount = 0;

    cleaned.forEach((item) => {
      const keyValues = keys.map((k) => item[k]);
      if (keyValues.some((v) => v === null || v === undefined || v === '')) return;
      const compositeKey = keyValues.join('::');
      if (uniqueMap.has(compositeKey)) duplicateCount++;
      uniqueMap.set(compositeKey, item);
    });

    finalRows = Array.from(uniqueMap.values());
    if (duplicateCount > 0) {
      warnings.push(`${duplicateCount} baris duplikat pada (${cfg.conflictKey}) otomatis digabungkan.`);
    }
  }

  return { rows: finalRows, warnings: warnings.slice(0, 10), foundSheet: true };
}