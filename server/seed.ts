import { db, addDocumentVersion } from './db.ts';
import {
  BUKU_KERJA_SUPERVISION_DEFAULTS,
  OFFICIAL_PRINCIPAL_NAME,
  OFFICIAL_PRINCIPAL_NIP,
  buildPoncol3Schedules,
} from './poncol3_schedule.ts';
import { buildMagetanJatimCalendarTemplates } from '../src/utils/pekanEfektif.ts';
import { buildBankSoalAndRubrikPack } from './bank_soal_rubrik_pack.ts';

export function seedDemoDataIfEmpty(): void {
  const existingSchool = db.prepare(`SELECT COUNT(*) AS cnt FROM schools`).get() as { cnt: number };
  if (existingSchool.cnt > 0) {
    return;
  }

  const now = new Date().toISOString();
  const schoolId = 'sch_contoh_01';
  const yearId = 'ay_2026_2027';
  const classId = 'cls_5a_2026';
  const teacherId = 'tch_wali_5a';

  const school = {
    id: schoolId,
    name: 'SD Negeri Poncol 3',
    npsn: '',
    address: 'Desa Poncol Kecamatan Poncol, Kabupaten Magetan',
    village: 'Poncol',
    district: 'Kecamatan Poncol',
    regency: 'Kabupaten Magetan',
    province: 'Jawa Timur',
    postalCode: '633632',
    phone: '-',
    email: 'sdnponcoltigaa@gmail.com',
    principalName: OFFICIAL_PRINCIPAL_NAME,
    principalNip: OFFICIAL_PRINCIPAL_NIP,
    letterheadTitle: 'PEMERINTAH KABUPATEN MAGETAN',
    letterheadSubtitle: '',
    dateFormat: 'dd-mm-yyyy',
    defaultPaperSize: 'F4',
    defaultMarginMm: 18,
    retentionYears: 5,
    requirePrincipalApproval: false,
    isDemoData: false,
  };
  db.prepare(`INSERT INTO schools (id, data_json, updated_at) VALUES (?, ?, ?)`).run(
    schoolId,
    JSON.stringify(school),
    now
  );

  const teacher = {
    id: teacherId,
    schoolId,
    fullName: 'Guru / Wali Kelas V-A, S.Pd.',
    nipNuptk: '-',
    position: 'Guru / Wali Kelas V-A SD Negeri Poncol 3',
    workEmail: 'guru.kelas5@sdnponcol3.sch.id',
    workPhone: '-',
    signatureLabel: 'Guru Kelas V-A',
  };
  db.prepare(`INSERT INTO teachers (id, school_id, data_json, updated_at) VALUES (?, ?, ?, ?)`).run(
    teacherId,
    schoolId,
    JSON.stringify(teacher),
    now
  );

  const academicYear = {
    id: yearId,
    schoolId,
    name: '2026/2027',
    startDate: '2026-07-13',
    endDate: '2027-06-18',
    semester1Start: '2026-07-13',
    semester1End: '2026-12-23',
    semester2Start: '2027-01-04',
    semester2End: '2027-06-18',
    activeSemester: 1 as const,
    isActive: true,
    allowOverlapOverride: false,
  };
  db.prepare(
    `INSERT INTO academic_years (id, school_id, name, is_active, active_semester, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(yearId, schoolId, '2026/2027', 1, 1, JSON.stringify(academicYear), now);

  const classroom = {
    id: classId,
    schoolId,
    academicYearId: yearId,
    gradeLevel: 'V',
    rombelName: 'V-A',
    phase: 'Fase C',
    homeroomTeacherId: teacherId,
    homeroomTeacherName: teacher.fullName,
    roomName: 'Ruang 5A',
    learningDaysPerWeek: 5,
    passingPolicyLabel: 'Kriteria Ketercapaian Tujuan Pembelajaran (KKTP) Satuan Pendidikan',
    passingThreshold: 75,
  };
  db.prepare(
    `INSERT INTO classrooms (id, school_id, academic_year_id, rombel_name, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(classId, schoolId, yearId, 'V-A', JSON.stringify(classroom), now);

  const subjects = [
    { id: 'sub_pkn', code: 'PP-V', name: 'Pendidikan Pancasila', weeklyHours: 4, category: 'Wajib', localContentNote: '' },
    { id: 'sub_bind', code: 'BIN-V', name: 'Bahasa Indonesia', weeklyHours: 6, category: 'Wajib', localContentNote: '' },
    { id: 'sub_mat', code: 'MAT-V', name: 'Matematika', weeklyHours: 5, category: 'Wajib', localContentNote: '' },
    { id: 'sub_ipas', code: 'IPAS-V', name: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)', weeklyHours: 5, category: 'Wajib', localContentNote: '' },
    { id: 'sub_seni', code: 'SR-V', name: 'Seni Rupa', weeklyHours: 3, category: 'Seni dan Budaya', localContentNote: 'Cabang Seni Budaya pilihan SDN Poncol 3' },
    { id: 'sub_bing', code: 'BING-V', name: 'Bahasa Inggris', weeklyHours: 2, category: 'Bahasa Inggris', localContentNote: 'Sesuai struktur kurikulum Kelas V SDN Poncol 3' },
    { id: 'sub_mulok', code: 'ML-V', name: 'Muatan Lokal Bahasa Jawa', weeklyHours: 2, category: 'Muatan Lokal', localContentNote: 'Bahasa Jawa (Pergub Jawa Timur / Kab. Magetan)' },
    { id: 'sub_kka', code: 'KKA-V', name: 'Koding dan Kecerdasan Artifisial', weeklyHours: 2, category: 'Pilihan / Koding & KA', localContentNote: 'Mapel resmi jadwal Kelas V SDN Poncol 3' },
  ];

  for (const s of subjects) {
    const obj = {
      id: s.id,
      schoolId,
      academicYearId: yearId,
      name: s.name,
      code: s.code,
      phase: 'Fase C',
      weeklyHours: s.weeklyHours,
      teacherName: teacher.fullName,
      category: s.category,
      localContentNote: s.localContentNote,
      isActive: true,
    };
    db.prepare(
      `INSERT INTO subjects (id, school_id, academic_year_id, code, name, is_active, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(s.id, schoolId, yearId, s.code, s.name, 1, JSON.stringify(obj), now);
  }

  const students = [
    { id: 'stu_01', code: 'V-A-01', nis: '2026501', nisn: '0150000001 (Demo)', name: 'Adinda Putri Pratama', gender: 'P', birth: '2015-03-14', guardian: 'Ibu Sari Pratama', rel: 'Ibu', phone: '0813-0001-0001', note: 'Aktif berdiskusi dalam kelompok kecil.' },
    { id: 'stu_02', code: 'V-A-02', nis: '2026502', nisn: '0150000002 (Demo)', name: 'Bagas Saputra', gender: 'L', birth: '2015-05-22', guardian: 'Bapak Hendra Saputra', rel: 'Ayah', phone: '0813-0001-0002', note: 'Memerlukan pendampingan membaca soal cerita panjang.' },
    { id: 'stu_03', code: 'V-A-03', nis: '2026503', nisn: '0150000003 (Demo)', name: 'Citra Lestari', gender: 'P', birth: '2015-01-09', guardian: 'Ibu Dewi Lestari', rel: 'Ibu', phone: '0813-0001-0003', note: '' },
    { id: 'stu_04', code: 'V-A-04', nis: '2026504', nisn: '0150000004 (Demo)', name: 'Dimas Prakoso', gender: 'L', birth: '2015-07-19', guardian: 'Bapak Agus Prakoso', rel: 'Ayah', phone: '0813-0001-0004', note: 'Menunjukkan minat tinggi pada eksperimen IPAS.' },
    { id: 'stu_05', code: 'V-A-05', nis: '2026505', nisn: '0150000005 (Demo)', name: 'Eka Rahmawati', gender: 'P', birth: '2015-09-02', guardian: 'Ibu Rina Rahmawati', rel: 'Ibu', phone: '0813-0001-0005', note: '' },
    { id: 'stu_06', code: 'V-A-06', nis: '2026506', nisn: '0150000006 (Demo)', name: 'Fajar Nugroho', gender: 'L', birth: '2015-11-28', guardian: 'Bapak Budi Nugroho', rel: 'Ayah', phone: '0813-0001-0006', note: 'Perlu penguatan konsep pecahan berpenyebut berbeda.' },
    { id: 'stu_07', code: 'V-A-07', nis: '2026507', nisn: '0150000007 (Demo)', name: 'Gita Permata', gender: 'P', birth: '2015-04-11', guardian: 'Ibu Ratna Permata', rel: 'Ibu', phone: '0813-0001-0007', note: '' },
    { id: 'stu_08', code: 'V-A-08', nis: '2026508', nisn: '0150000008 (Demo)', name: 'Hendra Wijaya', gender: 'L', birth: '2015-06-30', guardian: 'Bapak Joko Wijaya', rel: 'Ayah', phone: '0813-0001-0008', note: '' },
  ];

  for (const st of students) {
    const obj = {
      id: st.id,
      schoolId,
      classroomId: classId,
      academicYearId: yearId,
      internalCode: st.code,
      nis: st.nis,
      nisn: st.nisn,
      fullName: st.name,
      gender: st.gender,
      birthDate: st.birth,
      entryYear: '2022',
      guardianName: st.guardian,
      guardianRelation: st.rel,
      guardianContact: st.phone,
      supportNeedNote: st.note,
      supportRestricted: Boolean(st.note),
      status: 'aktif',
    };
    db.prepare(
      `INSERT INTO students (id, school_id, classroom_id, academic_year_id, internal_code, nis, nisn, full_name, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(st.id, schoolId, classId, yearId, st.code, st.nis, st.nisn, st.name, 'aktif', JSON.stringify(obj), now);
  }

  // Calendar events (Kaldik Provinsi Jawa Timur, Kab. Magetan & SKB 3 Menteri)
  const calEvents = [
    ...buildMagetanJatimCalendarTemplates(academicYear, 1).map((ev, idx) => ({
      id: `cal_jatim_s1_${String(idx + 1).padStart(2, '0')}`,
      ...ev,
    })),
    ...buildMagetanJatimCalendarTemplates(academicYear, 2).map((ev, idx) => ({
      id: `cal_jatim_s2_${String(idx + 1).padStart(2, '0')}`,
      ...ev,
    })),
  ];
  for (const ev of calEvents) {
    const obj = { schoolId, academicYearId: yearId, ...ev };
    db.prepare(
      `INSERT INTO calendar_events (id, school_id, academic_year_id, semester, date, day_type, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(ev.id, schoolId, yearId, ev.semester, ev.date, ev.dayType, JSON.stringify(obj), now);
  }

  // Schedules (Resmi SDN Poncol 3 Kelas V)
  const schedules = buildPoncol3Schedules({
    classroomId: classId,
    academicYearId: yearId,
    homeroomTeacherName: teacher.fullName,
    roomName: 'Ruang 5A',
  });
  for (const sc of schedules) {
    db.prepare(
      `INSERT INTO schedules (id, classroom_id, academic_year_id, day_of_week, start_time, subject_id, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(sc.id, classId, yearId, sc.dayOfWeek, sc.startTime, sc.subjectId, JSON.stringify(sc), now);
  }

  for (const bk of BUKU_KERJA_SUPERVISION_DEFAULTS) {
    const supId = `sup_${yearId}_s1_b${bk.bookNumber}`;
    const supObj = {
      id: supId,
      schoolId,
      academicYearId: yearId,
      semester: 1,
      bookNumber: bk.bookNumber,
      bookTitle: bk.bookTitle,
      supervisorName: OFFICIAL_PRINCIPAL_NAME,
      supervisorNip: OFFICIAL_PRINCIPAL_NIP,
      supervisionDate: '',
      status: 'Belum Diperiksa',
      checklistItems: bk.checklistLabels.map((label) => ({ label, checked: false })),
      notes: '',
      followUp: '',
      updatedAt: now,
    };
    db.prepare(
      `INSERT INTO supervision_records (id, school_id, academic_year_id, semester, book_number, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(supId, schoolId, yearId, 1, bk.bookNumber, supObj.status, JSON.stringify(supObj), now);
  }

  // Class duties
  const duties = [
    { id: 'dut_01', title: 'Pengelolaan Administrasi Wali Kelas V-A', category: 'Wali Kelas', scheduleText: 'Harian / Mingguan', description: 'Memantau presensi, catatan perkembangan, dan komunikasi orang tua kelas V-A.', documentRef: 'SK Pembagian Tugas Guru SD Negeri Poncol 3', isActive: true, obligationCategory: 'kebijakan_daerah_sekolah' },
    { id: 'dut_02', title: 'Piket Penyambutan Pagi Hari Selasa', category: 'Piket', scheduleText: 'Selasa, 06:45 - 07:15', description: 'Menyambut kedatangan peserta didik di gerbang sekolah.', documentRef: 'Jadwal Piket Semester 1', isActive: true, obligationCategory: 'kebijakan_daerah_sekolah' },
    { id: 'dut_03', title: 'Pendampingan Literasi 15 Menit Sebelum Belajar', category: 'Kegiatan Rutin', scheduleText: 'Senin - Kamis, 07:15 - 07:30', description: 'Membaca buku non-pelajaran dan diskusi ringkas bersama murid.', documentRef: 'Program Literasi Sekolah', isActive: true, obligationCategory: 'alat_bantu_direkomendasikan' },
  ];
  for (const d of duties) {
    const obj = { schoolId, academicYearId: yearId, classroomId: classId, ...d };
    db.prepare(
      `INSERT INTO class_duties (id, school_id, academic_year_id, classroom_id, is_active, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(d.id, schoolId, yearId, classId, 1, JSON.stringify(obj), now);
  }

  // KSP & CP References (clearly marked as demo needing official verification)
  const kspRef = {
    id: 'cur_ksp_01',
    schoolId,
    academicYearId: yearId,
    docType: 'KSP',
    subjectId: null,
    subjectName: 'Dokumen Induk Satuan Pendidikan',
    title: 'Kurikulum Satuan Pendidikan (KSP) SD Negeri Poncol 3 2026/2027',
    phase: 'Fase C',
    element: 'Visi, Misi & Pengorganisasian Pembelajaran',
    statementText: 'Dokumen referensi struktur kurikulum, muatan lokal, pembiasaan, dan kokurikuler yang ditetapkan satuan pendidikan.',
    competencyScope: 'Kelas I s.d. VI (Fokus Kelas V pada Fase C)',
    summaryVision: 'Mewujudkan peserta didik yang beriman, bernalar kritis, kreatif, kolaboratif, dan peduli lingkungan (Contoh Visi Sekolah).',
    summaryMission: 'Menyelenggarakan pembelajaran mendalam yang berkesadaran, bermakna, dan menggembirakan sesuai karakteristik murid.',
    summaryOrganization: 'Intrakurikuler berbasis mata pelajaran Fase C, Kokurikuler lintas mapel, dan pembiasaan budaya positif sekolah.',
    sourceDoc: 'Dokumen KSP Sekolah (Data Demo)',
    sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    version: 'v1.0-demo',
    enactmentDate: '2026-07-01',
    verifiedDate: '',
    isVerified: false,
    status: 'Draf',
    revisionNote: 'Tandai dan unggah dokumen KSP resmi sekolah setelah disahkan kepala sekolah.',
  };
  db.prepare(
    `INSERT INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(kspRef.id, schoolId, yearId, 'KSP', null, kspRef.status, JSON.stringify(kspRef), now);

  const cpRefs = [
    {
      id: 'cp_mat_01',
      subjectId: 'sub_mat',
      subjectName: 'Matematika',
      title: 'CP Fase C — Bilangan (Data Demo, Perlu Verifikasi Resmi)',
      element: 'Bilangan',
      statementText: 'Catatan Demo: Pada akhir Fase C (Kelas V dan VI), peserta didik menunjukkan pemahaman bilangan cacah besar serta melakukan operasi hitung pecahan dan desimal dalam konteks pemecahan masalah. Guru wajib memverifikasi rumusan resmi pada portal Kurikulum Kemendikdasmen/JDIH.',
      competencyScope: 'Fase C mencakup Kelas V dan VI; bagian bilangan cacah s.d. 1.000.000 & pecahan dasar dipetakan ke Kelas V.',
      sourceDoc: 'Data Demo Storyboard — Perlu Verifikasi Sumber Resmi',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_bind_01',
      subjectId: 'sub_bind',
      subjectName: 'Bahasa Indonesia',
      title: 'CP Fase C — Membaca dan Memirsa (Data Demo, Perlu Verifikasi Resmi)',
      element: 'Membaca dan Memirsa',
      statementText: 'Catatan Demo: Pada akhir Fase C (Kelas V dan VI), peserta didik mampu membaca kata-kata dengan berbagai pola kombinasi huruf dengan fasih serta memahami informasi dan kosakata baru dari teks nonsastra maupun sastra. Verifikasi redaksi resmi sebelum penetapan dokumen final.',
      competencyScope: 'Fase C mencakup Kelas V dan VI; analisis ide pokok dan informasi tersurat/tersirat teks informasional dipetakan ke Kelas V.',
      sourceDoc: 'Data Demo Storyboard — Perlu Verifikasi Sumber Resmi',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_ipas_01',
      subjectId: 'sub_ipas',
      subjectName: 'IPAS',
      title: 'CP Fase C — Pemahaman IPAS (Data Demo, Perlu Verifikasi Resmi)',
      element: 'Pemahaman IPAS',
      statementText: 'Catatan Demo: Pada akhir Fase C (Kelas V dan VI), peserta didik memahami sistem organ tubuh manusia, hubungan antar komponen ekosistem, serta fenomena cahaya dan bunyi dalam kehidupan sehari-hari. Verifikasi redaksi resmi pada regulasi berlaku.',
      competencyScope: 'Fase C mencakup Kelas V dan VI; topik sifat cahaya, bunyi, dan ekosistem sederhana dipetakan untuk Kelas V.',
      sourceDoc: 'Data Demo Storyboard — Perlu Verifikasi Sumber Resmi',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
  ];
  for (const cp of cpRefs) {
    const obj = {
      ...cp,
      schoolId,
      academicYearId: yearId,
      docType: 'CP',
      phase: 'Fase C',
      summaryVision: '',
      summaryMission: '',
      summaryOrganization: '',
      version: 'v1.0-demo',
      enactmentDate: '2026-07-13',
      verifiedDate: '',
      isVerified: false,
      status: 'Draf',
      revisionNote: 'Data contoh untuk pengujian; silakan verifikasi dengan naskah CP resmi.',
    };
    db.prepare(
      `INSERT INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(cp.id, schoolId, yearId, 'CP', cp.subjectId, 'Draf', JSON.stringify(obj), now);
  }

  // CP Analyses
  const analyses = [
    { id: 'ana_mat_01', cpId: 'cp_mat_01', subjectId: 'sub_mat', element: 'Bilangan', competency: 'Membandingkan, mengurutkan, dan menyelesaikan operasi pecahan', contentConcept: 'Pecahan senilai, penjumlahan & pengurangan pecahan berpenyebut berbeda', prerequisite: 'Pemahaman pecahan sederhana dan kelipatan bilangan cacah (Kelas IV)', learningContext: 'Pembagian bahan makanan, resep masakan, dan pengukuran sederhana', achievementEvidence: 'Murid dapat memodelkan dan menghitung penjumlahan pecahan berbeda penyebut dengan tepat', teacherNotes: 'Target Kelas V difokuskan pada pecahan & bilangan cacah sampai 100.000/1.000.000; rasio lanjutan dibagi ke Kelas VI.' },
    { id: 'ana_bind_01', cpId: 'cp_bind_01', subjectId: 'sub_bind', element: 'Membaca dan Memirsa', competency: 'Mengidentifikasi ide pokok dan informasi penting dalam teks informasional', contentConcept: 'Paragraf deduktif/induktif, kalimat utama, dan ringkasan teks', prerequisite: 'Membaca lancar teks pendek dan menemukan fakta eksplisit', learningContext: 'Teks bacaan bertema lingkungan sekolah dan budaya daerah', achievementEvidence: 'Murid menuliskan ide pokok tiap paragraf dan membuat ringkasan 3-5 kalimat', teacherNotes: 'Fokus Kelas V pada teks informasional 3-4 paragraf.' },
    { id: 'ana_ipas_01', cpId: 'cp_ipas_01', subjectId: 'sub_ipas', element: 'Pemahaman IPAS', competency: 'Menyelidiki sifat-sifat cahaya dan keterkaitannya dengan indra penglihatan', contentConcept: 'Merambat lurus, dipantulkan, dibiaskan, diuraikan', prerequisite: 'Pengamatan benda terang/gelap dan sumber cahaya di sekitar', learningContext: 'Eksperimen sederhana menggunakan senter, cermin datar, dan gelas berisi air', achievementEvidence: 'Laporan hasil percobaan sederhana disertai penjelasan sifat cahaya', teacherNotes: 'Bagian sistem tata surya dan energi lanjutan dapat dialokasikan ke Kelas VI.' },
  ];
  for (const a of analyses) {
    db.prepare(`INSERT INTO cp_analyses (id, cp_id, subject_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
      a.id,
      a.cpId,
      a.subjectId,
      JSON.stringify(a),
      now
    );
  }

  // Learning Objectives (TP)
  const tps = [
    { id: 'tp_mat_01', subjectId: 'sub_mat', cpId: 'cp_mat_01', code: 'TP.MAT.5.1', semesterTarget: 1, element: 'Bilangan', statement: 'Peserta didik dapat membaca, menulis, dan membandingkan bilangan cacah sampai 100.000 dalam konteks kehidupan sehari-hari.', measurableVerb: 'membandingkan', singleFocus: 'Nilai tempat bilangan cacah s.d. 100.000', competency: 'Membaca, menulis, membandingkan bilangan', material: 'Bilangan cacah s.d. 100.000', prerequisite: 'Bilangan cacah s.d. 10.000', evidenceIndicator: 'Menyusun urutan harga barang atau jumlah penduduk dengan benar', estimatedHours: 10, status: 'Aktif' },
    { id: 'tp_mat_02', subjectId: 'sub_mat', cpId: 'cp_mat_01', code: 'TP.MAT.5.2', semesterTarget: 1, element: 'Bilangan', statement: 'Peserta didik dapat menghitung penjumlahan dan pengurangan pecahan berpenyebut berbeda menggunakan model visual dan langkah matematis.', measurableVerb: 'menghitung', singleFocus: 'Operasi hitung pecahan berpenyebut berbeda', competency: 'Menyamakan penyebut dan menjumlahkan/mengurangkan pecahan', material: 'Pecahan biasa dan campuran', prerequisite: 'Pecahan senilai dan KPK dua bilangan', evidenceIndicator: 'Menyelesaikan 4 dari 5 soal pemecahan masalah pecahan dengan tepat', estimatedHours: 15, status: 'Aktif' },
    { id: 'tp_bind_01', subjectId: 'sub_bind', cpId: 'cp_bind_01', code: 'TP.BIN.5.1', semesterTarget: 1, element: 'Membaca dan Memirsa', statement: 'Peserta didik dapat mengidentifikasi ide pokok dan kalimat pendukung pada teks informasional minimal 3 paragraf.', measurableVerb: 'mengidentifikasi', singleFocus: 'Ide pokok teks informasional', competency: 'Menemukan ide pokok dan meringkas informasi', material: 'Teks informasional dan paragraf utama', prerequisite: 'Membaca pemahaman teks sederhana', evidenceIndicator: 'Peta pikiran ide pokok yang sesuai dengan isi teks', estimatedHours: 12, status: 'Aktif' },
    { id: 'tp_ipas_01', subjectId: 'sub_ipas', cpId: 'cp_ipas_01', code: 'TP.IPAS.5.1', semesterTarget: 1, element: 'Pemahaman IPAS', statement: 'Peserta didik dapat membuktikan sifat-sifat cahaya melalui percobaan sederhana dan mengaitkannya dengan cara kerja mata.', measurableVerb: 'membuktikan', singleFocus: 'Sifat-sifat cahaya melalui percobaan', competency: 'Melakukan percobaan dan menyimpulkan sifat cahaya', material: 'Cahaya merambat lurus, memantul, membiaskan', prerequisite: 'Mengidentifikasi sumber-sumber cahaya', evidenceIndicator: 'Lembar pengamatan percobaan cahaya yang lengkap dan faktual', estimatedHours: 15, status: 'Aktif' },
  ];
  for (const tp of tps) {
    const obj = {
      ...tp,
      schoolId,
      academicYearId: yearId,
      phase: 'Fase C',
      gradeTarget: 'Kelas V',
    };
    db.prepare(
      `INSERT INTO learning_objectives (id, school_id, academic_year_id, subject_id, cp_id, code, semester_target, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(tp.id, schoolId, yearId, tp.subjectId, tp.cpId, tp.code, tp.semesterTarget, tp.status, JSON.stringify(obj), now);
  }

  // ATP
  const atps = [
    { id: 'atp_01', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 10, flowNotes: 'Fondasi nilai tempat sebelum operasi pecahan', status: 'Siap digunakan' },
    { id: 'atp_02', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_02', orderIndex: 2, prerequisiteTpCode: 'TP.MAT.5.1', allocatedHours: 15, flowNotes: 'Dilanjutkan setelah konsep bilangan dan kelipatan mantap', status: 'Siap digunakan' },
    { id: 'atp_03', subjectId: 'sub_bind', semester: 1, tpId: 'tp_bind_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 12, flowNotes: 'Awal semester ganjil untuk penguatan literasi', status: 'Siap digunakan' },
    { id: 'atp_04', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 15, flowNotes: 'Unit 1 IPAS Kelas V Semester 1', status: 'Siap digunakan' },
  ];
  for (const a of atps) {
    const obj = { academicYearId: yearId, ...a };
    db.prepare(
      `INSERT INTO learning_sequences (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(a.id, yearId, a.subjectId, a.semester, a.tpId, a.orderIndex, a.status, JSON.stringify(obj), now);
  }

  // Prota
  const protas = [
    { id: 'prota_01', subjectId: 'sub_mat', semester: 1, orderIndex: 1, tpId: 'tp_mat_01', tpSummary: 'TP.MAT.5.1 — Bilangan Cacah s.d. 100.000', estimatedWeeks: 2, estimatedHours: 10, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - Agustus', status: 'Siap digunakan' },
    { id: 'prota_02', subjectId: 'sub_mat', semester: 1, orderIndex: 2, tpId: 'tp_mat_02', tpSummary: 'TP.MAT.5.2 — Penjumlahan & Pengurangan Pecahan', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Agustus - September', status: 'Siap digunakan' },
    { id: 'prota_03', subjectId: 'sub_ipas', semester: 1, orderIndex: 1, tpId: 'tp_ipas_01', tpSummary: 'TP.IPAS.5.1 — Sifat-sifat Cahaya', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - Agustus', status: 'Siap digunakan' },
  ];
  for (const p of protas) {
    const obj = { academicYearId: yearId, ...p };
    db.prepare(
      `INSERT INTO annual_plans (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(p.id, yearId, p.subjectId, p.semester, p.tpId, p.orderIndex, p.status, JSON.stringify(obj), now);
  }

  // Promes
  const promes = [
    { id: 'prom_01', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_01', tpSummary: 'TP.MAT.5.1 — Bilangan Cacah s.d. 100.000', weekRange: 'Minggu 2–3 Juli', dateRange: '20-07-2026 s.d. 31-07-2026', hoursAllocated: 10, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_02', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_02', tpSummary: 'TP.MAT.5.2 — Operasi Pecahan Berpenyebut Berbeda', weekRange: 'Minggu 1–3 Agustus', dateRange: '03-08-2026 s.d. 21-08-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: 'Periksa hari libur 17-08-2026 pada minggu ke-3 Agustus', status: 'Perlu revisi' },
    { id: 'prom_03', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_01', tpSummary: 'TP.IPAS.5.1 — Eksperimen Sifat Cahaya', weekRange: 'Minggu 2–4 Juli', dateRange: '20-07-2026 s.d. 07-08-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
  ];
  for (const pm of promes) {
    const obj = { academicYearId: yearId, ...pm };
    db.prepare(
      `INSERT INTO semester_plans (id, academic_year_id, subject_id, semester, tp_id, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(pm.id, yearId, pm.subjectId, pm.semester, pm.tpId, pm.status, JSON.stringify(obj), now);
  }

  // Modul Ajar Pembelajaran Mendalam
  const lessonPlan = {
    id: 'mod_mat_01',
    schoolId,
    academicYearId: yearId,
    classroomId: classId,
    subjectId: 'sub_mat',
    tpId: 'tp_mat_02',
    cpId: 'cp_mat_01',
    atpId: 'atp_02',
    title: 'Menjumlahkan Pecahan Berpenyebut Berbeda dengan Model Pita Pecahan',
    meetingNumber: 'Pertemuan 1–2',
    semester: 1,
    durationMinutes: 70,
    topic: 'Penjumlahan Pecahan Berpenyebut Berbeda',
    studentReadiness: 'Sebagian besar murid sudah memahami pecahan senilai; 2 murid perlu penguatan model gambar pecahan sebelum simbolik.',
    diagnosticLinkNote: 'Mengacu pada Asesmen Diagnostik Awal Matematika Kelas V-A.',
    deepLearningPrinciples: {
      berkesadaran: 'Murid diajak menyadari manfaat pecahan saat membagi bekal atau bahan resep di rumah secara adil.',
      bermakna: 'Menghubungkan pita pecahan konkret dengan proses menyamakan penyebut tanpa sekadar menghafal rumus kali silang.',
      menggembirakan: 'Eksplorasi kelompok kecil menggunakan kertas lipat warna-warni dan teka-teki belanja pasar.',
    },
    learningExperience: {
      memahami: {
        goal: 'Murid memahami alasan penyebut harus disamakan sebelum menjumlahkan bagian.',
        teacherActivity: 'Menunjukkan dua potongan kertas lipat ukuran 1/2 dan 1/4, memandu tanya jawab.',
        studentActivity: 'Melipat kertas untuk melihat kesetaraan 1/2 = 2/4 secara konkret.',
        starterQuestion: 'Mengapa 1 bagian dari potongan setengah dan 1 bagian dari potongan seperempat belum bisa langsung dihitung sebagai 2 bagian yang sama besar?',
        media: 'Kertas lipat warna dan papan tulis',
        minutes: 20,
        evidence: 'Murid mampu menjelaskan perbedaan ukuran bagian secara lisan/gambar.',
      },
      mengaplikasikan: {
        goal: 'Murid menerapkan penyamaan penyebut untuk menyelesaikan soal kontekstual.',
        teacherActivity: 'Membagikan LKPD kelompok dan membimbing murid yang masih butuh bantuan visual.',
        studentActivity: 'Menyelesaikan 3 masalah cerita pembagian kue & takaran air minum secara berpasangan.',
        starterQuestion: 'Penyebut berapa yang paling tepat mewakili ukuran bagian yang sama untuk kedua pecahan ini?',
        media: 'LKPD Pita Pecahan',
        minutes: 35,
        evidence: 'Hasil kerja LKPD menunjukkan gambar model dan langkah hitung yang runtut.',
      },
      merefleksikan: {
        goal: 'Murid merefleksikan strategi yang paling membantunya memahami pecahan.',
        teacherActivity: 'Memandu diskusi kelas dan memberikan penguatan positif.',
        studentActivity: 'Menulis satu kalimat hal baru yang dipahami dan satu hal yang masih ingin ditanyakan.',
        starterQuestion: 'Bagian mana yang hari ini terasa paling jelas, dan bagian mana yang masih perlu latihan lagi?',
        media: 'Kartu refleksi murid',
        minutes: 15,
        evidence: 'Catatan refleksi singkat murid pada akhir pembelajaran.',
      },
    },
    meetingGoal: 'Murid dapat menjumlahkan dua pecahan berpenyebut berbeda (penyebut ≤ 12) menggunakan gambar model dan prosedur matematis.',
    successCriteria: 'Minimal mampu menggambarkan kesetaraan pecahan dan menuliskan langkah penjumlahan yang benar.',
    evidenceOfLearning: 'Lembar LKPD kelompok dan 2 soal cek pemahaman mandiri.',
    activities: {
      opening: 'Salam, doa, mengecek kehadiran, apersepsi pembagian buah apel, menyampaikan tujuan belajar (10 menit).',
      core: 'Eksplorasi memahami dengan kertas lipat, diskusi berpasangan mengaplikasikan pada LKPD, presentasi singkat (50 menit).',
      closing: 'Refleksi bersama, umpan balik konstruktif, dan penguatan tindak lanjut di rumah (10 menit).',
    },
    differentiation: {
      content: 'Menyediakan kartu pita pecahan bagi murid yang membutuhkan bantuan visual.',
      process: 'Pendampingan kelompok kecil terfokus saat eksplorasi penyamaan penyebut.',
      product: 'Murid boleh menyajikan jawaban dengan gambar model atau langsung simbol bilangan.',
    },
    mediaAndSources: 'Kertas lipat warna, LKPD Pita Pecahan, Buku Siswa Matematika Kelas V.',
    assessmentPlan: {
      type: 'Formatif',
      technique: 'Observasi diskusi dan pemeriksaan hasil LKPD',
      instrument: 'Rubrik Pita Pecahan & 2 soal cek pemahaman',
      followUp: 'Pendampingan 15 menit pada pertemuan berikutnya bagi murid yang belum tepat menyamakan penyebut.',
    },
    reflection: {
      studentReflection: 'Sebagian besar murid antusias melipat kertas dan lebih paham mengapa penyebut harus sama.',
      teacherReflection: 'Waktu diskusi kelompok perlu dijaga agar bagian refleksi tetap cukup 15 menit.',
      improvementNote: 'Siapkan contoh pita pecahan lebih besar di papan tulis.',
    },
    reflectiveChecklist: {
      ageAppropriate: true,
      schoolContextAligned: true,
      resourcesAvailable: true,
      deepLearningApplied: true,
    },
    status: 'Siap digunakan',
    obligationCategory: 'alat_bantu_direkomendasikan',
    updatedAt: now,
  };
  db.prepare(
    `INSERT INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(lessonPlan.id, schoolId, yearId, classId, 'sub_mat', 'tp_mat_02', 1, lessonPlan.status, JSON.stringify(lessonPlan), now);

  addDocumentVersion({
    entityType: 'LessonPlan',
    entityId: lessonPlan.id,
    title: lessonPlan.title,
    changedBy: teacher.fullName,
    changeSummary: 'Pembuatan awal modul ajar Pembelajaran Mendalam',
    snapshot: lessonPlan,
  });

  // Learning Resources (Bahan Ajar, LKPD, Media)
  const resources = [
    {
      id: 'res_lkpd_01',
      resourceType: 'lkpd',
      subjectId: 'sub_mat',
      tpId: 'tp_mat_02',
      lessonPlanId: 'mod_mat_01',
      title: 'LKPD Eksplorasi Pita Pecahan Kelas V',
      topic: 'Penjumlahan Pecahan Berpenyebut Berbeda',
      author: teacher.fullName,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Penggunaan Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Kerja Cetak (Hemat Tinta)',
      deviceRequirement: 'Tidak memerlukan perangkat digital',
      offlineFallbackNote: 'Tersedia versi cetak hitam-putih ramah fotokopi',
      lkpdTaskType: 'Pemecahan Masalah & Praktik',
      lkpdComponents: {
        goal: 'Menemukan cara menjumlahkan pecahan berpenyebut berbeda dengan gambar pita pecahan.',
        instructions: '1. Kerjakan bersama teman sebangku.\n2. Arsir pita pecahan sesuai soal.\n3. Bagi pita menjadi bagian yang sama panjang.',
        toolsMaterials: 'Pensil warna, penggaris, kertas lipat',
        stimulus: 'Ibu membuat dua jenis kue. Kue pertama membutuhkan 1/2 kg tepung dan kue kedua membutuhkan 1/4 kg tepung.',
        steps: 'Langkah 1: Gambar pita 1/2. Langkah 2: Gambar pita 1/4. Langkah 3: Lipat/bagi pita 1/2 menjadi perempatan.',
        questions: '1. Berapa total tepung yang dibutuhkan Ibu?\n2. Jika Ayah menambahkan 1/3 liter santan ke 1/6 liter air, berapa total campurannya?',
        answerSpaceNote: 'Sediakan kotak arsiran dan ruang hitung di bawah setiap soal.',
        reflection: 'Apa langkah tersulit saat menyamakan ukuran bagian?',
        rubricNote: 'Dinilai berdasarkan ketepatan model gambar dan hasil penjumlahan.',
      },
      contentSummary: 'LKPD cetak hemat tinta untuk kelas V dengan ruang jawaban terstruktur.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_ba_01',
      resourceType: 'bahan_ajar',
      subjectId: 'sub_ipas',
      tpId: 'tp_ipas_01',
      lessonPlanId: '',
      title: 'Ringkasan Materi: Mengenal Sifat-Sifat Cahaya',
      topic: 'Sifat Cahaya',
      author: teacher.fullName,
      sourceOrigin: 'Adaptasi Bahan Bacaan Guru (Verifikasi Hak Cipta)',
      licenseInfo: 'Internal Kelas — Periksa Sumber Buku',
      isSourceVerified: false,
      copyrightWarning: true,
      formatType: 'Dokumen Ringkas',
      deviceRequirement: 'Cetak / Layar Kelas',
      offlineFallbackNote: 'Dapat dibagikan dalam bentuk selebaran ringkas',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary: 'Cahaya merambat lurus, menembus benda bening, dapat dipantulkan, dibiaskan, dan diuraikan.',
      fileUrlOrRef: '',
      status: 'Draf',
      createdAt: now,
    },
    {
      id: 'res_med_01',
      resourceType: 'media',
      subjectId: 'sub_ipas',
      tpId: 'tp_ipas_01',
      lessonPlanId: '',
      title: 'Kit Alat Peraga Senter, Cermin Datar, dan Gelas Air',
      topic: 'Percobaan Cahaya',
      author: teacher.fullName,
      sourceOrigin: 'Inventaris Lab IPA Sekolah',
      licenseInfo: 'Alat Fisik Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Alat Peraga',
      deviceRequirement: 'Tanpa listrik / senter baterai',
      offlineFallbackNote: 'Sepenuhnya luring, dapat menggunakan cahaya matahari dari jendela kelas.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary: 'Digunakan pada kegiatan kelompok untuk mengamati pemantulan dan pembiasan cahaya.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
  ];
  for (const r of resources) {
    const obj = { schoolId, academicYearId: yearId, ...r };
    db.prepare(
      `INSERT INTO learning_resources (id, school_id, academic_year_id, resource_type, subject_id, tp_id, lesson_plan_id, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(r.id, schoolId, yearId, r.resourceType, r.subjectId, r.tpId, r.lessonPlanId, r.status, JSON.stringify(obj), now);
  }

  // Teaching Journal
  const journal = {
    id: 'jrn_01',
    academicYearId: yearId,
    classroomId: classId,
    subjectId: 'sub_mat',
    tpId: 'tp_mat_01',
    lessonPlanId: 'mod_mat_01',
    date: '2026-07-21',
    timeSlot: '07:30 - 09:15',
    material: 'Bilangan Cacah sampai 100.000',
    activitiesRealized: 'Murid membandingkan data jarak antar kota dan harga barang menggunakan tabel nilai tempat.',
    attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
    obstacles: 'Dua murid masih tertukar membaca angka nol pada nilai tempat ribuan.',
    followUp: 'Diberikan kartu nilai tempat tambahan pada jam istirahat/awal pertemuan berikutnya.',
    teacherConfirmedRealized: true,
    status: 'Siap digunakan',
  };
  db.prepare(
    `INSERT INTO teaching_journals (id, academic_year_id, classroom_id, subject_id, tp_id, lesson_plan_id, date, status, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(journal.id, yearId, classId, journal.subjectId, journal.tpId, journal.lessonPlanId, journal.date, journal.status, JSON.stringify(journal), now);

  // Assessments
  const assessments = [
    {
      id: 'asm_diag_01',
      subjectId: 'sub_mat',
      tpIds: ['tp_mat_01', 'tp_mat_02'],
      lessonPlanId: 'mod_mat_01',
      name: 'Asesmen Diagnostik Awal Numerasi Kelas V-A',
      assessmentType: 'Diagnostik',
      method: 'Tes Tertulis',
      date: '2026-07-16',
      technique: 'Cek pemahaman awal 5 butir singkat',
      instrumentSummary: 'Memetakan penguasaan nilai tempat dan pecahan sederhana dari Kelas IV.',
      diagnosticAspect: 'Kognitif prasyarat nilai tempat & pecahan senilai',
      diagnosticImplication: 'Menyediakan media visual pita pecahan untuk 2 murid yang memerlukan penguatan awal (bukan pelabelan permanen).',
      stageStatus: 'dianalisis',
      docStatus: 'Siap digunakan',
    },
    {
      id: 'asm_form_01',
      subjectId: 'sub_mat',
      tpIds: ['tp_mat_02'],
      lessonPlanId: 'mod_mat_01',
      name: 'Asesmen Formatif Penjumlahan Pecahan',
      assessmentType: 'Formatif',
      method: 'Produk',
      date: '2026-08-12',
      technique: 'Penilaian produk LKPD & 2 soal cek mandiri',
      instrumentSummary: 'Mengukur kemampuan menyamakan penyebut dengan gambar dan simbol.',
      diagnosticAspect: '',
      diagnosticImplication: '',
      stageStatus: 'perlu_dinilai',
      docStatus: 'Siap digunakan',
    },
    {
      id: 'asm_sum_01',
      subjectId: 'sub_ipas',
      tpIds: ['tp_ipas_01'],
      lessonPlanId: '',
      name: 'Asesmen Sumatif Unit 1: Sifat Cahaya',
      assessmentType: 'Sumatif',
      method: 'Praktik',
      date: '2026-08-20',
      technique: 'Unjuk kerja percobaan & laporan tertulis',
      instrumentSummary: 'Rubrik observasi langkah percobaan dan kesimpulan sifat cahaya.',
      diagnosticAspect: '',
      diagnosticImplication: '',
      stageStatus: 'selesai',
      docStatus: 'Siap digunakan',
    },
  ];
  for (const a of assessments) {
    const obj = { schoolId, academicYearId: yearId, classroomId: classId, ...a };
    db.prepare(
      `INSERT INTO assessments (id, school_id, academic_year_id, classroom_id, subject_id, assessment_type, stage_status, doc_status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(a.id, schoolId, yearId, classId, a.subjectId, a.assessmentType, a.stageStatus, a.docStatus, JSON.stringify(obj), now);
  }

  // Bank Soal & Rubrik Kelas V (Sem 1 & 2, 8 mapel guru kelas)
  const bankPack = buildBankSoalAndRubrikPack({
    schoolId,
    teacherName: teacher.fullName,
  });
  for (const question of bankPack.questions) {
    db.prepare(
      `INSERT INTO question_items (id, school_id, subject_id, assessment_id, tp_id, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(question.id, schoolId, question.subjectId, question.assessmentId, question.tpId, JSON.stringify(question), now);
  }

  for (const rubric of bankPack.rubrics) {
    db.prepare(
      `INSERT INTO rubrics (id, school_id, subject_id, tp_id, assessment_id, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(rubric.id, schoolId, rubric.subjectId, rubric.tpId, rubric.assessmentId, rubric.status, JSON.stringify(rubric), now);
  }

  // Assessment Results
  const scores = [
    { stu: 'stu_01', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 90, cat: 'Sangat Baik', desc: 'Mandiri menyiapkan alat dan menyimpulkan sifat cahaya dengan contoh nyata.' },
    { stu: 'stu_02', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 72, cat: 'Cukup', desc: 'Mampu melakukan percobaan, masih perlu bantuan merangkai kalimat kesimpulan.' },
    { stu: 'stu_03', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 86, cat: 'Baik', desc: 'Runtutan percobaan baik dan laporan pengamatan lengkap.' },
    { stu: 'stu_04', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 92, cat: 'Sangat Baik', desc: 'Sangat teliti saat mengamati pembiasan pada gelas air.' },
    { stu: 'stu_05', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 82, cat: 'Baik', desc: 'Menunjukkan bukti pengamatan yang jelas.' },
    { stu: 'stu_06', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 68, cat: 'Perlu Bimbingan', desc: 'Perlu pendampingan menuliskan hubungan pengamatan dengan sifat pembiasan.' },
    { stu: 'stu_07', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 88, cat: 'Baik', desc: 'Aktif berkolaborasi dan kesimpulan faktual.' },
    { stu: 'stu_08', asm: 'asm_sum_01', tp: 'tp_ipas_01', score: 80, cat: 'Baik', desc: 'Mampu mempresentasikan hasil percobaan di kelas.' },
  ];
  for (const sc of scores) {
    const id = `res_${sc.asm}_${sc.stu}`;
    const obj = {
      id,
      assessmentId: sc.asm,
      studentId: sc.stu,
      tpId: sc.tp,
      numericScore: sc.score,
      categoryGrade: sc.cat,
      descriptionNote: sc.desc,
      evidenceNote: 'Lembar observasi praktik Unit 1',
      assessedDate: '2026-08-20',
      isValidated: true,
      status: 'Divalidasi',
    };
    db.prepare(
      `INSERT INTO assessment_results (id, assessment_id, student_id, tp_id, is_validated, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(id, sc.asm, sc.stu, sc.tp, 1, 'Divalidasi', JSON.stringify(obj), now);
  }

  // Remedial / Pengayaan Plan
  const remedial = {
    id: 'rem_01',
    assessmentId: 'asm_sum_01',
    tpId: 'tp_ipas_01',
    studentId: 'stu_06',
    studentName: 'Fajar Nugroho',
    planType: 'Remedial',
    strategy: 'Pendampingan',
    planDate: '2026-08-24',
    material: 'Pembiasan cahaya dengan pensil dan gelas berisi air',
    method: 'Praktik terbimbing berpasangan dan tanya jawab lisan',
    mentor: teacher.fullName,
    initialScore: 68,
    followUpScore: 80,
    outcomeNote: 'Setelah praktik ulang, murid dapat menjelaskan alasan pensil tampak patah dalam air.',
    status: 'Selesai',
  };
  db.prepare(
    `INSERT INTO remedial_plans (id, assessment_id, tp_id, student_id, plan_type, status, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(remedial.id, remedial.assessmentId, remedial.tpId, remedial.studentId, remedial.planType, remedial.status, JSON.stringify(remedial), now);

  // Attendance records (sample day)
  const attDate = '2026-08-20';
  for (const st of students) {
    const attId = `att_${attDate}_${st.id}`;
    const status = st.id === 'stu_05' ? 'Izin' : 'Hadir';
    const obj = {
      id: attId,
      classroomId: classId,
      academicYearId: yearId,
      studentId: st.id,
      date: attDate,
      sessionLabel: 'Harian',
      status,
      note: st.id === 'stu_05' ? 'Izin acara keluarga (surat wali murid)' : '',
      evidenceRef: '',
    };
    db.prepare(
      `INSERT INTO attendance_records (id, classroom_id, academic_year_id, student_id, date, session_label, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(attId, classId, yearId, st.id, attDate, 'Harian', status, JSON.stringify(obj), now);
  }

  // Student Notes (separating factual observation from interpretation)
  const stuNote = {
    id: 'note_01',
    studentId: 'stu_02',
    classroomId: classId,
    date: '2026-08-18',
    category: 'Akademik',
    context: 'Latihan soal cerita Matematika',
    factualObservation: 'Murid berhenti di kalimat kedua soal cerita dan menanyakan arti kata "selisih" sebelum melanjutkan hitungan.',
    teacherInterpretation: 'Kemampuan komputasi dasar baik, namun perlu pembiasaan memahami kosakata soal cerita.',
    teacherAction: 'Memberikan penanda kata kunci pada soal cerita secara bertahap.',
    followUp: 'Pantau kembali pada latihan pekan depan.',
    isSensitive: false,
    approvedForReport: false,
    status: 'Ditindaklanjuti',
  };
  db.prepare(
    `INSERT INTO student_notes (id, student_id, classroom_id, is_sensitive, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(stuNote.id, stuNote.studentId, classId, 0, JSON.stringify(stuNote), now);

  // Portfolio item
  const port = {
    id: 'port_01',
    studentId: 'stu_04',
    subjectId: 'sub_ipas',
    tpId: 'tp_ipas_01',
    semester: 1,
    date: '2026-08-20',
    title: 'Poster Mini Hasil Percobaan Pembiasan Cahaya',
    workType: 'Produk Belajar',
    fileOrLink: 'Arsip Rak Portofolio Kelas V-A',
    studentReflection: 'Saya senang melihat pensil terlihat bengkok di air dan menggambar arah cahayanya.',
    teacherComment: 'Penjelasan rapi dan didukung hasil pengamatan langsung.',
    shareWithParent: true,
    includeInReport: true,
  };
  db.prepare(
    `INSERT INTO portfolios (id, student_id, subject_id, tp_id, semester, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(port.id, port.studentId, port.subjectId, port.tpId, 1, JSON.stringify(port), now);

  // Parent Contact
  const contact = {
    id: 'con_01',
    studentId: 'stu_06',
    date: '2026-08-21',
    topic: 'Informasi Jadwal Pendampingan Belajar IPAS',
    factualSummary: 'Menyampaikan secara positif bahwa Fajar akan mengikuti sesi pendampingan praktik ringan selama 20 menit untuk menguatkan materi sifat cahaya.',
    channel: 'Pesan Resmi Sekolah',
    contactedParty: 'Bapak Budi Nugroho (Ayah)',
    followUp: 'Orang tua mendukung dan menanyakan kegiatan membaca di rumah.',
    status: 'selesai',
  };
  db.prepare(`INSERT INTO parent_contacts (id, student_id, status, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
    contact.id,
    contact.studentId,
    contact.status,
    JSON.stringify(contact),
    now
  );

  // Class Habit
  const habit = {
    id: 'hab_01',
    classroomId: classId,
    date: '2026-08-19',
    category: 'Literasi',
    activity: 'Pojok Baca Pagi & Berbagi Satu Kalimat Menarik',
    goal: 'Menumbuhkan kebiasaan membaca dengan gembira tanpa tekanan.',
    participants: 'Seluruh murid kelas V-A yang hadir (8 murid)',
    executionNote: 'Murid memilih buku cerita rakyat atau ensiklopedia anak selama 15 menit.',
    documentationRef: 'Catatan Harian Kelas V-A',
    reflection: 'Murid semakin antusias menceritakan isi buku kepada teman sebangku.',
  };
  db.prepare(`INSERT INTO class_habits (id, classroom_id, date, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`).run(
    habit.id,
    classId,
    habit.date,
    JSON.stringify(habit),
    now
  );

  // Co-curricular Program & Execution
  const cocur = {
    id: 'coc_01',
    schoolId,
    academicYearId: yearId,
    name: 'Projek Kokurikuler: Kebun Hijau & Pengolahan Kompos Kelas V',
    schoolPolicyBasis: 'Program Kokurikuler Satuan Pendidikan Tahun Ajaran 2026/2027',
    theme: 'Peduli Lingkungan & Gaya Hidup Berkelanjutan',
    goal: 'Membiasakan murid bekerja sama merawat tanaman kelas dan mencatat pertumbuhan secara ilmiah.',
    targetDimensions: 'Gotong Royong, Bernalar Kritis, Peduli Lingkungan (sesuai kebijakan sekolah)',
    scheduleText: 'Setiap Jumat minggu ke-2 dan ke-4',
    picName: teacher.fullName,
    crossSubjects: 'IPAS, Matematika (pengukuran tinggi tanaman), Bahasa Indonesia (laporan pengamatan)',
    activityPlan: 'Persiapan media tanam, penanaman bibit sayur, jadwal penyiraman, pengamatan mingguan, panen & pameran mini.',
    studentInvolvement: 'Dibagi menjadi 2 kelompok piket pengamatan bergiliran.',
    resourcesAndPartners: 'Polybag sekolah, bibit kangkung, komite sekolah sebagai mitra pendamping.',
    successIndicators: 'Setiap kelompok memiliki catatan pengamatan 4 minggu dan refleksi kolaborasi.',
    status: 'Siap digunakan',
  };
  db.prepare(
    `INSERT INTO cocurricular_programs (id, school_id, academic_year_id, status, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(cocur.id, schoolId, yearId, cocur.status, JSON.stringify(cocur), now);

  const cocurExec = {
    id: 'cocex_01',
    programId: 'coc_01',
    date: '2026-08-14',
    stage: 'Tahap Persiapan & Penanaman Awal',
    activity: 'Menyiapkan media tanah dan menanam bibit bersama kelompok',
    attendanceSummary: '8 murid hadir aktif',
    evidenceRef: 'Catatan Dokumentasi Internal (Persetujuan media diverifikasi)',
    mediaConsentVerified: true,
    isPrivateGallery: true,
    studentReflection: 'Seru bekerja sama membagi tugas menyiram dan mencatat tinggi awal tanaman.',
    teacherReflection: 'Perlu memastikan alat cuci tangan tersedia tepat di depan taman kelas.',
    followUp: 'Lanjutkan pengamatan minggu ke-2 pada hari Jumat berikutnya.',
  };
  db.prepare(
    `INSERT INTO cocurricular_executions (id, program_id, date, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(cocurExec.id, cocurExec.programId, cocurExec.date, JSON.stringify(cocurExec), now);

  // Teacher Reflection
  const refl = {
    id: 'refl_01',
    academicYearId: yearId,
    semester: 1,
    subjectId: 'sub_mat',
    tpId: 'tp_mat_02',
    lessonPlanId: 'mod_mat_01',
    scopeType: 'Pertemuan',
    date: '2026-08-12',
    whatWorked: 'Penggunaan kertas lipat membuat murid memahami makna pecahan senilai secara visual.',
    visibleEvidence: 'Murid mampu menjelaskan dengan kata-kata sendiri mengapa 1/2 sama dengan 2/4.',
    studentsNeedingSupport: '2 murid masih memerlukan pendampingan membagi penyebut ke kelipatan persekutuan.',
    obstacles: 'Waktu transisi ke refleksi akhir agak sempit.',
    nextChanges: 'Gunakan penanda waktu 15 menit terakhir khusus untuk refleksi kelas.',
  };
  db.prepare(
    `INSERT INTO teacher_reflections (id, academic_year_id, semester, subject_id, scope_type, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  ).run(refl.id, yearId, 1, refl.subjectId, refl.scopeType, JSON.stringify(refl), now);

  // Report Description sample
  const repDesc = {
    id: 'rep_stu01_ipas_s1',
    academicYearId: yearId,
    semester: 1,
    studentId: 'stu_01',
    subjectId: 'sub_ipas',
    finalScoreDisplay: '90 (Sangat Baik)',
    formulaExplanation: 'Nilai ditarik langsung dari Asesmen Sumatif Praktik Unit 1 yang telah divalidasi guru (bobot 100% sesuai asesmen tercatat).',
    evidenceSummary: 'TP.IPAS.5.1 (Skor 90) — Mandiri menyiapkan alat dan menyimpulkan sifat cahaya.',
    descriptionText: 'Menunjukkan penguasaan yang sangat baik dalam membuktikan sifat-sifat cahaya melalui percobaan sederhana dan menyimpulkan hasilnya berdasarkan bukti pengamatan. Terus kembangkan rasa ingin tahu saat mengaitkan konsep sains dengan kehidupan sehari-hari.',
    aiDraftUsed: false,
    teacherApproved: true,
    status: 'Siap digunakan',
    updatedAt: now,
  };
  db.prepare(
    `INSERT INTO report_descriptions (id, academic_year_id, semester, student_id, subject_id, teacher_approved, status, data_json, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(repDesc.id, yearId, 1, repDesc.studentId, repDesc.subjectId, 1, repDesc.status, JSON.stringify(repDesc), now);

  // 14 Built-in Templates (Layar 44)
  const templates = [
    { id: 'tpl_prota', name: 'Template Program Tahunan (Prota)', docKind: 'Prota', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX', 'XLSX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_promes', name: 'Template Program Semester (Promes)', docKind: 'Promes', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX', 'XLSX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_atp', name: 'Template Alur Tujuan Pembelajaran (ATP)', docKind: 'ATP', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX', 'XLSX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_modul', name: 'Template Modul Ajar Pembelajaran Mendalam', docKind: 'Modul Ajar', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_lkpd', name: 'Template LKPD Hemat Tinta Kelas V', docKind: 'LKPD', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_jurnal', name: 'Template Jurnal Mengajar Harian', docKind: 'Jurnal Mengajar', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX', 'XLSX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'kebijakan_daerah_sekolah' },
    { id: 'tpl_presensi', name: 'Template Rekap Presensi Bulanan', docKind: 'Presensi', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'XLSX', 'CSV'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'kebijakan_daerah_sekolah' },
    { id: 'tpl_kisikisi', name: 'Template Kisi-kisi Soal Terhubung TP', docKind: 'Kisi-kisi', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX', 'XLSX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_soal', name: 'Template Naskah Soal Asesmen', docKind: 'Naskah Soal', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_rubrik', name: 'Template Rubrik Penilaian Kinerja', docKind: 'Rubrik', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX', 'XLSX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_analisis', name: 'Template Analisis Hasil & Tindak Lanjut', docKind: 'Analisis Hasil', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'XLSX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'alat_bantu_direkomendasikan' },
    { id: 'tpl_rekap', name: 'Template Rekap Nilai Kelas V', docKind: 'Rekap Nilai', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'XLSX', 'CSV'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'kebijakan_daerah_sekolah' },
    { id: 'tpl_rapor', name: 'Template Draf Deskripsi Capaian Rapor', docKind: 'Rapor', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'regulasi_nasional' },
    { id: 'tpl_laporan', name: 'Template Laporan Administrasi Kelas V', docKind: 'Laporan Kelas', version: '1.0', owner: 'Sistem Bawaan', updatedAt: '2026-07-01', supportedFormats: ['PDF', 'DOCX'], isBuiltIn: true, status: 'Aktif', obligationCategory: 'kebijakan_daerah_sekolah' },
  ];
  for (const t of templates) {
    db.prepare(
      `INSERT INTO document_templates (id, doc_kind, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?)`
    ).run(t.id, t.docKind, t.status, JSON.stringify(t), now);
  }
}

export function syncOfficialKopSuratProfile(): void {
  const row = db.prepare(`SELECT id, data_json FROM schools WHERE id = ?`).get('sch_contoh_01') as
    | { id: string; data_json: string }
    | undefined;
  if (!row) return;

  try {
    const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
    let changed = false;

    const oldTitle = String(parsed.letterheadTitle || '');
    if (!oldTitle || oldTitle.includes('DINAS PENDIDIKAN, KEPEMUDAAN DAN OLAHRAGA')) {
      parsed.letterheadTitle = 'PEMERINTAH KABUPATEN MAGETAN';
      changed = true;
    }

    const oldSub = String(parsed.letterheadSubtitle || '');
    if (oldSub.includes('Kelas V (Fase C)')) {
      parsed.letterheadSubtitle = '';
      changed = true;
    }

    const oldAddr = String(parsed.address || '');
    if (!oldAddr || oldAddr.includes('Sesuaikan alamat jalan')) {
      parsed.address = 'Desa Poncol Kecamatan Poncol, Kabupaten Magetan';
      changed = true;
    }

    if (!parsed.postalCode) {
      parsed.postalCode = '633632';
      changed = true;
    }

    const oldEmail = String(parsed.email || '');
    if (!oldEmail || oldEmail === 'admin@sdnponcol3.sch.id') {
      parsed.email = 'sdnponcoltigaa@gmail.com';
      changed = true;
    }

    if (String(parsed.npsn || '').includes('Isi NPSN')) {
      parsed.npsn = '';
      changed = true;
    }

    if (parsed.defaultPaperSize === 'A4') {
      parsed.defaultPaperSize = 'F4';
      changed = true;
    }

    if (changed) {
      db.prepare(`UPDATE schools SET data_json = ?, updated_at = ? WHERE id = ?`).run(
        JSON.stringify(parsed),
        new Date().toISOString(),
        row.id
      );
    }
  } catch {
    // Abaikan jika JSON tidak valid
  }
}

