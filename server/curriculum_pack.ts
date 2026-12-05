import { addAuditLog, addDocumentVersion, db } from './db.ts';
import { buildExtraLessonPlansAndResources } from './curriculum_pack_extra.ts';
import {
  BUKU_KERJA_SUPERVISION_DEFAULTS,
  OFFICIAL_PRINCIPAL_NAME,
  OFFICIAL_PRINCIPAL_NIP,
  buildPoncol3Schedules,
} from './poncol3_schedule.ts';
import { buildMagetanJatimCalendarTemplates } from '../src/utils/pekanEfektif.ts';
import { buildBankSoalAndRubrikPack } from './bank_soal_rubrik_pack.ts';

export interface ReferencePackSummary {
  curriculumRefsAdded: number;
  analysesAdded: number;
  tpsAdded: number;
  atpsAdded: number;
  protasAdded: number;
  promesAdded: number;
  lessonPlansAdded: number;
  resourcesAdded: number;
  journalsAdded: number;
  cocurricularProgramsAdded: number;
  cocurricularExecutionsAdded: number;
  questionsAdded: number;
  rubricsAdded: number;
  totalAdded: number;
}

const DEFAULT_SCHOOL_ID = 'sch_contoh_01';
const DEFAULT_YEAR_ID = 'ay_2026_2027';
const DEFAULT_CLASS_ID = 'cls_5a_2026';
const DEFAULT_TEACHER_NAME = 'Guru / Wali Kelas V-A SD Negeri Poncol 3';

function buildReferenceData(now: string) {
  const kspRef2025 = {
    id: 'cur_ksp_01',
    schoolId: DEFAULT_SCHOOL_ID,
    academicYearId: DEFAULT_YEAR_ID,
    docType: 'KSP',
    subjectId: null,
    subjectName: 'Dokumen Induk Satuan Pendidikan',
    title: 'Kurikulum Satuan Pendidikan (KSP) SD Negeri Poncol 3 · Kelas V',
    phase: 'Fase C',
    element: 'Visi, Misi, 8 Dimensi Profil Lulusan & Pengorganisasian Pembelajaran',
    statementText:
      'Dokumen acuan pengorganisasian intrakurikuler (Fase C), kokurikuler lintas disiplin ilmu (Gerakan 7 Kebiasaan Anak Indonesia Hebat & proyek kontekstual), serta ekstrakurikuler yang mengacu pada Permendikdasmen No. 10 Tahun 2025 (SKL), Permendikdasmen No. 13 Tahun 2025 (Perubahan Kurikulum), dan Kepka BSKAP No. 046/H/KR/2025 (CP).',
    competencyScope: 'Kelas I s.d. VI · Fokus Kelas V berada pada tahun pertama Fase C (bersama Kelas VI).',
    summaryVision:
      'Membentuk peserta didik yang beriman dan bertakwa kepada Tuhan YME, berkarakter warga negara baik, bernalar kritis, kreatif, kolaboratif, mandiri, sehat, dan komunikatif (8 Dimensi Profil Lulusan — Permendikdasmen No. 10 Tahun 2025).',
    summaryMission:
      'Menyelenggarakan Pembelajaran Mendalam (Deep Learning) yang berkesadaran, bermakna, dan menggembirakan melalui pengalaman belajar memahami, mengaplikasikan, dan merefleksikan serta pembiasaan 7 Kebiasaan Anak Indonesia Hebat.',
    summaryOrganization:
      '1) Intrakurikuler mapel wajib, Bahasa Inggris, Muatan Lokal, dan pilihan Koding & Kecerdasan Artifisial; 2) Kokurikuler tematik lintas mapel berbasis proyek & pembiasaan karakter; 3) Ekstrakurikuler sesuai minat dan bakat murid.',
    sourceDoc: 'Rujukan Permendikdasmen No. 10 & 13 Tahun 2025 serta Kepka BSKAP No. 046/H/KR/2025 (Sesuaikan Naskah KSP Sekolah)',
    sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    version: 'v2.0-ref2025',
    enactmentDate: '2026-07-01',
    verifiedDate: '',
    isVerified: false,
    status: 'Draf',
    revisionNote:
      'Seluruh isi sudah disiapkan sebagai rujukan siap sunting. Sesuaikan visi, misi, muatan lokal daerah, dan tanggal penetapan sebelum disahkan Kepala Sekolah.',
  };

  const cpList = [
    {
      id: 'cp_mat_01',
      subjectId: 'sub_mat',
      subjectName: 'Matematika',
      title: 'CP Fase C — Elemen Bilangan (Rujukan Kepka BSKAP 046/H/KR/2025)',
      element: 'Bilangan',
      statementText:
        'Pada akhir Fase C (Kelas V dan VI), peserta didik dapat menunjukkan pemahaman dan intuisi bilangan (number sense) pada bilangan cacah sampai 1.000.000, melakukan operasi aritmetika pada bilangan cacah sampai 100.000, menyelesaikan masalah yang berkaitan dengan uang, KPK dan FPB, serta membandingkan, mengurutkan, dan melakukan operasi penjumlahan, pengurangan, perkalian, dan pembagian pecahan serta mengubah pecahan menjadi desimal dan persen. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: bilangan cacah s.d. 100.000 (pengenalan hingga 1.000.000), KPK & FPB, penjumlahan/pengurangan pecahan berbeda penyebut, serta desimal dasar. Kelas VI melanjutkan perkalian/pembagian pecahan, persen lanjutan, dan rasio.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_mat_02',
      subjectId: 'sub_mat',
      subjectName: 'Matematika',
      title: 'CP Fase C — Elemen Aljabar, Pengukuran, Geometri & Analisis Data',
      element: 'Aljabar, Pengukuran, Geometri & Data',
      statementText:
        'Pada akhir Fase C, peserta didik dapat mengisi nilai yang belum diketahui dalam kalimat matematika penjumlahan, pengurangan, perkalian, dan pembagian bilangan cacah; menentukan keliling dan luas berbagai bentuk bangun datar serta gabungannya; menghitung durasi waktu dan besar sudut; mengkonstruksi dan mengurai bangun ruang (kubus, balok, dan gabungannya); menentukan lokasi pada peta berpetak; serta mengurutkan, membandingkan, menyajikan, dan menganalisis data dalam tabel frekuensi, piktogram, dan diagram batang. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: keliling & luas bangun datar sederhana/gabungan, besar sudut, pengenalan jaring-jaring dan volume kubus/balok, serta piktogram & diagram batang. Kelas VI fokus: volume bangun gabungan, koordinat/simetri lanjutan, dan peluang.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_bind_01',
      subjectId: 'sub_bind',
      subjectName: 'Bahasa Indonesia',
      title: 'CP Fase C — Elemen Membaca dan Memirsa (Rujukan Kepka BSKAP 046/H/KR/2025)',
      element: 'Membaca dan Memirsa',
      statementText:
        'Pada akhir Fase C, peserta didik mampu membaca kata-kata dengan berbagai pola kombinasi huruf dalam kata dengan fasih dan indah; memahami informasi dan kosakata baru yang memiliki makna denotatif, konotatif, dan kiasan untuk mengidentifikasi objek, fenomena, dan karakter; menganalisis informasi dari berbagai tipe teks serta nilai-nilai yang terkandung dalam teks sastra dari teks visual dan/atau audiovisual. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: ide pokok & ide pendukung teks informasional, kosakata denotatif/konotatif, majas sederhana, dan unsur intrinsik cerita pendek/rakyat. Kelas VI fokus: perbandingan multi-teks dan telaah argumen kritis.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_bind_02',
      subjectId: 'sub_bind',
      subjectName: 'Bahasa Indonesia',
      title: 'CP Fase C — Elemen Menyimak, Berbicara & Menulis',
      element: 'Menyimak, Berbicara & Menulis',
      statementText:
        'Peserta didik mampu menganalisis informasi dengan mengidentifikasi ciri objek, urutan proses kejadian, dan nilai dari berbagai tipe teks informasional dan fiksi; menyampaikan informasi secara lisan untuk tujuan menghibur dan meyakinkan mitra tutur sesuai kaidah kebahasaan; serta menulis berbagai teks sederhana berdasarkan gagasan, hasil pengamatan, pengalaman, dan imajinasi dengan kaidah EYD dan kosakata yang semakin kaya. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: menulis teks prosedur, deskripsi/eksplanasi 3–4 paragraf, surat pribadi/undangan, serta mempresentasikan hasil pengamatan dengan santun. Kelas VI fokus: teks pidato, laporan investigasi lengkap, dan resensi.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_ipas_01',
      subjectId: 'sub_ipas',
      subjectName: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
      title: 'CP Fase C — Elemen Pemahaman IPAS (Alam & Fisika Kehidupan)',
      element: 'Pemahaman IPAS',
      statementText:
        'Pada akhir Fase C, peserta didik memahami sistem organ tubuh manusia yang dikaitkan dengan cara menjaga kesehatan tubuhnya; hubungan antar komponen biotik dan abiotik serta pengaruhnya terhadap ekosistem; siklus air dan kaitannya dengan upaya menjaga ketersediaan air; fenomena gelombang bunyi dan cahaya serta penerapannya dalam kehidupan sehari-hari; serta krisis energi dan pemanfaatan energi alternatif. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: sifat cahaya & bunyi, ekosistem & jaring-jaring makanan, sistem pernapasan & pencernaan manusia, serta kelistrikan/magnet dasar. Kelas VI fokus: sistem gerak, tata surya lengkap, dan isu krisis energi global.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_ipas_02',
      subjectId: 'sub_ipas',
      subjectName: 'Ilmu Pengetahuan Alam dan Sosial (IPAS)',
      title: 'CP Fase C — Pemahaman IPAS (Sosial, Geografi, Sejarah) & Keterampilan Proses',
      element: 'Keterampilan Proses & Sosial',
      statementText:
        'Peserta didik merefleksikan bagaimana perubahan kondisi alam di permukaan bumi terjadi akibat faktor alam maupun perbuatan manusia; mengenal ragam budaya, letak geografis Indonesia melalui peta konvensional/digital, sejarah perjuangan para pahlawan di lingkungan sekitar, serta keragaman aktivitas ekonomi masyarakat; dan terampil mengamati, mempertanyakan, merencanakan penyelidikan, mengolah data, mengevaluasi, serta mengomunikasikan hasil. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: letak & kondisi geografis Indonesia (negara maritim/agraris), warisan budaya daerah, aktivitas ekonomi lokal, dan pahlawan daerah sekitar. Kelas VI fokus: sejarah kemerdekaan nasional dan kerja sama global Indonesia.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_pkn_01',
      subjectId: 'sub_pkn',
      subjectName: 'Pendidikan Pancasila',
      title: 'CP Fase C — Elemen Pancasila & UUD NRI Tahun 1945',
      element: 'Pancasila & UUD NRI 1945',
      statementText:
        'Peserta didik memahami kronologi sejarah kelahiran Pancasila; meneladani sikap para perumus Pancasila dan menerapkannya dalam kehidupan masyarakat; menghubungkan sila-sila dalam Pancasila sebagai suatu kesatuan yang utuh; serta menyajikan hasil identifikasi bentuk-bentuk norma, hak, dan kewajiban dalam kedudukannya sebagai anggota keluarga, warga sekolah, dan warga negara serta melaksanakan praktik musyawarah untuk membuat kesepakatan bersama. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: keterkaitan antarsila Pancasila sebagai nilai kehidupan, norma masyarakat, serta keseimbangan hak, kewajiban, dan praktik musyawarah di kelas/sekolah. Kelas VI fokus: sejarah perumusan Pancasila dan penerapan hukum/konstitusi dalam lingkup lebih luas.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_pkn_02',
      subjectId: 'sub_pkn',
      subjectName: 'Pendidikan Pancasila',
      title: 'CP Fase C — Elemen Bhinneka Tunggal Ika & NKRI',
      element: 'Bhinneka Tunggal Ika & NKRI',
      statementText:
        'Peserta didik menyajikan hasil identifikasi sikap menghormati, menjaga, dan melestarikan keberagaman budaya dalam bingkai Bhinneka Tunggal Ika di lingkungan rumah, sekolah, dan masyarakat; mengenal wilayahnya dalam konteks kabupaten/kota, provinsi sebagai bagian dari wilayah NKRI; serta menunjukkan perilaku gotong royong untuk menjaga persatuan di lingkungan sekolah dan sekitar sebagai wujud bela negara. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: keragaman budaya dan adat kabupaten/provinsi serta praktik gotong royong lintas kelompok di sekolah. Kelas VI fokus: pemetaan provinsi di Indonesia dan tantangan persatuan bangsa.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_seni_01',
      subjectId: 'sub_seni',
      subjectName: 'Seni Rupa',
      title: 'CP Fase C — Mengalami, Merefleksikan, Berpikir Artistik & Menciptakan (Seni Rupa)',
      element: 'Unsur, Prinsip Rupa & Karya 2D/3D',
      statementText:
        'Peserta didik mampu mengamati, mengenal, merekam, dan menuangkan pengalaman kesehariannya secara visual dengan menggunakan garis pijak, proporsi, serta prinsip ritme, pola, dan keseimbangan; menciptakan karya seni rupa 2D dan 3D (seperti motif ikat/simpul, anyaman, atau karya daur ulang) dengan mengeksplorasi alat, bahan, dan teknik yang tersedia di lingkungan sekitar serta mengapresiasi karya sendiri dan teman. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: prinsip ritme ragam hias 2D, teknik ikatan & simpul makrame sederhana, anyaman motif tunggal/ganda, serta karya 3D daur ulang berbasis kearifan lokal. Kelas VI fokus: proporsi/keseimbangan kompleks dan pameran karya reflektif.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_bing_01',
      subjectId: 'sub_bing',
      subjectName: 'Bahasa Inggris',
      title: 'CP Fase C — Menyimak-Berbicara, Membaca-Memirsa & Menulis-Mempresentasikan',
      element: 'Komunikasi Bahasa Inggris Sederhana',
      statementText:
        'Peserta didik menggunakan bahasa Inggris dengan pola kalimat yang dapat diprediksi untuk berinteraksi dalam situasi sosial dan kelas yang makin luas; memahami kosakata dan informasi penting dalam teks multimodal pendek (tulisan, gambar, audio); serta mengomunikasikan ide dan pengalaman melalui tulisan sederhana (kalimat deskriptif/naratif pendek) dengan bantuan gambar maupun contoh model. (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: rasa makanan/minuman, harga/kuantitas sederhana, bagian tubuh & keluhan kesehatan ringan, pakaian/aktivitas harian, perbandingan sifat (-er/-est), bulan/tanggal & tempat umum. Kelas VI fokus: kalimat lampau sederhana dan rencana masa depan.',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 — Perlu Verifikasi Naskah Resmi Sekolah',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_mulok_01',
      subjectId: 'sub_mulok',
      subjectName: 'Muatan Lokal Bahasa Jawa',
      title: 'CP Fase C — Muatan Lokal Bahasa & Sastra Jawa (Pergub Jawa Timur / Kab. Magetan)',
      element: 'Unggah-Ungguh Basa, Sastra Jawa & Aksara Jawa',
      statementText:
        'Peserta didik mampu menyimak, memahami, dan berkomunikasi menggunakan ragam bahasa Jawa ngoko lan krama sesuai unggah-ungguh basa dalam konteks keluarga, sekolah, dan masyarakat; mengapresiasi cerita wayang/rakyat Jawa Timur, tembang dolanan/macapat Pangkur, serta unen-unen (paribasan/bebasan); dan membaca serta menulis kalimat sederhana berhuruf Aksara Jawa nglegena beserta sandhangan swara lan panyigeg wanda. (Rujukan Pergub Jawa Timur Muatan Lokal Bahasa Daerah — sesuaikan KSP SDN Poncol 3).',
      competencyScope:
        'Kelas V fokus: pacelathon unggah-ungguh basa ngoko–krama, cerita rakyat Jawa Timur & tembang Pangkur (Sem 1), serta Aksara Jawa sandhangan swara/panyigeg, pariwara, paribasan & sesorah cekak (Sem 2).',
      sourceDoc: 'Kurikulum Muatan Lokal Bahasa Jawa Provinsi Jawa Timur (Kab. Magetan)',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
    {
      id: 'cp_kka_01',
      subjectId: 'sub_kka',
      subjectName: 'Koding dan Kecerdasan Artifisial',
      title: 'CP Fase C — Berpikir Komputasional, Literasi Digital & Etika KA (Kepka BSKAP 046/H/KR/2025)',
      element: 'Berpikir Komputasional, Literasi Digital & Etika KA',
      statementText:
        'Pada akhir Fase C, peserta didik mampu memahami permasalahan sederhana dalam kehidupan sehari-hari dan menerapkan pemikiran komputasional (dekomposisi, pengenalan pola, abstraksi, dan algoritma) untuk menyelesaikannya secara terstruktur dengan atau tanpa perangkat komputer (unplugged); menggunakan perangkat digital secara aman dan bertanggung jawab; memahami konsep dasar cara kerja kecerdasan artifisial (input–pola–prediksi) serta etika penggunaannya (kejujuran, privasi, pemeriksaan kebenaran informasi). (Rujukan Kepka BSKAP No. 046/H/KR/2025 — perlu verifikasi naskah resmi sekolah).',
      competencyScope:
        'Kelas V fokus: dekomposisi & algoritma instruksi berurutan, pengulangan/percabangan IF-ELSE & debugging (Sem 1), serta keamanan akun/privasi, prinsip input-pola-prediksi AI & cek fakta informasi (Sem 2).',
      sourceDoc: 'Rujukan Kepka BSKAP No. 046/H/KR/2025 (Mata Pelajaran Koding & KA SD)',
      sourceUrl: 'https://kurikulum.kemendikdasmen.go.id/',
    },
  ];

  const analyses = [
    {
      id: 'ana_mat_01',
      cpId: 'cp_mat_01',
      subjectId: 'sub_mat',
      element: 'Bilangan',
      competency: 'Membaca, menulis, membandingkan, dan menghitung bilangan cacah s.d. 100.000 serta pecahan/desimal',
      contentConcept: 'Nilai tempat s.d. 100.000, KPK & FPB, penjumlahan & pengurangan pecahan berbeda penyebut, desimal',
      prerequisite: 'Bilangan cacah s.d. 10.000, kelipatan dasar, dan pecahan senilai Kelas IV',
      learningContext: 'Transaksi uang belanja, jarak antar kota, pembagian takaran resep dan waktu',
      achievementEvidence: 'Murid memodelkan pita pecahan dan menyelesaikan masalah kontekstual KPK/FPB & pecahan dengan runtut',
      teacherNotes: 'Kelas V menuntaskan bilangan s.d. 100.000 (pengenalan 1.000.000) dan operasi +/- pecahan; perkalian/pembagian pecahan lanjutan dan rasio di Kelas VI.',
    },
    {
      id: 'ana_mat_02',
      cpId: 'cp_mat_02',
      subjectId: 'sub_mat',
      element: 'Aljabar, Pengukuran, Geometri & Data',
      competency: 'Menentukan keliling/luas bangun datar, volume kubus/balok, serta menyajikan & membaca diagram data',
      contentConcept: 'Keliling & luas segitiga/segiempat/gabungan, jaring-jaring & volume kubus-balok, piktogram & diagram batang',
      prerequisite: 'Pengukuran panjang baku (cm, m), sifat bangun datar dasar, dan tabel data Kelas IV',
      learningContext: 'Mengukur keliling taman kelas, menghitung kotak kemasan, dan mengolah data hobi/kebiasaan kelas',
      achievementEvidence: 'Sketsa jaring-jaring kubus/balok tepat dan grafik batang terbaca akurat sesuai tabel frekuensi',
      teacherNotes: 'Fokus Semester 2 Kelas V; bangun ruang gabungan kompleks dilanjutkan di Kelas VI.',
    },
    {
      id: 'ana_bind_01',
      cpId: 'cp_bind_01',
      subjectId: 'sub_bind',
      element: 'Membaca dan Memirsa',
      competency: 'Mengidentifikasi ide pokok, kosakata denotatif/konotatif, dan pesan teks informasional maupun fiksi',
      contentConcept: 'Paragraf utama/penjelas, fakta vs opini dasar, majas personifikasi/metafora, unsur intrinsik cerita',
      prerequisite: 'Membaca lancar teks pendek dan menemukan informasi tersurat',
      learningContext: 'Artikel lingkungan sekolah, ensiklopedia anak, dan cerita rakyat Nusantara',
      achievementEvidence: 'Peta pikiran ide pokok tiap paragraf dan identifikasi kata bermakna kias dalam teks',
      teacherNotes: 'Gunakan teks 3–5 paragraf dengan ilustrasi visual atau bacaan cetak lokal.',
    },
    {
      id: 'ana_bind_02',
      cpId: 'cp_bind_02',
      subjectId: 'sub_bind',
      element: 'Menyimak, Berbicara & Menulis',
      competency: 'Menulis teks deskripsi, prosedur, surat pribadi/undangan, serta mempresentasikan gagasan secara runtut',
      contentConcept: 'Struktur teks deskripsi & eksplanasi, kalimat majemuk setara, EYD (huruf kapital & tanda baca), surat resmi/pribadi',
      prerequisite: 'Menulis paragraf sederhana dengan tanda titik, koma, dan huruf kapital',
      learningContext: 'Laporan pengamatan taman sekolah, surat undangan pentas kelas, dan presentasi kelompok',
      achievementEvidence: 'Draf tulisan melewati tahap revisi ejaan dan presentasi lisan dengan intonasi jelas',
      teacherNotes: 'Latihkan kebiasaan menyunting draf sendiri sebelum pengumpulan final.',
    },
    {
      id: 'ana_ipas_01',
      cpId: 'cp_ipas_01',
      subjectId: 'sub_ipas',
      element: 'Pemahaman IPAS (Sains)',
      competency: 'Menyelidiki sifat cahaya & bunyi, rantai makanan ekosistem, dan cara kerja organ tubuh manusia',
      contentConcept: 'Sifat cahaya & bunyi, komponen biotik-abiotik & jaring makanan, sistem pernapasan & pencernaan manusia',
      prerequisite: 'Pengamatan ciri makhluk hidup dan wujud benda Kelas IV',
      learningContext: 'Praktik senter-cermin, pengamatan kebun sekolah, dan model sederhana paru-paru dari botol bekas',
      achievementEvidence: 'Laporan penyelidikan berisi hipotesis sederhana, data pengamatan, dan kesimpulan',
      teacherNotes: 'Prioritaskan alat peraga sederhana berbiaya rendah yang tersedia di lingkungan sekolah.',
    },
    {
      id: 'ana_ipas_02',
      cpId: 'cp_ipas_02',
      subjectId: 'sub_ipas',
      element: 'Keterampilan Proses & Sosial',
      competency: 'Menelaah letak geografis Indonesia, keragaman budaya, kegiatan ekonomi lokal, dan perjuangan pahlawan daerah',
      contentConcept: 'Peta Indonesia (negara maritim & agraris), warisan budaya daerah, jenis usaha ekonomi, sejarah tokoh lokal',
      prerequisite: 'Mengenal denah lingkungan dan keragaman di sekitar kabupaten/kota',
      learningContext: 'Peta dinding Indonesia, wawancara usaha kecil di sekitar sekolah, dan kliping pahlawan daerah',
      achievementEvidence: 'Peta sederhana persebaran budaya/potensi ekonomi daerah dan ringkasan keteladanan tokoh',
      teacherNotes: 'Kaitkan dengan potensi kecamatan/kabupaten sekolah berada agar bermakna.',
    },
    {
      id: 'ana_pkn_01',
      cpId: 'cp_pkn_01',
      subjectId: 'sub_pkn',
      element: 'Pancasila & UUD NRI 1945',
      competency: 'Menerapkan nilai antarsila Pancasila, memahami norma/hak/kewajiban, dan mempraktikkan musyawarah mufakat',
      contentConcept: 'Pancasila sebagai kesatuan nilai, norma kesopanan/hukum/agama/kesusilaan, hak & kewajiban anak, musyawarah kelas',
      prerequisite: 'Mengenal simbol sila Pancasila dan aturan sederhana di rumah/kelas',
      learningContext: 'Kesepakatan kelas V-A, studi kasus antre/gotong royong, dan simulasi pemilihan ketua kelas',
      achievementEvidence: 'Daftar kesepakatan kelas hasil musyawarah dan refleksi pemenuhan kewajiban sebelum menuntut hak',
      teacherNotes: 'Hindari hanya menghafal definisi norma; utamakan simulasi penyelesaian masalah kelas nyata.',
    },
    {
      id: 'ana_pkn_02',
      cpId: 'cp_pkn_02',
      subjectId: 'sub_pkn',
      element: 'Bhinneka Tunggal Ika & NKRI',
      competency: 'Menunjukkan sikap menghormati keragaman budaya serta bergotong royong menjaga persatuan di lingkungan kabupaten/provinsi',
      contentConcept: 'Keberagaman suku, bahasa, rumah adat, wilayah administratif kabupaten/kota-provinsi, dan praktik gotong royong',
      prerequisite: 'Mengenal keragaman teman di kelas dan lingkungan sekitar',
      learningContext: 'Pekan budaya mini kelas V dan proyek piket kebersihan terpadu',
      achievementEvidence: 'Poster apresiasi budaya Nusantara dan catatan kolaborasi lintas kelompok tanpa membeda-bedakan',
      teacherNotes: 'Dapat diintegrasikan dengan kokurikuler kearifan lokal pada Semester 2.',
    },
    {
      id: 'ana_seni_01',
      cpId: 'cp_seni_01',
      subjectId: 'sub_seni',
      element: 'Unsur, Prinsip Rupa & Karya 2D/3D',
      competency: 'Mengeksplorasi ritme, pola, teknik simpul/anyaman, dan merancang karya 3D dari bahan daur ulang',
      contentConcept: 'Prinsip ritme gambar pola, teknik simpul/ikat tali, anyaman motif tunggal/ganda, daur ulang sampah plastik/kertas',
      prerequisite: 'Mengenal garis, bentuk dasar, warna primer/sekunder, dan gunting-tempel Kelas IV',
      learningContext: 'Menggambar ragam hias Nusantara dan membuat tempat alat tulis/hiasan dari bahan bekas bersih',
      achievementEvidence: 'Karya 2D berpola ritme teratur dan produk 3D rapi disertai kalimat apresiasi karya',
      teacherNotes: 'Pastikan bahan praktik aman, mudah diperoleh murid, dan tidak membebani biaya orang tua.',
    },
    {
      id: 'ana_bing_01',
      cpId: 'cp_bing_01',
      subjectId: 'sub_bing',
      element: 'Komunikasi Bahasa Inggris Sederhana',
      competency: 'Memahami dan menggunakan ungkapan sederhana tentang makanan/minuman, harga, kesehatan tubuh, aktivitas harian, dan perbandingan',
      contentConcept: 'Taste (sweet, sour, salty, spicy), price dialogue, parts of the body & health complaints, clothes/daily routines, comparative/superlative (-er/-est), months & public places',
      prerequisite: 'Kosakata angka, warna, aktivitas dasar, dan sapaan sederhana Kelas IV',
      learningContext: 'Role-play kantin sekolah sehat, kartu kebiasaan harian, dan membandingkan benda nyata di kelas',
      achievementEvidence: 'Dialog berpasangan 4–6 baris dan poster/kalimat deskriptif perbandingan yang dapat dibaca nyaring',
      teacherNotes: 'Utamakan pelafalan komunikatif dan keberanian berbicara tanpa takut salah tata bahasa.',
    },
    {
      id: 'ana_mulok_01',
      cpId: 'cp_mulok_01',
      subjectId: 'sub_mulok',
      element: 'Unggah-Ungguh Basa, Sastra & Aksara Jawa',
      competency: 'Menggunakan unggah-ungguh basa ngoko–krama secara santun, mengapresiasi tembang/cerita rakyat Jawa, serta menulis Aksara Jawa dasar',
      contentConcept: 'Pacelathon ngoko–krama alus, cerita wayang/rakyat Jawa Timur, tembang macapat Pangkur, Aksara Jawa nglegena + sandhangan swara/panyigeg, paribasan & sesorah cekak',
      prerequisite: 'Kosakata percakapan Jawa sehari-hari dan pengenalan 20 aksara nglegena Kelas IV',
      learningContext: 'Praktik izin kepada guru dengan basa krama, tembang kelas, dan menulis kata lokal beraksara Jawa',
      achievementEvidence: 'Simulasi pacelathon santun, ringkasan amanat tembang/cerita, dan tulisan aksara Jawa bersandhangan',
      teacherNotes: 'Diselaraskan dengan Muatan Lokal Bahasa Jawa Provinsi Jawa Timur (Kab. Magetan).',
    },
    {
      id: 'ana_kka_01',
      cpId: 'cp_kka_01',
      subjectId: 'sub_kka',
      element: 'Berpikir Komputasional, Literasi Digital & Etika KA',
      competency: 'Memecah masalah menjadi langkah algoritma sederhana, menjaga keamanan digital, dan mengenali cara kerja serta etika KA',
      contentConcept: 'Dekomposisi masalah, instruksi algoritma berurutan/kondisional (unplugged & blok), keamanan data pribadi, etika & verifikasi hasil AI',
      prerequisite: 'Kemampuan membaca petunjuk berurutan dan mengoperasikan perangkat dasar',
      learningContext: 'Permainan rute papan catur tanpa komputer (unplugged), penyusunan aturan langkah harian, dan diskusi cek fakta informasi',
      achievementEvidence: 'Kartu urutan algoritma bebas kesalahan logika dan poster aturan aman berinternet / menggunakan AI secara jujur',
      teacherNotes: 'Dapat diajarkan 100% secara luring (unplugged) jika perangkat komputer atau internet sekolah terbatas.',
    },
  ];

  const tps = [
    // =========================================================================
    // 1. BAHASA INDONESIA (6 TP: Semester 1 = 3 TP, Semester 2 = 3 TP)
    // =========================================================================
    {
      id: 'tp_bind_01',
      subjectId: 'sub_bind',
      cpId: 'cp_bind_01',
      code: 'TP.BIN.5.1',
      semesterTarget: 1,
      element: 'Membaca dan Memirsa',
      statement:
        'Peserta didik dapat mengidentifikasi ide pokok, kalimat pendukung, fakta dan opini sederhana, serta kosakata bermakna denotatif dan konotatif pada teks informasional.',
      measurableVerb: 'mengidentifikasi',
      singleFocus: 'Ide pokok, fakta-opini & makna kosakata',
      competency: 'Menemukan ide pokok, membedakan fakta/opini, dan memaknai kosakata',
      material: 'Teks informasional lingkungan 3–4 paragraf, kamus KBBI, kata berimbuhan',
      prerequisite: 'Membaca lancar teks pendek dan memahami kalimat tanya dasar',
      evidenceIndicator: 'Peta pikiran ide pokok tiap paragraf disertai daftar arti 5 kosakata baru',
      estimatedHours: 16,
      status: 'Aktif',
    },
    {
      id: 'tp_bind_02',
      subjectId: 'sub_bind',
      cpId: 'cp_bind_01',
      code: 'TP.BIN.5.2',
      semesterTarget: 1,
      element: 'Membaca & Memahami Sastra',
      statement:
        'Peserta didik dapat menganalisis unsur intrinsik cerita fiksi/rakyat, mengidentifikasi majas (metafora, personifikasi, hiperbola), serta mengubah kalimat langsung dan tidak langsung.',
      measurableVerb: 'menganalisis',
      singleFocus: 'Unsur intrinsik cerita, majas & kalimat langsung-tidak langsung',
      competency: 'Menelaah tokoh/amanat cerita serta gaya bahasa sastra anak',
      material: 'Cerita rakyat Nusantara, majas perbandingan sederhana, kutipan dialog',
      prerequisite: 'TP.BIN.5.1 (Pemahaman makna kias & tanda baca petik)',
      evidenceIndicator: 'Bagan unsur intrinsik cerita dan 4 kalimat majas/dialog yang tepat tanda bacanya',
      estimatedHours: 16,
      status: 'Aktif',
    },
    {
      id: 'tp_bind_03',
      subjectId: 'sub_bind',
      cpId: 'cp_bind_02',
      code: 'TP.BIN.5.3',
      semesterTarget: 1,
      element: 'Menulis',
      statement:
        'Peserta didik dapat menulis teks deskripsi, teks prosedur, dan surat pribadi sederhana berdasarkan pengalaman menggunakan kaidah EYD (huruf kapital, imbuhan me-/pe-, dan tanda baca).',
      measurableVerb: 'menulis',
      singleFocus: 'Teks deskripsi, prosedur & surat pribadi sesuai EYD',
      competency: 'Menyusun paragraf terstruktur dan menyunting ejaan secara mandiri',
      material: 'Struktur teks deskripsi & prosedur, kalimat majemuk setara, imbuhan me-/pe-, EYD',
      prerequisite: 'Menyusun kalimat efektif berpola SPOK',
      evidenceIndicator: 'Naskah teks deskripsi/prosedur 3 paragraf atau 5 langkah yang telah disunting ejaannya',
      estimatedHours: 16,
      status: 'Aktif',
    },
    {
      id: 'tp_bind_04',
      subjectId: 'sub_bind',
      cpId: 'cp_bind_02',
      code: 'TP.BIN.5.4',
      semesterTarget: 2,
      element: 'Membaca Memindai & Menulis Surat Resmi',
      statement:
        'Peserta didik dapat membaca memindai informasi cepat pada jadwal/infografis serta menulis surat undangan resmi kegiatan kelas berstruktur lengkap dan santun.',
      measurableVerb: 'menulis',
      singleFocus: 'Membaca memindai infografis & penulisan surat undangan resmi',
      competency: 'Menemukan informasi spesifik secara cepat dan menyusun 6 bagian surat undangan',
      material: 'Infografis sekolah, jadwal acara, kop/bagian surat undangan resmi, EYD',
      prerequisite: 'TP.BIN.5.3 (Kaidah huruf kapital nama tempat/tanggal)',
      evidenceIndicator: 'Satu draf surat undangan kegiatan sekolah lengkap 6 bagian dan bebas kesalahan ejaan utama',
      estimatedHours: 16,
      status: 'Aktif',
    },
    {
      id: 'tp_bind_05',
      subjectId: 'sub_bind',
      cpId: 'cp_bind_01',
      code: 'TP.BIN.5.5',
      semesterTarget: 2,
      element: 'Menyimak & Memirsa Multimodal',
      statement:
        'Peserta didik dapat menyimpulkan isi teks eksplanasi atau hasil wawancara sederhana serta merancang kalimat ajakan yang jujur dan menarik pada iklan/poster layanan sekolah.',
      measurableVerb: 'menyimpulkan',
      singleFocus: 'Teks eksplanasi, wawancara & kalimat ajakan poster',
      competency: 'Menyimak aktif alur sebab-akibat dan merangkum pesan persuasif santun',
      material: 'Teks eksplanasi fenomena sekitar, panduan wawancara sopan, poster/iklan layanan',
      prerequisite: 'TP.BIN.5.1 (Membedakan fakta dan opini)',
      evidenceIndicator: 'Catatan pokok teks eksplanasi dan 1 rancangan kalimat ajakan poster bebas informasi palsu',
      estimatedHours: 16,
      status: 'Aktif',
    },
    {
      id: 'tp_bind_06',
      subjectId: 'sub_bind',
      cpId: 'cp_bind_02',
      code: 'TP.BIN.5.6',
      semesterTarget: 2,
      element: 'Berbicara & Menulis Tanggapan',
      statement:
        'Peserta didik dapat menulis teks eksposisi atau tanggapan singkat terhadap isu lingkungan sekolah serta menyampaikan pidato/presentasi sederhana dengan runtut dan santun.',
      measurableVerb: 'menyampaikan',
      singleFocus: 'Teks eksposisi/tanggapan singkat & berpidato sederhana',
      competency: 'Menyusun argumen beralasan dan berbicara komunikatif di depan kelas',
      material: 'Struktur teks eksposisi/tanggapan, kerangka pidato singkat, intonasi & ekspresi lisan',
      prerequisite: 'TP.BIN.5.4 (Penggunaan bahasa baku dan santun)',
      evidenceIndicator: 'Naskah eksposisi/pidato 3 paragraf dan presentasi lisan 2 menit di depan kelas',
      estimatedHours: 16,
      status: 'Aktif',
    },

    // =========================================================================
    // 2. MATEMATIKA (8 TP: Semester 1 = 4 TP, Semester 2 = 4 TP)
    // =========================================================================
    {
      id: 'tp_mat_01',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_01',
      code: 'TP.MAT.5.1',
      semesterTarget: 1,
      element: 'Bilangan',
      statement:
        'Peserta didik dapat membaca, menulis, membandingkan, mengurutkan, serta menguraikan nilai tempat dan operasi bilangan cacah sampai 100.000 (dan pengenalan hingga 1.000.000) dalam konteks uang dan kehidupan sehari-hari.',
      measurableVerb: 'menguraikan',
      singleFocus: 'Nilai tempat & operasi bilangan cacah s.d. 100.000',
      competency: 'Membaca, membandingkan, dan menghitung bilangan cacah besar serta uang',
      material: 'Bilangan cacah s.d. 100.000/1.000.000, komposisi-dekomposisi, dan transaksi uang',
      prerequisite: 'Bilangan cacah s.d. 10.000',
      evidenceIndicator: 'Menyusun urutan harga/jarak dan menyelesaikan operasi hitung bilangan cacah dengan benar',
      estimatedHours: 14,
      status: 'Aktif',
    },
    {
      id: 'tp_mat_02',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_01',
      code: 'TP.MAT.5.2',
      semesterTarget: 1,
      element: 'Bilangan',
      statement:
        'Peserta didik dapat membandingkan, mengurutkan, dan menghitung penjumlahan serta pengurangan pecahan biasa/campuran berpenyebut berbeda menggunakan model visual dan langkah matematis.',
      measurableVerb: 'menghitung',
      singleFocus: 'Perbandingan & operasi penjumlahan/pengurangan pecahan',
      competency: 'Menyamakan penyebut dan menjumlahkan/mengurangkan pecahan',
      material: 'Pecahan senilai, perbandingan pecahan, penjumlahan & pengurangan pecahan biasa/campuran',
      prerequisite: 'Pecahan senilai dan kelipatan bilangan',
      evidenceIndicator: 'Menyelesaikan 4 dari 5 soal pemecahan masalah pecahan menggunakan model visual & hitungan tepat',
      estimatedHours: 16,
      status: 'Aktif',
    },
    {
      id: 'tp_mat_04',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_01',
      code: 'TP.MAT.5.3',
      semesterTarget: 1,
      element: 'Bilangan',
      statement:
        'Peserta didik dapat menentukan bilangan prima, faktorisasi prima, KPK, dan FPB dua atau tiga bilangan serta menggunakannya untuk memecahkan masalah sehari-hari.',
      measurableVerb: 'menentukan',
      singleFocus: 'Faktorisasi prima, KPK & FPB dalam pemecahan masalah',
      competency: 'Mencari kelipatan dan faktor persekutuan dengan pohon faktor atau tabel',
      material: 'Bilangan prima, pohon faktor, KPK jadwal bersamaan, FPB pembagian paket',
      prerequisite: 'TP.MAT.5.1 (Perkalian & pembagian bilangan cacah)',
      evidenceIndicator: 'Menyelesaikan soal cerita jadwal bersamaan (KPK) dan pembagian paket sama rata (FPB)',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_mat_03',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_02',
      code: 'TP.MAT.5.4',
      semesterTarget: 1,
      element: 'Bilangan & Pengukuran',
      statement:
        'Peserta didik dapat mengenal bilangan desimal (persepuluhan/perseratusan), melakukan perkalian/pembagian pecahan sederhana, serta menentukan keliling berbagai bangun datar.',
      measurableVerb: 'menentukan',
      singleFocus: 'Desimal dasar, perkalian pecahan & keliling bangun datar',
      competency: 'Mengubah pecahan sederhana ke desimal dan menghitung keliling segitiga/segiempat',
      material: 'Desimal dasar, perkalian/pembagian pecahan dengan bilangan asli, keliling bangun datar',
      prerequisite: 'TP.MAT.5.2 (Konsep pecahan)',
      evidenceIndicator: 'Lembar latihan konversi pecahan-desimal dan pengukuran keliling benda sekitar kelas',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_mat_05',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_02',
      code: 'TP.MAT.5.5',
      semesterTarget: 2,
      element: 'Pengukuran & Geometri',
      statement:
        'Peserta didik dapat menghitung luas bangun datar (segitiga, persegi, persegi panjang, jajar genjang, belah ketupat, layang-layang, trapesium) serta bangun datar gabungan sederhana.',
      measurableVerb: 'menghitung',
      singleFocus: 'Luas bangun datar & bangun datar gabungan',
      competency: 'Menemukan dan menerapkan rumus luas berbagai bangun datar',
      material: 'Luas segitiga, segiempat, dan pemecahan denah bangun gabungan huruf L/T',
      prerequisite: 'TP.MAT.5.4 (Keliling bangun datar & satuan persegi)',
      evidenceIndicator: 'Menghitung luas denah taman berbentuk gabungan dua bangun datar dengan satuan cm²/m² tepat',
      estimatedHours: 16,
      status: 'Aktif',
    },
    {
      id: 'tp_mat_08',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_02',
      code: 'TP.MAT.5.6',
      semesterTarget: 2,
      element: 'Pengukuran & Geometri',
      statement:
        'Peserta didik dapat mengukur dan melukis besar sudut menggunakan busur derajat, mengenal jenis-jenis sudut, serta membandingkan ciri bangun datar dan bangun ruang dasar.',
      measurableVerb: 'mengukur',
      singleFocus: 'Pengukuran sudut dengan busur derajat & ciri bangun ruang',
      competency: 'Mengukur sudut lancip/siku-siku/tumpul secara presisi dan mengklasifikasi sisi/rusuk/titik sudut',
      material: 'Busur derajat, sudut jam/segitiga/segiempat, sifat sisi-rusuk-titik sudut bangun ruang',
      prerequisite: 'Konsep garis dan bentuk sudut siku-siku',
      evidenceIndicator: 'Hasil ukur 5 sudut pada bangun datar dengan selisih ≤ 2 derajat dan tabel sifat bangun',
      estimatedHours: 14,
      status: 'Aktif',
    },
    {
      id: 'tp_mat_06',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_02',
      code: 'TP.MAT.5.7',
      semesterTarget: 2,
      element: 'Geometri',
      statement:
        'Peserta didik dapat mengidentifikasi pola jaring-jaring serta menghitung volume kubus dan balok menggunakan kubus satuan dan rumus baku (cm³ dan liter).',
      measurableVerb: 'mengidentifikasi',
      singleFocus: 'Jaring-jaring dan volume kubus serta balok',
      competency: 'Mengonstruksi jaring-jaring valid dan menentukan volume bangun ruang',
      material: 'Jaring-jaring kubus & balok, kubus satuan, rumus V = s³ dan V = p × l × t',
      prerequisite: 'TP.MAT.5.5 (Luas alas persegi & persegi panjang)',
      evidenceIndicator: 'Membuat minimal 2 pola jaring-jaring kubus berbeda dan menghitung volume 3 kotak kemasan',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_mat_07',
      subjectId: 'sub_mat',
      cpId: 'cp_mat_02',
      code: 'TP.MAT.5.8',
      semesterTarget: 2,
      element: 'Analisis Data dan Peluang',
      statement:
        'Peserta didik dapat mengumpulkan, mengurutkan, menyajikan, dan menafsirkan data hasil pengamatan kelas ke dalam tabel frekuensi, piktogram berskala, dan diagram batang.',
      measurableVerb: 'menafsirkan',
      singleFocus: 'Tabel frekuensi, piktogram & diagram batang',
      competency: 'Mengolah data mentah menjadi grafik terbaca dan menarik simpulan data',
      material: 'Pengumpulan data survei kelas, tabel turus/frekuensi, piktogram berskala, diagram batang',
      prerequisite: 'Membaca bilangan dan membandingkan kuantitas',
      evidenceIndicator: 'Diagram batang hasil survei kelas berskala rapi beserta 3 simpulan perbandingan data',
      estimatedHours: 15,
      status: 'Aktif',
    },

    // =========================================================================
    // 3. IPAS (8 TP: Semester 1 = 4 TP, Semester 2 = 4 TP)
    // =========================================================================
    {
      id: 'tp_ipas_01',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_01',
      code: 'TP.IPAS.5.1',
      semesterTarget: 1,
      element: 'Pemahaman IPAS (Sains)',
      statement:
        'Peserta didik dapat membuktikan sifat-sifat cahaya dan bunyi melalui percobaan sederhana serta mengaitkannya dengan cara kerja dan perawatan indra mata dan telinga.',
      measurableVerb: 'membuktikan',
      singleFocus: 'Sifat cahaya & bunyi beserta indra penglihatan-pendengaran',
      competency: 'Melakukan percobaan dan menyimpulkan fenomena cahaya serta bunyi',
      material: 'Sifat cahaya (lurus, tembus, pantul, bias), perambatan bunyi, bagian & kesehatan mata-telinga',
      prerequisite: 'Mengidentifikasi sumber cahaya dan sumber bunyi di sekitar',
      evidenceIndicator: 'Lembar pengamatan percobaan cahaya/bunyi yang lengkap dan bagan perawatan indra',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_ipas_02',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_01',
      code: 'TP.IPAS.5.2',
      semesterTarget: 1,
      element: 'Pemahaman IPAS (Sains)',
      statement:
        'Peserta didik dapat menganalisis hubungan ketergantungan antarkomponen biotik dan abiotik dalam ekosistem melalui model rantai makanan, jaring-jaring makanan, dan upaya menjaga keseimbangan alam.',
      measurableVerb: 'menganalisis',
      singleFocus: 'Ekosistem, rantai makanan & jaring-jaring makanan',
      competency: 'Menjelaskan peran produsen, konsumen, pengurai, dan dampak gangguan ekosistem',
      material: 'Ekosistem sawah/kebun/kolam, rantai & jaring makanan, piramida makanan, keseimbangan ekosistem',
      prerequisite: 'Mengelompokkan makhluk hidup dan benda tak hidup',
      evidenceIndicator: 'Bagan jaring-jaring makanan disertai prediksi dampak bila satu populasi berkurang drastis',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_ipas_03',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_01',
      code: 'TP.IPAS.5.3',
      semesterTarget: 1,
      element: 'Pemahaman IPAS (Sains)',
      statement:
        'Peserta didik dapat menyelidiki sifat magnet, rangkaian listrik sederhana, serta menjelaskan bagaimana pemanfaatan teknologi membantu aktivitas manusia sehari-hari secara aman.',
      measurableVerb: 'menyelidiki',
      singleFocus: 'Magnet, listrik sederhana & teknologi ramah sekitar',
      competency: 'Menguji benda magnetis/nonmagnetis, merangkai baterai-lampu, dan menghemat listrik',
      material: 'Gaya magnet, cara membuat magnet sederhana, energi listrik baterai, teknologi sederhana',
      prerequisite: 'Mengenal perubahan wujud dan sumber energi Kelas IV',
      evidenceIndicator: 'Laporan hasil uji benda magnetis dan skema rangkaian listrik sederhana beserta aturan hemat energi',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_ipas_04',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_02',
      code: 'TP.IPAS.5.4',
      semesterTarget: 1,
      element: 'Pemahaman IPAS (Bumi & Alam)',
      statement:
        'Peserta didik dapat menjelaskan kenampakan alam daratan/perairan, proses terjadinya siklus air, serta penyebab perubahan kondisi bumi akibat faktor alam dan aktivitas manusia.',
      measurableVerb: 'menjelaskan',
      singleFocus: 'Kenampakan bumi berubah & siklus air bersih',
      competency: 'Mengurutkan tahapan siklus air dan merumuskan aksi pelestarian sumber air bersih',
      material: 'Lapisan litosfer/hidrosfer dasar, siklus air (evaporasi-kondensasi-presipitasi), bencana alam & mitigasi',
      prerequisite: 'Mengenal wujud air dan perubahan wujud mencair/menguap',
      evidenceIndicator: 'Diagram siklus air berlabel dan 3 komitmen penghematan serta peresapan air di sekolah',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_ipas_05',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_01',
      code: 'TP.IPAS.5.5',
      semesterTarget: 2,
      element: 'Pemahaman IPAS (Tubuh Manusia)',
      statement:
        'Peserta didik dapat menjelaskan proses kerja sistem pernapasan dan sistem pencernaan manusia, tahap pertumbuhan manusia, serta mengaitkannya dengan pola hidup sehat dan gizi seimbang.',
      measurableVerb: 'menjelaskan',
      singleFocus: 'Sistem pernapasan, pencernaan & gizi seimbang',
      competency: 'Mengurutkan organ pernapasan/pencernaan dan memilih menu bekal sehat seimbang',
      material: 'Organ pernapasan, organ pencernaan, tahap pertumbuhan anak-remaja, gizi seimbang Isi Piringku',
      prerequisite: 'Mengenal kebutuhan pokok makhluk hidup (udara, air, makanan)',
      evidenceIndicator: 'Skema alur pernapasan & pencernaan beserta rencana menu bekal sehat 3 hari',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_ipas_06',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_02',
      code: 'TP.IPAS.5.6',
      semesterTarget: 2,
      element: 'Keterampilan Proses & Geografi',
      statement:
        'Peserta didik dapat membaca komponen peta Indonesia untuk menjelaskan karakteristik Indonesia sebagai negara maritim dan agraris serta persebaran keanekaragaman hayati Nusantara.',
      measurableVerb: 'menjelaskan',
      singleFocus: 'Peta Indonesia (maritim-agraris) & keanekaragaman hayati',
      competency: 'Membaca unsur peta dan mengaitkan letak geografis Indonesia dengan kekayaan alam',
      material: 'Unsur peta (judul, skala, legenda, arah), letak geografis, negara maritim/agraris, flora-fauna Indonesia',
      prerequisite: 'Membaca arah mata angin dan denah lingkungan',
      evidenceIndicator: 'Lembar identifikasi 4 unsur peta dan pemetaan potensi maritim-agraris daerah',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_ipas_07',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_02',
      code: 'TP.IPAS.5.7',
      semesterTarget: 2,
      element: 'Sejarah & Budaya Daerah',
      statement:
        'Peserta didik dapat mengidentifikasi warisan budaya benda dan takbenda di Jawa Timur serta meneladani sejarah perjuangan para pahlawan lokal di lingkungan sekitar.',
      measurableVerb: 'mengidentifikasi',
      singleFocus: 'Warisan budaya daerah & perjuangan pahlawan lokal',
      competency: 'Mendeskripsikan peninggalan budaya setempat dan nilai keteladanan tokoh daerah',
      material: 'Warisan budaya benda & takbenda daerah, tokoh perjuangan lokal Jawa Timur, cara menjaga kelestarian',
      prerequisite: 'TP.IPAS.5.6 (Mengenal wilayah provinsi pada peta)',
      evidenceIndicator: 'Kliping/kartu profil 1 warisan budaya daerah dan 1 keteladanan pahlawan lokal',
      estimatedHours: 15,
      status: 'Aktif',
    },
    {
      id: 'tp_ipas_08',
      subjectId: 'sub_ipas',
      cpId: 'cp_ipas_02',
      code: 'TP.IPAS.5.8',
      semesterTarget: 2,
      element: 'Ekonomi & Lingkungan',
      statement:
        'Peserta didik dapat menganalisis ragam aktivitas ekonomi daerah (produksi, distribusi, konsumsi), produk unggulan Kecamatan Poncol/Magetan, serta upaya pelestarian lingkungan sekitar.',
      measurableVerb: 'menganalisis',
      singleFocus: 'Aktivitas ekonomi daerah, produk unggulan & pelestarian alam',
      competency: 'Menghubungkan potensi sumber daya lokal dengan usaha masyarakat yang berkelanjutan',
      material: 'Pertanian/perdagangan/UMKM lokal, produk unggulan daerah, dampak limbah & pelestarian alam',
      prerequisite: 'TP.IPAS.5.6 (Sumber daya alam daerah)',
      evidenceIndicator: 'Laporan hasil pengamatan/wawancara 1 pelaku usaha ekonomi sekitar sekolah',
      estimatedHours: 15,
      status: 'Aktif',
    },

    // =========================================================================
    // 4. PENDIDIKAN PANCASILA (4 TP: Semester 1 = 2 TP, Semester 2 = 2 TP)
    // =========================================================================
    {
      id: 'tp_pkn_01',
      subjectId: 'sub_pkn',
      cpId: 'cp_pkn_01',
      code: 'TP.PP.5.1',
      semesterTarget: 1,
      element: 'Pancasila',
      statement:
        'Peserta didik dapat memahami sejarah kelahiran Pancasila, keterkaitan antarsila Pancasila sebagai kesatuan nilai, serta meneladani perilaku perumus Pancasila dalam kehidupan kelas.',
      measurableVerb: 'mempraktikkan',
      singleFocus: 'Sejarah lahir & keterkaitan nilai antarsila Pancasila',
      competency: 'Menghubungkan makna sila 1–5 Pancasila dengan perilaku gotong royong dan toleransi',
      material: 'Kronologi kelahiran Pancasila, kesatuan sila 1–5, keteladanan tokoh perumus, aksi kebaikan',
      prerequisite: 'Mengenal simbol dan bunyi sila Pancasila',
      evidenceIndicator: 'Jurnal aksi kebaikan Pancasila selama 1 pekan dan refleksi studi kasus kelas',
      estimatedHours: 24,
      status: 'Aktif',
    },
    {
      id: 'tp_pkn_02',
      subjectId: 'sub_pkn',
      cpId: 'cp_pkn_01',
      code: 'TP.PP.5.2',
      semesterTarget: 1,
      element: 'UUD NRI Tahun 1945',
      statement:
        'Peserta didik dapat membedakan bentuk norma, hak, dan kewajiban sebagai anggota keluarga maupun warga sekolah serta melaksanakan praktik musyawarah untuk menyusun kesepakatan kelas.',
      measurableVerb: 'membedakan',
      singleFocus: 'Norma, hak, kewajiban & praktik musyawarah kelas',
      competency: 'Menganalisis penerapan norma agama/kesusilaan/kesopanan/hukum dan bermusyawarah adil',
      material: '4 jenis norma, keseimbangan hak & kewajiban anak, tata cara musyawarah mufakat',
      prerequisite: 'Mengenal tata tertib sekolah dan keluarga',
      evidenceIndicator: 'Piagam kesepakatan kelas hasil musyawarah bersama dan peta hak-kewajiban murid',
      estimatedHours: 24,
      status: 'Aktif',
    },
    {
      id: 'tp_pkn_03',
      subjectId: 'sub_pkn',
      cpId: 'cp_pkn_02',
      code: 'TP.PP.5.3',
      semesterTarget: 2,
      element: 'Bhinneka Tunggal Ika',
      statement:
        'Peserta didik dapat mengidentifikasi keragaman suku, bahasa, dan budaya daerah dalam bingkai Bhinneka Tunggal Ika serta menunjukkan sikap menghormati dan melestarikan budaya Nusantara.',
      measurableVerb: 'mengidentifikasi',
      singleFocus: 'Keragaman budaya daerah & sikap Bhinneka Tunggal Ika',
      competency: 'Menghargai keberagaman budaya teman dan mengenal kekayaan tradisi provinsi Indonesia',
      material: 'Rumah adat, tarian, bahasa, pakaian & kuliner daerah, toleransi keberagaman',
      prerequisite: 'TP.PP.5.1 (Nilai persatuan dalam Pancasila)',
      evidenceIndicator: 'Kartu informasi budaya daerah Nusantara dan poster ajakan menghormati perbedaan',
      estimatedHours: 24,
      status: 'Aktif',
    },
    {
      id: 'tp_pkn_04',
      subjectId: 'sub_pkn',
      cpId: 'cp_pkn_02',
      code: 'TP.PP.5.4',
      semesterTarget: 2,
      element: 'NKRI',
      statement:
        'Peserta didik dapat mengenal wilayahnya dalam konteks kabupaten/kota dan provinsi sebagai bagian wilayah NKRI serta mempraktikkan gotong royong menjaga persatuan sebagai wujud bela negara.',
      measurableVerb: 'mempraktikkan',
      singleFocus: 'Mengenal wilayah kabupaten/provinsi NKRI & gotong royong',
      competency: 'Menjelaskan struktur wilayah tempat tinggal (Magetan–Jawa Timur) dan aktif bergotong royong',
      material: 'Wilayah kecamatan-kabupaten-provinsi dalam NKRI, praktik gotong royong, sikap bela negara di sekolah',
      prerequisite: 'TP.PP.5.3 (Menghargai keberagaman daerah)',
      evidenceIndicator: 'Profil wilayah Kabupaten Magetan–Provinsi Jawa Timur dan log aksi kerja bakti kelompok',
      estimatedHours: 24,
      status: 'Aktif',
    },

    // =========================================================================
    // 5. SENI RUPA (4 TP: Semester 1 = 2 TP, Semester 2 = 2 TP)
    // =========================================================================
    {
      id: 'tp_seni_01',
      subjectId: 'sub_seni',
      cpId: 'cp_seni_01',
      code: 'TP.SR.5.1',
      semesterTarget: 1,
      element: 'Unsur & Prinsip Rupa 2D',
      statement:
        'Peserta didik dapat mengeksplorasi unsur rupa dan prinsip ritme untuk menggambar ekspresif serta menciptakan karya ragam hias 2D Nusantara dengan pengulangan warna dan bentuk yang harmonis.',
      measurableVerb: 'mengeksplorasi',
      singleFocus: 'Prinsip ritme dan ragam hias 2D Nusantara',
      competency: 'Menerapkan pengulangan bentuk/warna secara harmonis pada bidang gambar',
      material: 'Unsur garis/warna/tekstur, prinsip ritme, ragam hias geometris & flora Nusantara',
      prerequisite: 'Menggambar bentuk dasar dan mencampur warna',
      evidenceIndicator: 'Satu karya ragam hias berpola ritme teratur pada kertas gambar A4',
      estimatedHours: 18,
      status: 'Aktif',
    },
    {
      id: 'tp_seni_02',
      subjectId: 'sub_seni',
      cpId: 'cp_seni_01',
      code: 'TP.SR.5.2',
      semesterTarget: 1,
      element: 'Teknik Ikatan & Simpul',
      statement:
        'Peserta didik dapat mempraktikkan teknik ikatan dan simpul dasar makrame menggunakan tali/serat sekitar menjadi karya seni rupa sederhana yang fungsional (gantungan/hiasan).',
      measurableVerb: 'mempraktikkan',
      singleFocus: 'Teknik ikatan & simpul makrame sederhana',
      competency: 'Mengikat simpul kepala, simpul tunggal, dan simpul ganda secara kuat dan rapi',
      material: 'Jenis tali/serat alam/katun, simpul dasar makrame, kerapian simpul berulang',
      prerequisite: 'TP.SR.5.1 (Prinsip pengulangan pola berirama)',
      evidenceIndicator: 'Satu karya ikat/simpul makrame sederhana (gantungan kunci/pembatas) dengan ikatan rapi',
      estimatedHours: 18,
      status: 'Aktif',
    },
    {
      id: 'tp_seni_03',
      subjectId: 'sub_seni',
      cpId: 'cp_seni_01',
      code: 'TP.SR.5.3',
      semesterTarget: 2,
      element: 'Karya Anyaman',
      statement:
        'Peserta didik dapat merancang dan membuat karya seni rupa teknik anyaman motif tunggal maupun motif ganda dengan memperhatikan keseimbangan, proporsi, dan perpaduan warna.',
      measurableVerb: 'merancang',
      singleFocus: 'Karya anyaman motif tunggal & motif ganda',
      competency: 'Mengatur lungsi dan pakan anyaman secara konsisten dan rapi',
      material: 'Anyaman 2-dimensi/3-dimensi kertas/serat, motif tunggal 1-1 & motif ganda 2-2',
      prerequisite: 'Keterampilan menggunting lurus dan mengukur jarak lajur 1,5 cm',
      evidenceIndicator: 'Satu lembar anyaman motif ganda dua warna dengan tepi berbingkai rapi',
      estimatedHours: 18,
      status: 'Aktif',
    },
    {
      id: 'tp_seni_04',
      subjectId: 'sub_seni',
      cpId: 'cp_seni_01',
      code: 'TP.SR.5.4',
      semesterTarget: 2,
      element: 'Karya 3D Daur Ulang & Apresiasi',
      statement:
        'Peserta didik dapat mengolah bahan daur ulang ramah lingkungan (kertas/kardus/plastik bersih) menjadi karya kerajinan 3D fungsional serta mengapresiasi karya sendiri dan teman.',
      measurableVerb: 'menciptakan',
      singleFocus: 'Karya 3D daur ulang fungsional & apresiasi karya',
      competency: 'Merakit bahan bekas bersih menjadi benda guna yang kuat dan memberi umpan balik santun',
      material: 'Pengolahan limbah bersih (kardus/botol/koran), konstruksi 3D, penulisan kartu apresiasi pameran',
      prerequisite: 'TP.SR.5.3 (Kerapian merakit dan menggabung bagian karya)',
      evidenceIndicator: 'Satu wadah/produk daur ulang 3D fungsional lengkap dengan kartu apresiasi pameran kelas',
      estimatedHours: 18,
      status: 'Aktif',
    },

    // =========================================================================
    // 6. BAHASA INGGRIS (6 TP: Semester 1 = 3 TP, Semester 2 = 3 TP)
    // =========================================================================
    {
      id: 'tp_bing_01',
      subjectId: 'sub_bing',
      cpId: 'cp_bing_01',
      code: 'TP.BING.5.1',
      semesterTarget: 1,
      element: 'Menyimak-Berbicara',
      statement:
        'Peserta didik dapat mengidentifikasi rasa makanan dan minuman (sweet, sour, salty, bitter, spicy) serta menyebutkan satuan takaran (a glass of, a plate of, a bowl of) dalam kalimat sederhana.',
      measurableVerb: 'menyebutkan',
      singleFocus: 'Taste of food/drinks & countable/uncountable quantifiers',
      competency: 'Melafalkan kosakata rasa makanan dan menyusun kalimat pendek deskripsi makanan',
      material: 'Taste adjectives, food & drinks, a bowl/plate/glass/bottle of',
      prerequisite: 'Kosakata nama makanan umum dan sapaan sederhana',
      evidenceIndicator: 'Kartu pasangan gambar makanan dengan rasanya dan pelafalan kalimat pendek tepat',
      estimatedHours: 8,
      status: 'Aktif',
    },
    {
      id: 'tp_bing_02',
      subjectId: 'sub_bing',
      cpId: 'cp_bing_01',
      code: 'TP.BING.5.2',
      semesterTarget: 1,
      element: 'Menyimak-Berbicara & Membaca',
      statement:
        'Peserta didik dapat menanyakan dan menyebutkan harga makanan/minuman sederhana (How much is...? It is ... rupiahs) melalui dialog sopan situasi kantin sekolah.',
      measurableVerb: 'mempraktikkan',
      singleFocus: 'Simple prices & healthy canteen shopping dialogue',
      competency: 'Membaca bilangan harga ribuan dan berdialog jual-beli sederhana',
      material: 'Numbers in thousands, rupiah expressions, polite request (Can I have... / Thank you)',
      prerequisite: 'TP.BING.5.1 (Nama makanan dan minuman)',
      evidenceIndicator: 'Menu kantin bergambar berharga rupiah dan role-play dialog berpasangan 4 baris',
      estimatedHours: 8,
      status: 'Aktif',
    },
    {
      id: 'tp_bing_03',
      subjectId: 'sub_bing',
      cpId: 'cp_bing_01',
      code: 'TP.BING.5.3',
      semesterTarget: 1,
      element: 'Membaca-Menulis Sederhana',
      statement:
        'Peserta didik dapat menyebutkan bagian-bagian tubuh (parts of the body) serta mengungkapkan keluhan kesehatan ringan (toothache, headache, fever, stomachache) dengan pola kalimat sederhana.',
      measurableVerb: 'mengungkapkan',
      singleFocus: 'Parts of the body & simple health complaints',
      competency: 'Melabeli bagian tubuh dan menanyakan keadaan teman (What is the matter?)',
      material: 'Parts of the body, common illness vocabulary, has/have + illness',
      prerequisite: 'Subjek pronoun he/she/I/you sederhana',
      evidenceIndicator: 'Lembar label bagian tubuh dan 3 kalimat tanya-jawab keluhan kesehatan ringan',
      estimatedHours: 8,
      status: 'Aktif',
    },
    {
      id: 'tp_bing_04',
      subjectId: 'sub_bing',
      cpId: 'cp_bing_01',
      code: 'TP.BING.5.4',
      semesterTarget: 2,
      element: 'Menyimak-Menulis',
      statement:
        'Peserta didik dapat menyebutkan jenis pakaian (clothes) serta mendeskripsikan rutinitas kebiasaan sehat harian (daily routines) menggunakan kata kerja sederhana dan keterangan waktu.',
      measurableVerb: 'mendeskripsikan',
      singleFocus: 'Clothes, daily routines & healthy daily schedule',
      competency: 'Menulis jadwal aktivitas pagi-malam dalam kalimat simple present sederhana',
      material: 'Vocabulary of clothes (uniform, shirt, shoes), daily activities (wake up, study, sleep)',
      prerequisite: 'TP.BING.5.3 (Kalimat sederhana bahasa Inggris)',
      evidenceIndicator: 'Poster mini jadwal aktivitas harian sehat berisi 4 kalimat berpola benar',
      estimatedHours: 8,
      status: 'Aktif',
    },
    {
      id: 'tp_bing_05',
      subjectId: 'sub_bing',
      cpId: 'cp_bing_01',
      code: 'TP.BING.5.5',
      semesterTarget: 2,
      element: 'Membaca-Menulis',
      statement:
        'Peserta didik dapat menggunakan kata sifat tingkat perbandingan (comparative -er dan superlative -est seperti tall–taller–tallest) untuk membandingkan ukuran hewan, orang, atau benda sekitar.',
      measurableVerb: 'membandingkan',
      singleFocus: 'Comparative & superlative adjectives (-er / -est)',
      competency: 'Mengubah kata sifat dasar menjadi bentuk perbandingan dalam kalimat lisan dan tulisan',
      material: 'Short adjectives (tall, short, big, small, fast, slow), pattern "...er than" & "the ...est"',
      prerequisite: 'TP.BING.5.4 (Kalimat deskriptif is/are)',
      evidenceIndicator: 'Tabel perubahan 6 kata sifat dan 4 kalimat perbandingan benda di kelas',
      estimatedHours: 8,
      status: 'Aktif',
    },
    {
      id: 'tp_bing_06',
      subjectId: 'sub_bing',
      cpId: 'cp_bing_01',
      code: 'TP.BING.5.6',
      semesterTarget: 2,
      element: 'Membaca-Memirsa & Berbicara',
      statement:
        'Peserta didik dapat menyebutkan nama bulan, tanggal bertingkat (ordinal dates), serta nama tempat umum (public places) dan petunjuk arah sederhana di lingkungan sekolah/kecamatan.',
      measurableVerb: 'menyebutkan',
      singleFocus: 'Months, ordinal dates & public places directions',
      competency: 'Membaca kalender dalam bahasa Inggris dan menunjukkan letak tempat umum (next to, in front of)',
      material: 'January–December, 1st–31st, library/canteen/market/hospital, prepositions of place',
      prerequisite: 'Bilangan 1–31 dan sapaan arah dasar',
      evidenceIndicator: 'Kartu ulang tahun bertanggal bahasa Inggris dan peta mini tempat umum 4 posisi',
      estimatedHours: 8,
      status: 'Aktif',
    },

    // =========================================================================
    // 7. MUATAN LOKAL BAHASA JAWA (4 TP: Semester 1 = 2 TP, Semester 2 = 2 TP)
    // =========================================================================
    {
      id: 'tp_mulok_01',
      subjectId: 'sub_mulok',
      cpId: 'cp_mulok_01',
      code: 'TP.ML.5.1',
      semesterTarget: 1,
      element: 'Unggah-Ungguh Basa (Ngoko–Krama)',
      statement:
        'Peserta didik dapat membedakan ragam basa ngoko lan krama serta mempraktikkan pacelathon (percakapan) sehari-hari menggunakan unggah-ungguh basa yang santun kepada teman, orang tua, dan guru.',
      measurableVerb: 'mempraktikkan',
      singleFocus: 'Pacelathon unggah-ungguh basa ngoko lan krama alus',
      competency: 'Memilih tembung ngoko atau krama secara tepat sesuai mitra tutur',
      material: 'Ngoko lugu, krama lugu/alus (mangan-dhahar, turu-sare, lunga-tindak), teks deskripsi prastawa alam',
      prerequisite: 'Kosakata sapaan dasar bahasa Jawa sehari-hari',
      evidenceIndicator: 'LKPD padanan kata ngoko–krama dan praktik dialog izin/menyapa guru berpasangan',
      estimatedHours: 12,
      status: 'Aktif',
    },
    {
      id: 'tp_mulok_02',
      subjectId: 'sub_mulok',
      cpId: 'cp_mulok_01',
      code: 'TP.ML.5.2',
      semesterTarget: 1,
      element: 'Sastra Jawa (Cerita & Tembang)',
      statement:
        'Peserta didik dapat memahami isi cerita wayang/cerita rakyat Jawa Timur serta melagukan tembang dolanan atau tembang macapat Pangkur dasar dan menjelaskan pitutur luhurnya.',
      measurableVerb: 'menjelaskan',
      singleFocus: 'Cerita wayang/rakyat Jawa Timur & tembang macapat Pangkur',
      competency: 'Menemukan tokoh, watak, amanat cerita, serta guru gatra/wilangan/lagu tembang Pangkur',
      material: 'Cerita rakyat Jawa Timur/Ponorogo-Magetan, kisah tokoh wayang, tembang dolanan & Pangkur',
      prerequisite: 'TP.ML.5.1 (Pemahaman kosakata budi pekerti Jawa)',
      evidenceIndicator: 'Ringkasan watak tokoh cerita rakyat dan identifikasi pitutur luhur tembang Pangkur',
      estimatedHours: 12,
      status: 'Aktif',
    },
    {
      id: 'tp_mulok_03',
      subjectId: 'sub_mulok',
      cpId: 'cp_mulok_01',
      code: 'TP.ML.5.3',
      semesterTarget: 2,
      element: 'Aksara Jawa',
      statement:
        'Peserta didik dapat membaca dan menulis kata serta kalimat sederhana berhuruf Aksara Jawa nglegena (ha–nga) menggunakan sandhangan swara dan panyigeg wanda dasar secara rapi.',
      measurableVerb: 'menulis',
      singleFocus: 'Membaca & menulis Aksara Jawa nglegena + sandhangan',
      competency: 'Menerapkan wulu, suku, taling, pepet, taling tarung, layar, wignyan, cecak, dan pangkon',
      material: '20 Aksara Jawa nglegena, sandhangan swara, sandhangan panyigeg wanda, penulisan kata lokal',
      prerequisite: 'Pengenalan 20 huruf aksara nglegena Kelas IV',
      evidenceIndicator: 'LKPD gladhen membaca-menulis 5 kata & 2 kalimat bersandhangan dan kartu nama aksara Jawa',
      estimatedHours: 12,
      status: 'Aktif',
    },
    {
      id: 'tp_mulok_04',
      subjectId: 'sub_mulok',
      cpId: 'cp_mulok_01',
      code: 'TP.ML.5.4',
      semesterTarget: 2,
      element: 'Pariwara, Unen-Unen & Sesorah',
      statement:
        'Peserta didik dapat memahami makna unen-unen Jawa (paribasan/bebasan), teks pariwara (iklan) sederhana, serta menyusun dan membacakan sesorah (pidato) cekak basa Jawa secara santun.',
      measurableVerb: 'menyusun',
      singleFocus: 'Paribasan, teks pariwara & sesorah cekak basa Jawa',
      competency: 'Mengartikan paribasan sehari-hari dan menyusun pidato singkat acara sekolah',
      material: 'Contoh pariwara produk lokal, 10 paribasan populer, struktur sesorah cekak (pambuka-isi-panutup)',
      prerequisite: 'TP.ML.5.1 (Ragam basa krama alus untuk berpidato)',
      evidenceIndicator: 'Naskah sesorah cekak 3 bagian dan ketepatan arti 3 paribasan Jawa',
      estimatedHours: 12,
      status: 'Aktif',
    },

    // =========================================================================
    // 8. KODING & KECERDASAN ARTIFISIAL (4 TP: Semester 1 = 2 TP, Semester 2 = 2 TP)
    // =========================================================================
    {
      id: 'tp_kka_01',
      subjectId: 'sub_kka',
      cpId: 'cp_kka_01',
      code: 'TP.KKA.5.1',
      semesterTarget: 1,
      element: 'Berpikir Komputasional',
      statement:
        'Peserta didik dapat memecah masalah sehari-hari menjadi langkah-langkah kecil (dekomposisi) dan menyusun algoritma berurutan yang tepat dengan atau tanpa komputer (unplugged).',
      measurableVerb: 'menyusun',
      singleFocus: 'Dekomposisi masalah & algoritma langkah berurutan',
      competency: 'Merancang urutan instruksi bebas ambigu untuk mencapai tujuan pada papan petak',
      material: 'Dekomposisi tugas harian, kartu perintah panah (unplugged), urutan blok perintah visual',
      prerequisite: 'Membaca instruksi langkah demi langkah dan arah kanan-kiri',
      evidenceIndicator: 'Kartu algoritma rute grid 5x5 tanpa menabrak rintangan',
      estimatedHours: 12,
      status: 'Aktif',
    },
    {
      id: 'tp_kka_02',
      subjectId: 'sub_kka',
      cpId: 'cp_kka_01',
      code: 'TP.KKA.5.2',
      semesterTarget: 1,
      element: 'Berpikir Komputasional & Pemrograman',
      statement:
        'Peserta didik dapat mengenali pola pengulangan (loop), menerapkan logika percabangan kondisi sederhana (JIKA–MAKA / IF–ELSE), serta menemukan dan memperbaiki kesalahan alur (debugging).',
      measurableVerb: 'menerapkan',
      singleFocus: 'Pengenalan pola (loop), percabangan IF–ELSE & debugging',
      competency: 'Menyingkat instruksi berulang dan menelusuri bug pada alur perintah',
      material: 'Aturan pengulangan (Ulangi N kali), kartu kondisi JIKA-MAKA-LAINNYA, latihan debugging berpasangan',
      prerequisite: 'TP.KKA.5.1 (Algoritma berurutan)',
      evidenceIndicator: 'Perbaikan minimal 2 kesalahan logika (bug) pada kartu algoritma dan penyusunan 1 aturan IF-ELSE',
      estimatedHours: 12,
      status: 'Aktif',
    },
    {
      id: 'tp_kka_03',
      subjectId: 'sub_kka',
      cpId: 'cp_kka_01',
      code: 'TP.KKA.5.3',
      semesterTarget: 2,
      element: 'Literasi Digital & Keamanan',
      statement:
        'Peserta didik dapat menerapkan aturan keamanan digital, menjaga kerahasiaan data pribadi, menyusun kata sandi kuat, serta memahami jejak digital yang sehat dan beretika.',
      measurableVerb: 'menerapkan',
      singleFocus: 'Keamanan privasi data, kata sandi kuat & jejak digital sehat',
      competency: 'Memilah informasi publik vs rahasia dan mengenali risiko pesan/tautan mencurigakan',
      material: 'Privasi data pribadi anak, kriteria kata sandi aman, jejak digital, sopan santun bermedia',
      prerequisite: 'Pengalaman memakai perangkat belajar/komputer sekolah',
      evidenceIndicator: 'Lembar analisis studi kasus privasi digital dan kriteria sandi aman',
      estimatedHours: 12,
      status: 'Aktif',
    },
    {
      id: 'tp_kka_04',
      subjectId: 'sub_kka',
      cpId: 'cp_kka_01',
      code: 'TP.KKA.5.4',
      semesterTarget: 2,
      element: 'Kecerdasan Artifisial & Etika',
      statement:
        'Peserta didik dapat menjelaskan prinsip dasar cara kerja Kecerdasan Artifisial (Input–Pola–Prediksi), mengenali contohnya di sekitar, serta mempraktikkan etika penggunaan AI secara jujur dan cek fakta.',
      measurableVerb: 'menjelaskan',
      singleFocus: 'Cara kerja dasar AI (Input–Pola–Prediksi) & etika cek fakta',
      competency: 'Memahami peran data latih pada hasil prediksi AI dan selalu memverifikasi kebenaran output',
      material: 'Simulasi klasifikasi data latih AI unplugged, contoh AI sehari-hari, kejujuran belajar & verifikasi sumber',
      prerequisite: 'TP.KKA.5.2 (Logika pengenalan pola & kondisi)',
      evidenceIndicator: 'Hasil simulasi klasifikasi data latih dan kesepakatan 4 Aturan Emas Etika AI Kelas V',
      estimatedHours: 12,
      status: 'Aktif',
    },
  ];

  // =========================================================================
  // ALUR TUJUAN PEMBELAJARAN (ATP) — SELURUH 38 TP DI KEDUA SEMESTER
  // =========================================================================
  const atps = [
    // Bahasa Indonesia (Sem 1 & 2)
    { id: 'atp_03', subjectId: 'sub_bind', semester: 1, tpId: 'tp_bind_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 16, flowNotes: 'Penguatan ide pokok, fakta-opini & kosakata denotatif/konotatif di awal Sem 1', status: 'Siap digunakan' },
    { id: 'atp_bind_02', subjectId: 'sub_bind', semester: 1, tpId: 'tp_bind_02', orderIndex: 2, prerequisiteTpCode: 'TP.BIN.5.1', allocatedHours: 16, flowNotes: 'Apresiasi unsur intrinsik cerita, majas & kalimat langsung-tidak langsung', status: 'Siap digunakan' },
    { id: 'atp_bind_03', subjectId: 'sub_bind', semester: 1, tpId: 'tp_bind_03', orderIndex: 3, prerequisiteTpCode: 'TP.BIN.5.1', allocatedHours: 16, flowNotes: 'Menulis teks deskripsi, prosedur & surat pribadi dengan kaidah EYD', status: 'Siap digunakan' },
    { id: 'atp_bind_04', subjectId: 'sub_bind', semester: 2, tpId: 'tp_bind_04', orderIndex: 1, prerequisiteTpCode: 'TP.BIN.5.3', allocatedHours: 16, flowNotes: 'Membaca memindai infografis & menulis surat undangan resmi kegiatan kelas', status: 'Siap digunakan' },
    { id: 'atp_bind_05', subjectId: 'sub_bind', semester: 2, tpId: 'tp_bind_05', orderIndex: 2, prerequisiteTpCode: 'TP.BIN.5.1', allocatedHours: 16, flowNotes: 'Menyimak teks eksplanasi/wawancara & menyusun kalimat ajakan poster/iklan', status: 'Siap digunakan' },
    { id: 'atp_bind_06', subjectId: 'sub_bind', semester: 2, tpId: 'tp_bind_06', orderIndex: 3, prerequisiteTpCode: 'TP.BIN.5.4', allocatedHours: 16, flowNotes: 'Menulis teks eksposisi/tanggapan & presentasi pidato sederhana menutup Sem 2', status: 'Siap digunakan' },

    // Matematika (Sem 1 & 2)
    { id: 'atp_01', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 14, flowNotes: 'Fondasi nilai tempat bilangan cacah besar & uang di awal Sem 1', status: 'Siap digunakan' },
    { id: 'atp_02', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_02', orderIndex: 2, prerequisiteTpCode: 'TP.MAT.5.1', allocatedHours: 16, flowNotes: 'Perbandingan serta penjumlahan/pengurangan pecahan berbeda penyebut', status: 'Siap digunakan' },
    { id: 'atp_mat_03', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_04', orderIndex: 3, prerequisiteTpCode: 'TP.MAT.5.1', allocatedHours: 15, flowNotes: 'Bilangan prima, KPK, dan FPB dalam soal kontekstual', status: 'Siap digunakan' },
    { id: 'atp_mat_03b', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_03', orderIndex: 4, prerequisiteTpCode: 'TP.MAT.5.2', allocatedHours: 15, flowNotes: 'Desimal dasar, perkalian pecahan & keliling bangun datar menutup Sem 1', status: 'Siap digunakan' },
    { id: 'atp_mat_04', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_05', orderIndex: 1, prerequisiteTpCode: 'TP.MAT.5.4', allocatedHours: 16, flowNotes: 'Luas bangun datar segitiga, segiempat & bangun datar gabungan', status: 'Siap digunakan' },
    { id: 'atp_mat_07', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_08', orderIndex: 2, prerequisiteTpCode: '-', allocatedHours: 14, flowNotes: 'Mengukur besar sudut dengan busur derajat & ciri bangun ruang', status: 'Siap digunakan' },
    { id: 'atp_mat_05', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_06', orderIndex: 3, prerequisiteTpCode: 'TP.MAT.5.5', allocatedHours: 15, flowNotes: 'Jaring-jaring dan volume kubus serta balok', status: 'Siap digunakan' },
    { id: 'atp_mat_06', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_07', orderIndex: 4, prerequisiteTpCode: '-', allocatedHours: 15, flowNotes: 'Pengumpulan dan penyajian tabel frekuensi, piktogram & diagram batang', status: 'Siap digunakan' },

    // IPAS (Sem 1 & 2)
    { id: 'atp_04', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 15, flowNotes: 'Unit 1 Sem 1: Cahaya, bunyi & kesehatan indra mata/telinga', status: 'Siap digunakan' },
    { id: 'atp_ipas_02', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_02', orderIndex: 2, prerequisiteTpCode: '-', allocatedHours: 15, flowNotes: 'Unit 2 Sem 1: Ekosistem, rantai & jaring-jaring makanan', status: 'Siap digunakan' },
    { id: 'atp_ipas_03', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_03', orderIndex: 3, prerequisiteTpCode: '-', allocatedHours: 15, flowNotes: 'Unit 3 Sem 1: Magnet, listrik sederhana & teknologi sekitar', status: 'Siap digunakan' },
    { id: 'atp_ipas_04', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_04', orderIndex: 4, prerequisiteTpCode: '-', allocatedHours: 15, flowNotes: 'Unit 4 Sem 1: Perubahan bumi, kenampakan alam & siklus air', status: 'Siap digunakan' },
    { id: 'atp_ipas_05', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_05', orderIndex: 1, prerequisiteTpCode: 'TP.IPAS.5.2', allocatedHours: 15, flowNotes: 'Unit 5 Sem 2: Sistem pernapasan, pencernaan, pertumbuhan & gizi seimbang', status: 'Siap digunakan' },
    { id: 'atp_ipas_06', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_06', orderIndex: 2, prerequisiteTpCode: 'TP.IPAS.5.4', allocatedHours: 15, flowNotes: 'Unit 6 Sem 2: Peta Indonesia negara maritim-agraris & keanekaragaman hayati', status: 'Siap digunakan' },
    { id: 'atp_ipas_07', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_07', orderIndex: 3, prerequisiteTpCode: 'TP.IPAS.5.6', allocatedHours: 15, flowNotes: 'Unit 7 Sem 2: Warisan budaya daerah & perjuangan pahlawan lokal', status: 'Siap digunakan' },
    { id: 'atp_ipas_08', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_08', orderIndex: 4, prerequisiteTpCode: 'TP.IPAS.5.6', allocatedHours: 15, flowNotes: 'Unit 8 Sem 2: Aktivitas ekonomi lokal, produk unggulan & pelestarian alam', status: 'Siap digunakan' },

    // Pendidikan Pancasila (Sem 1 & 2)
    { id: 'atp_pkn_01', subjectId: 'sub_pkn', semester: 1, tpId: 'tp_pkn_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 24, flowNotes: 'Sejarah lahir & kesatuan nilai antarsila Pancasila dalam keseharian', status: 'Siap digunakan' },
    { id: 'atp_pkn_02', subjectId: 'sub_pkn', semester: 1, tpId: 'tp_pkn_02', orderIndex: 2, prerequisiteTpCode: 'TP.PP.5.1', allocatedHours: 24, flowNotes: 'Norma, hak, kewajiban & praktik musyawarah mufakat kelas', status: 'Siap digunakan' },
    { id: 'atp_pkn_03', subjectId: 'sub_pkn', semester: 2, tpId: 'tp_pkn_03', orderIndex: 1, prerequisiteTpCode: 'TP.PP.5.1', allocatedHours: 24, flowNotes: 'Keragaman budaya daerah dalam bingkai Bhinneka Tunggal Ika', status: 'Siap digunakan' },
    { id: 'atp_pkn_04', subjectId: 'sub_pkn', semester: 2, tpId: 'tp_pkn_04', orderIndex: 2, prerequisiteTpCode: 'TP.PP.5.3', allocatedHours: 24, flowNotes: 'Mengenal wilayah kabupaten/provinsi NKRI & gotong royong bela negara', status: 'Siap digunakan' },

    // Seni Rupa (Sem 1 & 2)
    { id: 'atp_seni_01', subjectId: 'sub_seni', semester: 1, tpId: 'tp_seni_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 18, flowNotes: 'Eksplorasi unsur rupa & prinsip ritme ragam hias 2D Nusantara', status: 'Siap digunakan' },
    { id: 'atp_seni_02', subjectId: 'sub_seni', semester: 1, tpId: 'tp_seni_02', orderIndex: 2, prerequisiteTpCode: 'TP.SR.5.1', allocatedHours: 18, flowNotes: 'Praktik teknik ikatan dan simpul dasar makrame fungsional', status: 'Siap digunakan' },
    { id: 'atp_seni_03', subjectId: 'sub_seni', semester: 2, tpId: 'tp_seni_03', orderIndex: 1, prerequisiteTpCode: 'TP.SR.5.1', allocatedHours: 18, flowNotes: 'Karya anyaman motif tunggal & motif ganda berpola seimbang', status: 'Siap digunakan' },
    { id: 'atp_seni_04', subjectId: 'sub_seni', semester: 2, tpId: 'tp_seni_04', orderIndex: 2, prerequisiteTpCode: 'TP.SR.5.3', allocatedHours: 18, flowNotes: 'Karya 3D daur ulang ramah lingkungan & apresiasi pameran kelas', status: 'Siap digunakan' },

    // Bahasa Inggris (Sem 1 & 2)
    { id: 'atp_bing_01', subjectId: 'sub_bing', semester: 1, tpId: 'tp_bing_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 8, flowNotes: 'Unit 1–2: Rasa makanan/minuman & quantifiers', status: 'Siap digunakan' },
    { id: 'atp_bing_02', subjectId: 'sub_bing', semester: 1, tpId: 'tp_bing_02', orderIndex: 2, prerequisiteTpCode: 'TP.BING.5.1', allocatedHours: 8, flowNotes: 'Unit 3–4: Harga makanan & dialog kantin sehat', status: 'Siap digunakan' },
    { id: 'atp_bing_03', subjectId: 'sub_bing', semester: 1, tpId: 'tp_bing_03', orderIndex: 3, prerequisiteTpCode: '-', allocatedHours: 8, flowNotes: 'Unit 5: Parts of the body & simple health complaints', status: 'Siap digunakan' },
    { id: 'atp_bing_04', subjectId: 'sub_bing', semester: 2, tpId: 'tp_bing_04', orderIndex: 1, prerequisiteTpCode: 'TP.BING.5.3', allocatedHours: 8, flowNotes: 'Unit 6–7: Clothes & healthy daily routines', status: 'Siap digunakan' },
    { id: 'atp_bing_05', subjectId: 'sub_bing', semester: 2, tpId: 'tp_bing_05', orderIndex: 2, prerequisiteTpCode: '-', allocatedHours: 8, flowNotes: 'Unit 8–9: Comparative & superlative adjectives (-er / -est)', status: 'Siap digunakan' },
    { id: 'atp_bing_06', subjectId: 'sub_bing', semester: 2, tpId: 'tp_bing_06', orderIndex: 3, prerequisiteTpCode: '-', allocatedHours: 8, flowNotes: 'Unit 10: Months, ordinal dates & public places directions', status: 'Siap digunakan' },

    // Muatan Lokal Bahasa Jawa (Sem 1 & 2)
    { id: 'atp_mulok_01', subjectId: 'sub_mulok', semester: 1, tpId: 'tp_mulok_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 12, flowNotes: 'Pacelathon unggah-ungguh basa ngoko lan krama alus', status: 'Siap digunakan' },
    { id: 'atp_mulok_02', subjectId: 'sub_mulok', semester: 1, tpId: 'tp_mulok_02', orderIndex: 2, prerequisiteTpCode: 'TP.ML.5.1', allocatedHours: 12, flowNotes: 'Cerita wayang/rakyat Jawa Timur & tembang macapat Pangkur', status: 'Siap digunakan' },
    { id: 'atp_mulok_03', subjectId: 'sub_mulok', semester: 2, tpId: 'tp_mulok_03', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 12, flowNotes: 'Membaca lan nulis Aksara Jawa nglegena + sandhangan swara/panyigeg', status: 'Siap digunakan' },
    { id: 'atp_mulok_04', subjectId: 'sub_mulok', semester: 2, tpId: 'tp_mulok_04', orderIndex: 2, prerequisiteTpCode: 'TP.ML.5.1', allocatedHours: 12, flowNotes: 'Pariwara sederhana, paribasan & sesorah cekak basa Jawa', status: 'Siap digunakan' },

    // Koding & Kecerdasan Artifisial (Sem 1 & 2)
    { id: 'atp_kka_01', subjectId: 'sub_kka', semester: 1, tpId: 'tp_kka_01', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 12, flowNotes: 'Dekomposisi masalah & algoritma langkah berurutan (unplugged)', status: 'Siap digunakan' },
    { id: 'atp_kka_02', subjectId: 'sub_kka', semester: 1, tpId: 'tp_kka_02', orderIndex: 2, prerequisiteTpCode: 'TP.KKA.5.1', allocatedHours: 12, flowNotes: 'Pola pengulangan, logika percabangan IF–ELSE & debugging', status: 'Siap digunakan' },
    { id: 'atp_kka_03', subjectId: 'sub_kka', semester: 2, tpId: 'tp_kka_03', orderIndex: 1, prerequisiteTpCode: '-', allocatedHours: 12, flowNotes: 'Keamanan privasi data, kata sandi kuat & jejak digital sehat', status: 'Siap digunakan' },
    { id: 'atp_kka_04', subjectId: 'sub_kka', semester: 2, tpId: 'tp_kka_04', orderIndex: 2, prerequisiteTpCode: 'TP.KKA.5.2', allocatedHours: 12, flowNotes: 'Cara kerja dasar AI (Input–Pola–Prediksi) & etika cek fakta', status: 'Siap digunakan' },
  ];

  // =========================================================================
  // PROGRAM TAHUNAN (PROTA) — 38 BARIS LENGKAP SEM 1 & SEM 2
  // =========================================================================
  const protas = [
    // Bahasa Indonesia (6)
    { id: 'prota_08', subjectId: 'sub_bind', semester: 1, orderIndex: 1, tpId: 'tp_bind_01', tpSummary: 'TP.BIN.5.1 — Ide Pokok, Fakta-Opini & Makna Kosakata', estimatedWeeks: 3, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - Agustus (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_09', subjectId: 'sub_bind', semester: 1, orderIndex: 2, tpId: 'tp_bind_02', tpSummary: 'TP.BIN.5.2 — Unsur Intrinsik Cerita, Majas & Kalimat Langsung', estimatedWeeks: 3, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Agustus - September (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_10', subjectId: 'sub_bind', semester: 1, orderIndex: 3, tpId: 'tp_bind_03', tpSummary: 'TP.BIN.5.3 — Menulis Deskripsi, Prosedur & Surat Pribadi (EYD)', estimatedWeeks: 3, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Oktober - November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_11', subjectId: 'sub_bind', semester: 2, orderIndex: 1, tpId: 'tp_bind_04', tpSummary: 'TP.BIN.5.4 — Membaca Memindai Infografis & Surat Undangan Resmi', estimatedWeeks: 3, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Februari (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_bind_05', subjectId: 'sub_bind', semester: 2, orderIndex: 2, tpId: 'tp_bind_05', tpSummary: 'TP.BIN.5.5 — Teks Eksplanasi, Wawancara & Kalimat Ajakan Poster', estimatedWeeks: 3, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Maret - April (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_bind_06', subjectId: 'sub_bind', semester: 2, orderIndex: 3, tpId: 'tp_bind_06', tpSummary: 'TP.BIN.5.6 — Teks Eksposisi/Tanggapan & Pidato Sederhana', estimatedWeeks: 3, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Mei - Juni (Sem 2)', status: 'Siap digunakan' },

    // Matematika (8)
    { id: 'prota_01', subjectId: 'sub_mat', semester: 1, orderIndex: 1, tpId: 'tp_mat_01', tpSummary: 'TP.MAT.5.1 — Bilangan Cacah s.d. 100.000/1.000.000 & Uang', estimatedWeeks: 3, estimatedHours: 14, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - Agustus (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_02', subjectId: 'sub_mat', semester: 1, orderIndex: 2, tpId: 'tp_mat_02', tpSummary: 'TP.MAT.5.2 — Penjumlahan & Pengurangan Pecahan', estimatedWeeks: 4, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Agustus - September (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_04', subjectId: 'sub_mat', semester: 1, orderIndex: 3, tpId: 'tp_mat_04', tpSummary: 'TP.MAT.5.3 — Faktorisasi Prima, KPK & FPB', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Oktober (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_mat_04b', subjectId: 'sub_mat', semester: 1, orderIndex: 4, tpId: 'tp_mat_03', tpSummary: 'TP.MAT.5.4 — Desimal Dasar, Perkalian Pecahan & Keliling Bangun Datar', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_05', subjectId: 'sub_mat', semester: 2, orderIndex: 1, tpId: 'tp_mat_05', tpSummary: 'TP.MAT.5.5 — Luas Bangun Datar & Bangun Gabungan', estimatedWeeks: 4, estimatedHours: 16, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Februari (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_mat_08', subjectId: 'sub_mat', semester: 2, orderIndex: 2, tpId: 'tp_mat_08', tpSummary: 'TP.MAT.5.6 — Pengukuran Sudut (Busur) & Ciri Bangun Ruang', estimatedWeeks: 3, estimatedHours: 14, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Februari - Maret (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_06', subjectId: 'sub_mat', semester: 2, orderIndex: 3, tpId: 'tp_mat_06', tpSummary: 'TP.MAT.5.7 — Jaring-Jaring & Volume Kubus/Balok', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'April (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_07', subjectId: 'sub_mat', semester: 2, orderIndex: 4, tpId: 'tp_mat_07', tpSummary: 'TP.MAT.5.8 — Tabel Frekuensi, Piktogram & Diagram Batang', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Mei (Sem 2)', status: 'Siap digunakan' },

    // IPAS (8)
    { id: 'prota_03', subjectId: 'sub_ipas', semester: 1, orderIndex: 1, tpId: 'tp_ipas_01', tpSummary: 'TP.IPAS.5.1 — Cahaya, Bunyi & Kesehatan Indra', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - Agustus (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_12', subjectId: 'sub_ipas', semester: 1, orderIndex: 2, tpId: 'tp_ipas_02', tpSummary: 'TP.IPAS.5.2 — Ekosistem, Rantai & Jaring-Jaring Makanan', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Agustus - September (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_13', subjectId: 'sub_ipas', semester: 1, orderIndex: 3, tpId: 'tp_ipas_03', tpSummary: 'TP.IPAS.5.3 — Magnet, Listrik Sederhana & Teknologi Sekitar', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Oktober (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_ipas_04', subjectId: 'sub_ipas', semester: 1, orderIndex: 4, tpId: 'tp_ipas_04', tpSummary: 'TP.IPAS.5.4 — Kenampakan Bumi Berubah & Siklus Air Bersih', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_14', subjectId: 'sub_ipas', semester: 2, orderIndex: 1, tpId: 'tp_ipas_05', tpSummary: 'TP.IPAS.5.5 — Sistem Pernapasan, Pencernaan & Gizi Seimbang', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Februari (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_15', subjectId: 'sub_ipas', semester: 2, orderIndex: 2, tpId: 'tp_ipas_06', tpSummary: 'TP.IPAS.5.6 — Peta Indonesia (Maritim-Agraris) & Hayati', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Februari - Maret (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_ipas_07', subjectId: 'sub_ipas', semester: 2, orderIndex: 3, tpId: 'tp_ipas_07', tpSummary: 'TP.IPAS.5.7 — Warisan Budaya Daerah & Pahlawan Lokal', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'April (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_ipas_08', subjectId: 'sub_ipas', semester: 2, orderIndex: 4, tpId: 'tp_ipas_08', tpSummary: 'TP.IPAS.5.8 — Aktivitas Ekonomi Lokal & Pelestarian Alam', estimatedWeeks: 3, estimatedHours: 15, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Mei (Sem 2)', status: 'Siap digunakan' },

    // Pendidikan Pancasila (4)
    { id: 'prota_16', subjectId: 'sub_pkn', semester: 1, orderIndex: 1, tpId: 'tp_pkn_01', tpSummary: 'TP.PP.5.1 — Sejarah Lahir & Kesatuan Nilai Pancasila', estimatedWeeks: 6, estimatedHours: 24, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - September (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_17', subjectId: 'sub_pkn', semester: 1, orderIndex: 2, tpId: 'tp_pkn_02', tpSummary: 'TP.PP.5.2 — Norma, Hak-Kewajiban & Musyawarah Kelas', estimatedWeeks: 6, estimatedHours: 24, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Oktober - November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_18', subjectId: 'sub_pkn', semester: 2, orderIndex: 1, tpId: 'tp_pkn_03', tpSummary: 'TP.PP.5.3 — Keragaman Budaya Daerah & Bhinneka Tunggal Ika', estimatedWeeks: 6, estimatedHours: 24, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Maret (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_pkn_04', subjectId: 'sub_pkn', semester: 2, orderIndex: 2, tpId: 'tp_pkn_04', tpSummary: 'TP.PP.5.4 — Wilayah Kabupaten/Provinsi NKRI & Gotong Royong', estimatedWeeks: 6, estimatedHours: 24, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'April - Mei (Sem 2)', status: 'Siap digunakan' },

    // Seni Rupa (4)
    { id: 'prota_19', subjectId: 'sub_seni', semester: 1, orderIndex: 1, tpId: 'tp_seni_01', tpSummary: 'TP.SR.5.1 — Prinsip Ritme & Ragam Hias 2D Nusantara', estimatedWeeks: 6, estimatedHours: 18, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - September (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_seni_02', subjectId: 'sub_seni', semester: 1, orderIndex: 2, tpId: 'tp_seni_02', tpSummary: 'TP.SR.5.2 — Teknik Ikatan & Simpul Dasar Makrame', estimatedWeeks: 6, estimatedHours: 18, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Oktober - November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_20', subjectId: 'sub_seni', semester: 2, orderIndex: 1, tpId: 'tp_seni_03', tpSummary: 'TP.SR.5.3 — Karya Anyaman Motif Tunggal & Ganda', estimatedWeeks: 6, estimatedHours: 18, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Maret (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_seni_04', subjectId: 'sub_seni', semester: 2, orderIndex: 2, tpId: 'tp_seni_04', tpSummary: 'TP.SR.5.4 — Karya 3D Daur Ulang & Apresiasi Pameran', estimatedWeeks: 6, estimatedHours: 18, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'April - Mei (Sem 2)', status: 'Siap digunakan' },

    // Bahasa Inggris (6)
    { id: 'prota_21', subjectId: 'sub_bing', semester: 1, orderIndex: 1, tpId: 'tp_bing_01', tpSummary: 'TP.BING.5.1 — Taste of Food/Drinks & Quantifiers', estimatedWeeks: 4, estimatedHours: 8, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - Agustus (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_bing_02', subjectId: 'sub_bing', semester: 1, orderIndex: 2, tpId: 'tp_bing_02', tpSummary: 'TP.BING.5.2 — Simple Prices & Canteen Shopping Dialogue', estimatedWeeks: 4, estimatedHours: 8, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'September - Oktober (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_bing_03', subjectId: 'sub_bing', semester: 1, orderIndex: 3, tpId: 'tp_bing_03', tpSummary: 'TP.BING.5.3 — Parts of Body & Health Complaints', estimatedWeeks: 4, estimatedHours: 8, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_22', subjectId: 'sub_bing', semester: 2, orderIndex: 1, tpId: 'tp_bing_04', tpSummary: 'TP.BING.5.4 — Clothes & Healthy Daily Routines', estimatedWeeks: 4, estimatedHours: 8, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Februari (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_bing_05', subjectId: 'sub_bing', semester: 2, orderIndex: 2, tpId: 'tp_bing_05', tpSummary: 'TP.BING.5.5 — Comparative & Superlative Adjectives (-er/-est)', estimatedWeeks: 4, estimatedHours: 8, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Maret - April (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_bing_06', subjectId: 'sub_bing', semester: 2, orderIndex: 3, tpId: 'tp_bing_06', tpSummary: 'TP.BING.5.6 — Months, Ordinal Dates & Public Places', estimatedWeeks: 4, estimatedHours: 8, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Mei (Sem 2)', status: 'Siap digunakan' },

    // Muatan Lokal Bahasa Jawa (4)
    { id: 'prota_25', subjectId: 'sub_mulok', semester: 1, orderIndex: 1, tpId: 'tp_mulok_01', tpSummary: 'TP.ML.5.1 — Pacelathon Unggah-Ungguh Basa Ngoko–Krama', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - September (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_mulok_02', subjectId: 'sub_mulok', semester: 1, orderIndex: 2, tpId: 'tp_mulok_02', tpSummary: 'TP.ML.5.2 — Cerita Rakyat Jawa Timur & Tembang Pangkur', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Oktober - November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_26', subjectId: 'sub_mulok', semester: 2, orderIndex: 1, tpId: 'tp_mulok_03', tpSummary: 'TP.ML.5.3 — Maca lan Nulis Aksara Jawa & Sandhangan', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Maret (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_mulok_04', subjectId: 'sub_mulok', semester: 2, orderIndex: 2, tpId: 'tp_mulok_04', tpSummary: 'TP.ML.5.4 — Pariwara, Paribasan & Sesorah Cekak Basa Jawa', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'April - Mei (Sem 2)', status: 'Siap digunakan' },

    // Koding & Kecerdasan Artifisial (4)
    { id: 'prota_27', subjectId: 'sub_kka', semester: 1, orderIndex: 1, tpId: 'tp_kka_01', tpSummary: 'TP.KKA.5.1 — Dekomposisi & Algoritma Berurutan (Unplugged)', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Juli - September (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_kka_02', subjectId: 'sub_kka', semester: 1, orderIndex: 2, tpId: 'tp_kka_02', tpSummary: 'TP.KKA.5.2 — Pengulangan (Loop), Percabangan IF-ELSE & Debugging', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Oktober - November (Sem 1)', status: 'Siap digunakan' },
    { id: 'prota_28', subjectId: 'sub_kka', semester: 2, orderIndex: 1, tpId: 'tp_kka_03', tpSummary: 'TP.KKA.5.3 — Keamanan Privasi Data, Sandi Kuat & Jejak Digital', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'Januari - Maret (Sem 2)', status: 'Siap digunakan' },
    { id: 'prota_kka_04', subjectId: 'sub_kka', semester: 2, orderIndex: 2, tpId: 'tp_kka_04', tpSummary: 'TP.KKA.5.4 — Prinsip Kerja AI (Input-Pola-Prediksi) & Cek Fakta', estimatedWeeks: 6, estimatedHours: 12, sourceOrigin: 'ATP', adjustmentReason: '', notes: 'April - Mei (Sem 2)', status: 'Siap digunakan' },
  ];

  // =========================================================================
  // PROGRAM SEMESTER (PROMES) — JADWAL PEKANAN LENGKAP SEM 1 & SEM 2 (38 BARIS)
  // =========================================================================
  const promes = [
    // --- SEMESTER 1 (Juli - November 2026) ---
    // Bahasa Indonesia
    { id: 'prom_05', subjectId: 'sub_bind', semester: 1, tpId: 'tp_bind_01', tpSummary: 'TP.BIN.5.1 — Ide Pokok, Fakta-Opini & Makna Kosakata', weekRange: 'Minggu 2–4 Juli', dateRange: '20-07-2026 s.d. 07-08-2026', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_06', subjectId: 'sub_bind', semester: 1, tpId: 'tp_bind_02', tpSummary: 'TP.BIN.5.2 — Unsur Intrinsik Cerita, Majas & Kalimat Langsung', weekRange: 'Minggu 2 Agustus – 1 September', dateRange: '10-08-2026 s.d. 04-09-2026', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: 'Periksa hari libur 17-08-2026 pada minggu ke-3 Agustus', status: 'Siap digunakan' },
    { id: 'prom_bind_03', subjectId: 'sub_bind', semester: 1, tpId: 'tp_bind_03', tpSummary: 'TP.BIN.5.3 — Menulis Deskripsi, Prosedur & Surat Pribadi (EYD)', weekRange: 'Minggu 1–3 Oktober', dateRange: '05-10-2026 s.d. 23-10-2026', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Matematika
    { id: 'prom_01', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_01', tpSummary: 'TP.MAT.5.1 — Bilangan Cacah s.d. 100.000/1.000.000 & Uang', weekRange: 'Minggu 2–4 Juli', dateRange: '20-07-2026 s.d. 07-08-2026', hoursAllocated: 14, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_02', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_02', tpSummary: 'TP.MAT.5.2 — Penjumlahan & Pengurangan Pecahan Berpenyebut Berbeda', weekRange: 'Minggu 2 Agustus – 1 September', dateRange: '10-08-2026 s.d. 04-09-2026', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: 'Periksa hari libur 17-08-2026 pada minggu ke-3 Agustus', status: 'Perlu revisi' },
    { id: 'prom_04', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_04', tpSummary: 'TP.MAT.5.3 — Faktorisasi Prima, KPK & FPB', weekRange: 'Minggu 1–3 Oktober', dateRange: '05-10-2026 s.d. 23-10-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_mat_04b', subjectId: 'sub_mat', semester: 1, tpId: 'tp_mat_03', tpSummary: 'TP.MAT.5.4 — Desimal Dasar, Perkalian Pecahan & Keliling Bangun Datar', weekRange: 'Minggu 1–3 November', dateRange: '02-11-2026 s.d. 20-11-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // IPAS
    { id: 'prom_03', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_01', tpSummary: 'TP.IPAS.5.1 — Cahaya, Bunyi & Kesehatan Indra', weekRange: 'Minggu 2–4 Juli', dateRange: '20-07-2026 s.d. 07-08-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_07', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_02', tpSummary: 'TP.IPAS.5.2 — Ekosistem, Rantai & Jaring-Jaring Makanan', weekRange: 'Minggu 2 Agustus – 1 September', dateRange: '10-08-2026 s.d. 04-09-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_08', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_03', tpSummary: 'TP.IPAS.5.3 — Magnet, Listrik Sederhana & Teknologi Sekitar', weekRange: 'Minggu 1–3 Oktober', dateRange: '05-10-2026 s.d. 23-10-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_ipas_04', subjectId: 'sub_ipas', semester: 1, tpId: 'tp_ipas_04', tpSummary: 'TP.IPAS.5.4 — Kenampakan Bumi Berubah & Siklus Air Bersih', weekRange: 'Minggu 1–3 November', dateRange: '02-11-2026 s.d. 20-11-2026', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Pendidikan Pancasila
    { id: 'prom_09', subjectId: 'sub_pkn', semester: 1, tpId: 'tp_pkn_01', tpSummary: 'TP.PP.5.1 — Sejarah Lahir & Kesatuan Nilai Pancasila', weekRange: 'Minggu 3 Juli – 2 September', dateRange: '20-07-2026 s.d. 11-09-2026', hoursAllocated: 24, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_10', subjectId: 'sub_pkn', semester: 1, tpId: 'tp_pkn_02', tpSummary: 'TP.PP.5.2 — Norma, Hak-Kewajiban & Musyawarah Kelas', weekRange: 'Minggu 1 Oktober – 3 November', dateRange: '05-10-2026 s.d. 20-11-2026', hoursAllocated: 24, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Seni Rupa
    { id: 'prom_11', subjectId: 'sub_seni', semester: 1, tpId: 'tp_seni_01', tpSummary: 'TP.SR.5.1 — Prinsip Ritme & Karya Ragam Hias 2D', weekRange: 'Minggu 3 Juli – 2 September', dateRange: '24-07-2026 s.d. 11-09-2026', hoursAllocated: 18, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_seni_02', subjectId: 'sub_seni', semester: 1, tpId: 'tp_seni_02', tpSummary: 'TP.SR.5.2 — Teknik Ikatan & Simpul Dasar Makrame', weekRange: 'Minggu 1 Oktober – 3 November', dateRange: '09-10-2026 s.d. 20-11-2026', hoursAllocated: 18, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Bahasa Inggris
    { id: 'prom_12', subjectId: 'sub_bing', semester: 1, tpId: 'tp_bing_01', tpSummary: 'TP.BING.5.1 — Taste of Food/Drinks & Quantifiers', weekRange: 'Minggu 3 Juli – 2 Agustus', dateRange: '20-07-2026 s.d. 14-08-2026', hoursAllocated: 8, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_bing_02', subjectId: 'sub_bing', semester: 1, tpId: 'tp_bing_02', tpSummary: 'TP.BING.5.2 — Simple Prices & Canteen Shopping Dialogue', weekRange: 'Minggu 1 September – 2 Oktober', dateRange: '31-08-2026 s.d. 16-10-2026', hoursAllocated: 8, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_bing_03', subjectId: 'sub_bing', semester: 1, tpId: 'tp_bing_03', tpSummary: 'TP.BING.5.3 — Parts of Body & Health Complaints', weekRange: 'Minggu 3 Oktober – 3 November', dateRange: '19-10-2026 s.d. 20-11-2026', hoursAllocated: 8, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Muatan Lokal Bahasa Jawa
    { id: 'prom_14', subjectId: 'sub_mulok', semester: 1, tpId: 'tp_mulok_01', tpSummary: 'TP.ML.5.1 — Pacelathon Unggah-Ungguh Basa Ngoko–Krama', weekRange: 'Minggu 3 Juli – 2 September', dateRange: '22-07-2026 s.d. 09-09-2026', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_mulok_02', subjectId: 'sub_mulok', semester: 1, tpId: 'tp_mulok_02', tpSummary: 'TP.ML.5.2 — Cerita Rakyat Jawa Timur & Tembang Pangkur', weekRange: 'Minggu 1 Oktober – 3 November', dateRange: '07-10-2026 s.d. 18-11-2026', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Koding & KA
    { id: 'prom_15', subjectId: 'sub_kka', semester: 1, tpId: 'tp_kka_01', tpSummary: 'TP.KKA.5.1 — Dekomposisi & Algoritma Berurutan (Unplugged)', weekRange: 'Minggu 3 Juli – 2 September', dateRange: '21-07-2026 s.d. 09-09-2026', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_kka_02', subjectId: 'sub_kka', semester: 1, tpId: 'tp_kka_02', tpSummary: 'TP.KKA.5.2 — Pengulangan (Loop), IF-ELSE & Debugging', weekRange: 'Minggu 1 Oktober – 3 November', dateRange: '06-10-2026 s.d. 18-11-2026', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // --- SEMESTER 2 (Januari - Mei 2027) ---
    // Bahasa Indonesia
    { id: 'prom_19', subjectId: 'sub_bind', semester: 2, tpId: 'tp_bind_04', tpSummary: 'TP.BIN.5.4 — Membaca Memindai Infografis & Surat Undangan Resmi', weekRange: 'Minggu 2 Januari – 2 Februari', dateRange: '11-01-2027 s.d. 12-02-2027', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_20', subjectId: 'sub_bind', semester: 2, tpId: 'tp_bind_05', tpSummary: 'TP.BIN.5.5 — Teks Eksplanasi, Wawancara & Kalimat Ajakan Poster', weekRange: 'Minggu 3 Februari – 4 Maret', dateRange: '15-02-2027 s.d. 26-03-2027', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_bind_06', subjectId: 'sub_bind', semester: 2, tpId: 'tp_bind_06', tpSummary: 'TP.BIN.5.6 — Teks Eksposisi/Tanggapan & Pidato Sederhana', weekRange: 'Minggu 2 April – 3 Mei', dateRange: '12-04-2027 s.d. 21-05-2027', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Matematika
    { id: 'prom_16', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_05', tpSummary: 'TP.MAT.5.5 — Luas Bangun Datar & Bangun Gabungan', weekRange: 'Minggu 2 Januari – 1 Februari', dateRange: '11-01-2027 s.d. 05-02-2027', hoursAllocated: 16, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_mat_08', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_08', tpSummary: 'TP.MAT.5.6 — Pengukuran Sudut (Busur) & Ciri Bangun Ruang', weekRange: 'Minggu 2 Februari – 1 Maret', dateRange: '08-02-2027 s.d. 05-03-2027', hoursAllocated: 14, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_17', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_06', tpSummary: 'TP.MAT.5.7 — Jaring-Jaring & Volume Kubus/Balok', weekRange: 'Minggu 1–4 April', dateRange: '05-04-2027 s.d. 30-04-2027', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_18', subjectId: 'sub_mat', semester: 2, tpId: 'tp_mat_07', tpSummary: 'TP.MAT.5.8 — Tabel Frekuensi, Piktogram & Diagram Batang', weekRange: 'Minggu 1–4 Mei', dateRange: '03-05-2027 s.d. 28-05-2027', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // IPAS
    { id: 'prom_21', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_05', tpSummary: 'TP.IPAS.5.5 — Sistem Pernapasan, Pencernaan & Gizi Seimbang', weekRange: 'Minggu 2 Januari – 1 Februari', dateRange: '11-01-2027 s.d. 05-02-2027', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_22', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_06', tpSummary: 'TP.IPAS.5.6 — Peta Indonesia (Maritim-Agraris) & Hayati', weekRange: 'Minggu 2 Februari – 2 Maret', dateRange: '08-02-2027 s.d. 12-03-2027', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_ipas_07', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_07', tpSummary: 'TP.IPAS.5.7 — Warisan Budaya Daerah & Pahlawan Lokal', weekRange: 'Minggu 1–4 April', dateRange: '05-04-2027 s.d. 30-04-2027', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_ipas_08', subjectId: 'sub_ipas', semester: 2, tpId: 'tp_ipas_08', tpSummary: 'TP.IPAS.5.8 — Aktivitas Ekonomi Lokal & Pelestarian Alam', weekRange: 'Minggu 1–4 Mei', dateRange: '03-05-2027 s.d. 28-05-2027', hoursAllocated: 15, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Pendidikan Pancasila
    { id: 'prom_23', subjectId: 'sub_pkn', semester: 2, tpId: 'tp_pkn_03', tpSummary: 'TP.PP.5.3 — Keragaman Budaya Daerah & Bhinneka Tunggal Ika', weekRange: 'Minggu 2 Januari – 2 Maret', dateRange: '11-01-2027 s.d. 12-03-2027', hoursAllocated: 24, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_pkn_04', subjectId: 'sub_pkn', semester: 2, tpId: 'tp_pkn_04', tpSummary: 'TP.PP.5.4 — Wilayah Kabupaten/Provinsi NKRI & Gotong Royong', weekRange: 'Minggu 1 April – 3 Mei', dateRange: '05-04-2027 s.d. 21-05-2027', hoursAllocated: 24, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Seni Rupa
    { id: 'prom_24', subjectId: 'sub_seni', semester: 2, tpId: 'tp_seni_03', tpSummary: 'TP.SR.5.3 — Karya Anyaman Motif Tunggal & Ganda', weekRange: 'Minggu 2 Januari – 2 Maret', dateRange: '15-01-2027 s.d. 12-03-2027', hoursAllocated: 18, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_seni_04', subjectId: 'sub_seni', semester: 2, tpId: 'tp_seni_04', tpSummary: 'TP.SR.5.4 — Karya 3D Daur Ulang & Apresiasi Pameran', weekRange: 'Minggu 1 April – 3 Mei', dateRange: '09-04-2027 s.d. 21-05-2027', hoursAllocated: 18, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Bahasa Inggris
    { id: 'prom_25', subjectId: 'sub_bing', semester: 2, tpId: 'tp_bing_04', tpSummary: 'TP.BING.5.4 — Clothes & Healthy Daily Routines', weekRange: 'Minggu 2 Januari – 2 Februari', dateRange: '11-01-2027 s.d. 08-02-2027', hoursAllocated: 8, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_bing_05', subjectId: 'sub_bing', semester: 2, tpId: 'tp_bing_05', tpSummary: 'TP.BING.5.5 — Comparative & Superlative Adjectives (-er/-est)', weekRange: 'Minggu 3 Februari – 4 Maret', dateRange: '15-02-2027 s.d. 22-03-2027', hoursAllocated: 8, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_bing_06', subjectId: 'sub_bing', semester: 2, tpId: 'tp_bing_06', tpSummary: 'TP.BING.5.6 — Months, Ordinal Dates & Public Places', weekRange: 'Minggu 2 April – 3 Mei', dateRange: '12-04-2027 s.d. 24-05-2027', hoursAllocated: 8, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Muatan Lokal Bahasa Jawa
    { id: 'prom_27', subjectId: 'sub_mulok', semester: 2, tpId: 'tp_mulok_03', tpSummary: 'TP.ML.5.3 — Maca lan Nulis Aksara Jawa & Sandhangan', weekRange: 'Minggu 2 Januari – 2 Maret', dateRange: '13-01-2027 s.d. 10-03-2027', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_mulok_04', subjectId: 'sub_mulok', semester: 2, tpId: 'tp_mulok_04', tpSummary: 'TP.ML.5.4 — Pariwara, Paribasan & Sesorah Cekak Basa Jawa', weekRange: 'Minggu 1 April – 3 Mei', dateRange: '07-04-2027 s.d. 19-05-2027', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },

    // Koding & KA
    { id: 'prom_28', subjectId: 'sub_kka', semester: 2, tpId: 'tp_kka_03', tpSummary: 'TP.KKA.5.3 — Keamanan Privasi Data, Sandi Kuat & Jejak Digital', weekRange: 'Minggu 2 Januari – 2 Maret', dateRange: '12-01-2027 s.d. 10-03-2027', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
    { id: 'prom_kka_04', subjectId: 'sub_kka', semester: 2, tpId: 'tp_kka_04', tpSummary: 'TP.KKA.5.4 — Prinsip Kerja AI (Input-Pola-Prediksi) & Cek Fakta', weekRange: 'Minggu 1 April – 3 Mei', dateRange: '06-04-2027 s.d. 19-05-2027', hoursAllocated: 12, markerType: 'Pembelajaran', calendarImpactWarning: '', status: 'Siap digunakan' },
  ];

  const lessonPlans = [
    {
      id: 'mod_bind_01',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_bind',
      tpId: 'tp_bind_01',
      cpId: 'cp_bind_01',
      atpId: 'atp_03',
      title: 'Menemukan Ide Pokok dan Makna Kosakata pada Teks Informasional Lingkungan',
      meetingNumber: 'Pertemuan 1–2',
      semester: 1,
      durationMinutes: 70,
      topic: 'Ide Pokok, Kalimat Pendukung & Kosakata Baru',
      studentReadiness: 'Sebagian besar murid sudah mampu membaca lancar; 2 murid perlu pendampingan menemukan kalimat utama yang letaknya di akhir paragraf.',
      diagnosticLinkNote: 'Mengacu pengamatan literasi 15 menit awal tahun ajaran.',
      deepLearningPrinciples: {
        berkesadaran: 'Murid diajak menyadari bahwa memahami inti bacaan membantu mencegah salah paham saat menerima informasi atau berita.',
        bermakna: 'Menghubungkan teks tentang pengelolaan sampah sekolah dengan kondisi kebersihan halaman kelas V-A.',
        menggembirakan: 'Permainan detektif kata dan peta pikiran warna-warni secara berpasangan.',
      },
      learningExperience: {
        memahami: {
          goal: 'Murid membedakan kalimat utama dan kalimat penjelas dalam satu paragraf.',
          teacherActivity: 'Membacakan paragraf pendek tentang bank sampah sekolah dan memandu penandaan kalimat inti.',
          studentActivity: 'Menggarisbawahi kata kunci dan menebak gagasan utama tiap paragraf berpasangan.',
          starterQuestion: 'Jika seluruh kalimat lain ditutup kecuali satu kalimat, kalimat mana yang paling mewakili seluruh paragraf ini?',
          media: 'Teks cetak "Bank Sampah Mini Sekolah Kita" & spidol warna',
          minutes: 20,
          evidence: 'Garis bawah kalimat utama pada paragraf latihan.',
        },
        mengaplikasikan: {
          goal: 'Murid menyusun peta pikiran ide pokok dari teks 3 paragraf dan mengartikan kosakata baru.',
          teacherActivity: 'Membagikan LKPD Peta Pikiran Teks serta kamus cetak/daftar kosakata pendamping.',
          studentActivity: 'Mengisi peta pikiran ide pokok dan menulis kalimat baru memakai 3 kosakata denotatif/konotatif.',
          starterQuestion: 'Apa arti kata tersebut menurut konteks kalimatnya sebelum kalian cek di kamus?',
          media: 'LKPD Peta Pikiran Teks Informasional & KBBI kelas',
          minutes: 35,
          evidence: 'Peta pikiran terisi lengkap dan kalimat buatan sendiri yang padu.',
        },
        merefleksikan: {
          goal: 'Murid merefleksikan strategi tercepat menemukan ide pokok bacaan.',
          teacherActivity: 'Memandu berbagi silang antarpasangan dan merangkum cara membaca aktif.',
          studentActivity: 'Menuliskan satu tips membaca pemahaman yang paling membantunya hari ini.',
          starterQuestion: 'Langkah apa yang membuatmu lebih mudah menemukan inti bacaan tanpa membaca berulang terlalu lama?',
          media: 'Kartu refleksi literasi',
          minutes: 15,
          evidence: 'Catatan refleksi singkat murid di bagian bawah LKPD.',
        },
      },
      meetingGoal: 'Murid dapat mengidentifikasi ide pokok 3 paragraf teks informasional dan menggunakan 3 kosakata baru secara tepat.',
      successCriteria: 'Ketiga ide pokok sesuai isi paragraf dan kalimat baru menggunakan kosakata secara akurat.',
      evidenceOfLearning: 'LKPD Peta Pikiran Teks dan presentasi singkat 1 menit.',
      activities: {
        opening: 'Doa, salam, curah pendapat tentang kebersihan kelas, menyampaikan tujuan belajar (10 menit).',
        core: 'Detektif kalimat utama, eksplorasi teks berpasangan menyusun peta pikiran, saling koreksi kosakata (50 menit).',
        closing: 'Refleksi bersama, apresiasi karya pasangan, dan pesan membaca di rumah (10 menit).',
      },
      differentiation: {
        content: 'Teks dengan paragraf pendek berilustrasi untuk murid yang masih membangun kelancaran membaca.',
        process: 'Pendampingan tanya-jawab terpandu saat membedakan gagasan pokok dan penjelas.',
        product: 'Peta pikiran dapat disajikan dalam bentuk diagram cabang atau poin bernomor rapi.',
      },
      mediaAndSources: 'Teks bacaan cetak "Bank Sampah Mini Sekolah Kita", LKPD, Kamus Saku KBBI.',
      assessmentPlan: {
        type: 'Formatif',
        technique: 'Penilaian produk LKPD dan tanya jawab lisan',
        instrument: 'Rubrik ketepatan ide pokok & penggunaan kosakata',
        followUp: 'Latihan 1 paragraf pendek terbimbing bagi murid yang masih bingung kalimat pendukung.',
      },
      reflection: {
        studentReflection: 'Murid menyukai aktivitas menjadi detektif kalimat utama.',
        teacherReflection: 'Menyiapkan lebih banyak kata konteks kiasan sederhana pada pertemuan berikutnya.',
        improvementNote: 'Sediakan 2 salinan KBBI cetak per kelompok meja.',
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
    },
    {
      id: 'mod_ipas_01',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_ipas',
      tpId: 'tp_ipas_01',
      cpId: 'cp_ipas_01',
      atpId: 'atp_04',
      title: 'Penyelidikan Sifat Cahaya dan Cara Kerja Mata Melalui Percobaan Sederhana',
      meetingNumber: 'Pertemuan 1–2',
      semester: 1,
      durationMinutes: 70,
      topic: 'Sifat-sifat Cahaya & Kesehatan Mata',
      studentReadiness: 'Murid sudah mengenal sumber cahaya alami dan buatan; butuh arahan keamanan saat menggunakan cermin.',
      diagnosticLinkNote: 'Apersepsi lisan di awal unit IPAS.',
      deepLearningPrinciples: {
        berkesadaran: 'Murid menyadari pentingnya cahaya dalam aktivitas belajar dan pentingnya menjaga jarak membaca demi kesehatan mata.',
        bermakna: 'Menghubungkan sifat pembiasan dan pemantulan dengan fenomena pensil di gelas serta cermin di rumah.',
        menggembirakan: 'Stasiun percobaan ilmiah berkelompok dengan senter, kardus berlubang, dan gelas bening.',
      },
      learningExperience: {
        memahami: {
          goal: 'Murid memprediksi perilaku cahaya pada benda bening, cermin, dan air.',
          teacherActivity: 'Mendemonstrasikan senter melalui 3 celah karton sejajar lalu menggeser satu karton.',
          studentActivity: 'Mengamati dan merumuskan dugaan awal mengapa berkas cahaya terhenti.',
          starterQuestion: 'Mengapa bayanganmu muncul ketika cahaya matahari terhalang tubuhmu?',
          media: 'Senter baterai, 3 kartu karton berlubang, gelas air, cermin datar',
          minutes: 20,
          evidence: 'Prediksi lisan dan gambar arah berkas cahaya.',
        },
        mengaplikasikan: {
          goal: 'Murid melakukan uji 4 sifat cahaya di stasiun kelompok dan mencatat buktinya.',
          teacherActivity: 'Memastikan seluruh kelompok bergilir di stasiun percobaan dengan tertib.',
          studentActivity: 'Mengamati cahaya merambat lurus, menembus benda bening, memantul, dan membias lalu mengisi tabel LKPD.',
          starterQuestion: 'Perubahan apa yang terjadi pada gambar pensil di dalam gelas air jika dilihat dari samping?',
          media: 'Kit Percobaan Cahaya & LKPD Praktik IPAS',
          minutes: 35,
          evidence: 'Tabel pengamatan berisi bukti nyata tiap percobaan dan sketsa gambar.',
        },
        merefleksikan: {
          goal: 'Murid menarik kesimpulan ilmiah dan mengaitkannya dengan menjaga mata.',
          teacherActivity: 'Memimpin presentasi temuan tiap kelompok dan meluruskan miskonsepsi.',
          studentActivity: 'Menyimpulkan sifat cahaya dalam 2 kalimat serta komitmen menjaga kesehatan mata.',
          starterQuestion: 'Bagaimana sifat cahaya membantu mata kita melihat benda di dalam ruangan?',
          media: 'Kartu refleksi & bagan sederhana mata',
          minutes: 15,
          evidence: 'Simpulan tertulis sesuai bukti praktik.',
        },
      },
      meetingGoal: 'Murid dapat membuktikan minimal 3 sifat cahaya melalui percobaan dan menuliskan kesimpulan faktual.',
      successCriteria: 'Catatan pengamatan sesuai hasil praktik dan kesimpulan tidak menyalin definisi tanpa bukti.',
      evidenceOfLearning: 'Lembar hasil percobaan kelompok dan cek pemahaman mandiri.',
      activities: {
        opening: 'Salam, doa, apersepsi ruangan gelap vs terang, menyampaikan aturan keselamatan alat percobaan (10 menit).',
        core: 'Rotasi 4 pos eksperimen sifat cahaya, pengisian LKPD, dan diskusi temuan kelompok (50 menit).',
        closing: 'Kesimpulan kelas, kebiasaan menjaga kesehatan mata (jarak baca 30 cm), doa penutup (10 menit).',
      },
      differentiation: {
        content: 'Kartu panduan langkah bergambar bagi kelompok yang memerlukan petunjuk visual lebih rinci.',
        process: 'Pembagian peran jelas (pengamat, pencatat, pemegang senter) agar semua anggota aktif.',
        product: 'Hasil kesimpulan dapat berupa paragraf pendek atau bagan gambar berlabel.',
      },
      mediaAndSources: 'Senter, gelas bening, air, sendok/pensil, cermin datar, karton bekas, Buku Siswa IPAS Kelas V.',
      assessmentPlan: {
        type: 'Sumatif',
        technique: 'Unjuk kerja percobaan dan laporan sederhana',
        instrument: 'Rubrik Unjuk Kerja Percobaan Sifat Cahaya',
        followUp: 'Pendampingan praktik ulang berpasangan 15 menit bagi murid yang belum tepat menyimpulkan pembiasan.',
      },
      reflection: {
        studentReflection: 'Percobaan pensil tampak bengkok di gelas air paling berkesan bagi murid.',
        teacherReflection: 'Menutup tirai jendela sedikit membantu berkas cahaya senter lebih kontras terlihat.',
        improvementNote: 'Sediakan lap kain di tiap kelompok untuk mengantisipasi air tumpah.',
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
    },
    {
      id: 'mod_pkn_01',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_pkn',
      tpId: 'tp_pkn_02',
      cpId: 'cp_pkn_01',
      atpId: 'atp_pkn_02',
      title: 'Norma, Hak-Kewajiban, dan Simulasi Musyawarah Kesepakatan Kelas V-A',
      meetingNumber: 'Pertemuan 2',
      semester: 1,
      durationMinutes: 70,
      topic: 'Norma & Praktik Musyawarah Kelas',
      studentReadiness: 'Murid telah mengenal sila keempat Pancasila dan tata tertib sekolah.',
      diagnosticLinkNote: 'Tanya jawab tentang aturan rumah dan sekolah.',
      deepLearningPrinciples: {
        berkesadaran: 'Murid menyadari bahwa aturan kelas dibuat bersama untuk kenyamanan dan keselamatan semua warga kelas, bukan sekadar larangan.',
        bermakna: 'Menghubungkan kewajiban piket/antre dengan hak belajar di ruangan yang bersih dan tenang.',
        menggembirakan: 'Simulasi sidang mini musyawarah kelas dan penandatanganan poster kesepakatan.',
      },
      learningExperience: {
        memahami: {
          goal: 'Murid membedakan contoh hak, kewajiban, dan jenis norma dalam studi kasus sekolah.',
          teacherActivity: 'Menampilkan 4 kartu kasus situasi kelas (mis. meminjam barang tanpa izin, datang terlambat, menjaga kebersihan).',
          studentActivity: 'Mengklasifikasikan kartu kasus ke dalam norma dan menimbang hak serta kewajiban terkait.',
          starterQuestion: 'Apa yang terjadi pada hak teman kita jika kita mengabaikan kewajiban menjaga ketenangan saat belajar?',
          media: 'Kartu Studi Kasus Norma & Papan Klasifikasi',
          minutes: 20,
          evidence: 'Ketepatan penempatan kartu kasus beserta alasan lisannya.',
        },
        mengaplikasikan: {
          goal: 'Murid mempraktikkan musyawarah merumuskan 5 kesepakatan kelas V-A.',
          teacherActivity: 'Memfasilitasi jalannya musyawarah dengan menunjuk moderator murid dan pencatat.',
          studentActivity: 'Mengajukan usulan santun, mendengarkan pendapat berbeda, dan menyepakati 5 poin komitmen kelas.',
          starterQuestion: 'Bagaimana cara menyepakati aturan jika usulan kelompok A dan kelompok B berbeda?',
          media: 'Kertas plano / papan tulis & spidol kesepakatan',
          minutes: 35,
          evidence: 'Daftar 5 kesepakatan kelas hasil musyawarah tanpa paksaan.',
        },
        merefleksikan: {
          goal: 'Murid merefleksikan sikap mendengarkan pendapat orang lain saat bermusyawarah.',
          teacherActivity: 'Memberikan umpan balik positif atas cara murid menyampaikan pendapat.',
          studentActivity: 'Menuliskan satu sikap baik yang ditunjukkan dan satu hal yang perlu diperbaiki saat bermusyawarah.',
          starterQuestion: 'Apakah keputusan bersama terasa lebih adil daripada keputusan satu orang saja? Mengapa?',
          media: 'Kertas catatan komitmen murid',
          minutes: 15,
          evidence: 'Tanda tangan simbolis pada poster kesepakatan & refleksi pribadi.',
        },
      },
      meetingGoal: 'Murid membedakan hak/kewajiban dan menyusun kesepakatan kelas melalui musyawarah mufakat.',
      successCriteria: 'Aktif berpendapat secara santun dan mampu memberi contoh keterkaitan hak dan kewajiban.',
      evidenceOfLearning: 'Poster kesepakatan kelas dan lembar identifikasi kartu kasus norma.',
      activities: {
        opening: 'Doa, menyanyikan lagu wajib singkat, mengulas aturan yang sudah ada di kelas (10 menit).',
        core: 'Diskusi kartu kasus norma dan simulasi musyawarah menyusun 5 kesepakatan kelas (50 menit).',
        closing: 'Pembacaan ulang kesepakatan kelas dan penempelan di dinding kelas (10 menit).',
      },
      differentiation: {
        content: 'Menyediakan kalimat pemula ("Menurut saya...", "Saya setuju jika...") bagi murid yang masih pemalu berbicara.',
        process: 'Pendampingan diskusi kelompok kecil sebelum dibawa ke forum kelas penuh.',
        product: 'Pendapat boleh disampaikan langsung secara lisan atau ditulis di kartu usulan.',
      },
      mediaAndSources: 'Kartu kasus norma kelas, kertas karton kesepakatan, spidol.',
      assessmentPlan: {
        type: 'Formatif',
        technique: 'Observasi sikap bermusyawarah & isian lembar kasus',
        instrument: 'Daftar cek partisipasi musyawarah & lembar jawaban norma',
        followUp: 'Mengapresiasi dan mengevaluasi kepatuhan kesepakatan setiap hari Jumat.',
      },
      reflection: {
        studentReflection: 'Murid bangga karena usulannya masuk dalam kesepakatan resmi kelas V-A.',
        teacherReflection: 'Perlu mengingatkan untuk bergantian bicara agar semua murid mendapat kesempatan.',
        improvementNote: 'Siapkan "tongkat bicara" sederhana saat musyawarah pleno.',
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
    },
    {
      id: 'mod_mat_02',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_mat',
      tpId: 'tp_mat_05',
      cpId: 'cp_mat_02',
      atpId: 'atp_mat_04',
      title: 'Menemukan Keliling dan Luas Bangun Datar Gabungan pada Denah Taman Sekolah',
      meetingNumber: 'Pertemuan 1–2',
      semester: 2,
      durationMinutes: 70,
      topic: 'Keliling & Luas Bangun Datar Gabungan',
      studentReadiness: 'Murid memahami perkalian dasar dan pengukuran panjang dengan penggaris.',
      diagnosticLinkNote: 'Cek cepat luas persegi dan persegi panjang di awal Semester 2.',
      deepLearningPrinciples: {
        berkesadaran: 'Murid menyadari kegunaan menghitung luas dan keliling saat memasang ubin, pagar tanaman, atau menghias papan majalah dinding.',
        bermakna: 'Menghitung langsung ukuran petak taman sekolah/halaman bukan sekadar gambar abstrak di buku.',
        menggembirakan: 'Aktivitas memotong-menyusun pola kertas berpetak (tangram bangun gabungan) bersama teman.',
      },
      learningExperience: {
        memahami: {
          goal: 'Murid memecah bentuk L atau T menjadi dua bangun segiempat/segitiga sederhana.',
          teacherActivity: 'Menunjukkan pola denah berbentuk L pada kertas berpetak dan menanyakan cara mengirisnya.',
          studentActivity: 'Menggunting kertas berpetak menjadi dua persegi panjang untuk menghitung total petak satuan.',
          starterQuestion: 'Berapa cara berbeda untuk membagi denah berbentuk huruf L ini menjadi dua persegi panjang?',
          media: 'Kertas berpetak cm², gunting kertas, penggaris',
          minutes: 20,
          evidence: 'Potongan bangun gabungan yang terbagi rapi tanpa tumpang tindih.',
        },
        mengaplikasikan: {
          goal: 'Murid menghitung keliling dan luas denah gabungan secara tepat.',
          teacherActivity: 'Membimbing murid membedakan keliling (pinggiran luar) dan luas (daerah dalam) saat bangun digabungkan.',
          studentActivity: 'Menyelesaikan 3 soal denah taman dan ruang kelas gabungan pada buku/LKPD.',
          starterQuestion: 'Mengapa sisi tempat dua bangun menempel tidak ikut dihitung sebagai keliling luar?',
          media: 'Denah taman sekolah bersekala sederhana & penggaris',
          minutes: 35,
          evidence: 'Langkah hitung keliling dan luas bangun gabungan lengkap satuannya.',
        },
        merefleksikan: {
          goal: 'Murid membandingkan cara pembagian paling efisien.',
          teacherActivity: 'Menampilkan 2 cara berbeda dari pekerjaan murid di papan tulis.',
          studentActivity: 'Menuliskan perbedaan fungsi keliling dan luas dalam proyek kelas.',
          starterQuestion: 'Jika ingin membeli pita pembatas papan pajangan, kita menghitung keliling atau luasnya?',
          media: 'Papan tulis dan contoh pita bingkai',
          minutes: 15,
          evidence: 'Jawaban lisan dan catatan singkat di buku catatan.',
        },
      },
      meetingGoal: 'Murid dapat menentukan keliling dan luas bangun datar gabungan (persegi panjang + segitiga/persegi) dengan benar.',
      successCriteria: 'Mampu memisahkan bangun gabungan, menulis satuan panjang/luas dengan tepat (cm dan cm²).',
      evidenceOfLearning: 'Lembar hasil hitungan denah kertas berpetak.',
      activities: {
        opening: 'Apersepsi mengukur panjang bingkai papan tulis dengan meteran/penggaris (10 menit).',
        core: 'Eksplorasi kertas berpetak, pemecahan masalah denah taman berbentuk huruf L, dan presentasi variasi cara (50 menit).',
        closing: 'Kuis singkat 2 nomor membedakan keliling vs luas dan doa penutup (10 menit).',
      },
      differentiation: {
        content: 'Kertas berpetak bantu bagi murid yang masih perlu menghitung satuan kotak sebelum memakai rumus perkalian.',
        process: 'Pilihan bekerja berpasangan dalam menandai panjang sisi yang belum tertulis.',
        product: 'Menuliskan langkah potong vertikal atau horizontal sesuai preferensi logika murid.',
      },
      mediaAndSources: 'Kertas berpetak, penggaris, meteran gulung sekolah, Buku Matematika Kelas V.',
      assessmentPlan: {
        type: 'Formatif',
        technique: 'Pemeriksaan lembar kerja kertas berpetak',
        instrument: 'Daftar periksa ketepatan pemecahan bangun & satuan',
        followUp: 'Latihan tambahan menemukan panjang sisi tersembunyi pada bangun huruf L.',
      },
      reflection: {
        studentReflection: 'Menggunting kertas berpetak membantu melihat langsung mengapa sisi dalam tidak dihitung keliling.',
        teacherReflection: 'Tekankan kembali penulisan satuan persegi (cm²) untuk luas.',
        improvementNote: 'Siapkan warna spidol berbeda untuk menandai keliling luar.',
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
    },
    {
      id: 'mod_kka_01',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_kka',
      tpId: 'tp_kka_01',
      cpId: 'cp_kka_01',
      atpId: 'atp_kka_01',
      title: 'Berpikir Komputasional Tanpa Komputer: Dekomposisi & Algoritma Rute Aman',
      meetingNumber: 'Pertemuan 1–2',
      semester: 1,
      durationMinutes: 70,
      topic: 'Dekomposisi Masalah & Algoritma Langkah Berurutan (Unplugged)',
      studentReadiness: 'Murid dapat membaca denah petak sederhana (maju, belok kanan, belok kiri).',
      diagnosticLinkNote: 'Tanya jawab langkah persiapan berangkat ke sekolah.',
      deepLearningPrinciples: {
        berkesadaran: 'Murid menyadari bahwa instruksi yang jelas, terstruktur, dan runtut membantu manusia maupun mesin menyelesaikan tugas tanpa kekeliruan.',
        bermakna: 'Menghubungkan dekomposisi dengan cara memecah tugas besar piket atau persiapan berkemah menjadi langkah kecil yang mudah dikelola.',
        menggembirakan: 'Permainan papan petak "Robot Pembersih Kelas" menggunakan kartu panah secara berkelompok.',
      },
      learningExperience: {
        memahami: {
          goal: 'Murid memecah satu kegiatan harian (mis. menyiapkan sarapan sehat / merapikan tas sekolah) menjadi langkah terurut.',
          teacherActivity: 'Mendemonstrasikan betapa lucunya jika instruksi "ikat tali sepatu" tidak ditulis urut dan jelas.',
          studentActivity: 'Menyusun 5–6 kartu langkah aktivitas pagi secara berurutan tanpa ada langkah terlewat.',
          starterQuestion: 'Apa akibatnya jika urutan langkah "memakai kaus kaki" tertukar setelah "memakai sepatu"?',
          media: 'Kartu langkah harian & papan tulis',
          minutes: 20,
          evidence: 'Urutan langkah aktivitas logis yang diuji bersama teman.',
        },
        mengaplikasikan: {
          goal: 'Murid merancang algoritma kartu perintah untuk menggerakkan bidak menghindari rintangan menuju tujuan.',
          teacherActivity: 'Membagikan papan grid 5x5 cetak dan kartu perintah (Maju 1 Petak, Putar Kanan, Putar Kiri, Ambil Sampah).',
          studentActivity: 'Satu murid berperan sebagai programmer penyusun kartu, satu murid sebagai robot yang hanya boleh bergerak persis sesuai kartu (debugging jika nabrak).',
          starterQuestion: 'Langkah mana dalam kartu perintah yang menyebabkan "robot" berbelok ke arah keliru?',
          media: 'LKPD Algoritma Unplugged & Papan Petak 5x5',
          minutes: 35,
          evidence: 'Susunan algoritma teruji yang sukses mengantarkan bidak sampai tujuan.',
        },
        merefleksikan: {
          goal: 'Murid merefleksikan makna memperbaiki kesalahan logika (debugging) tanpa takut salah.',
          teacherActivity: 'Menguatkan bahwa kesalahan urutan adalah bahan belajar utama dalam pemrograman.',
          studentActivity: 'Menulis satu contoh kesalahan urutan yang berhasil diperbaiki bersama pasangan.',
          starterQuestion: 'Bagaimana cara kalian memeriksa apakah instruksi yang dibuat cukup pendek tetapi tetap tepat?',
          media: 'Kartu refleksi',
          minutes: 15,
          evidence: 'Catatan perbaikan urutan langkah pada LKPD.',
        },
      },
      meetingGoal: 'Murid mampu menyusun dan menguji algoritma berurutan sederhana pada petak 5x5 secara luring (unplugged).',
      successCriteria: 'Algoritma mencapai tujuan tanpa menabrak rintangan dan kesalahan dapat diperbaiki sendiri.',
      evidenceOfLearning: 'Kartu algoritma pada LKPD Koding Tanpa Komputer.',
      activities: {
        opening: 'Permainan pemanasan "Ikuti Perintah Guru Secara Tepat" (10 menit).',
        core: 'Dekomposisi kegiatan pagi dan praktik permainan "Robot Pembersih Kelas" pada papan grid 5x5 (50 menit).',
        closing: 'Diskusi kesimpulan makna algoritma & debugging dalam kehidupan sehari-hari (10 menit).',
      },
      differentiation: {
        content: 'Papan grid berlevel: level dasar 1 rintangan, level tantangan 3 rintangan + syarat "jika ada sampah, ambil".',
        process: 'Murid boleh menggerakkan bidak fisik di atas kertas sembari mengecek tiap kartu.',
        product: 'Menuliskan urutan perintah memakai simbol panah atau kalimat pendek.',
      },
      mediaAndSources: 'Papan Grid 5x5 cetak hemat tinta, kartu panah guntingan kertas, kancing/penghapus sebagai bidak.',
      assessmentPlan: {
        type: 'Formatif',
        technique: 'Observasi pengujian algoritma berpasangan',
        instrument: 'Daftar periksa keberhasilan rute & debugging',
        followUp: 'Pertemuan berikutnya mengaitkan pola pengulangan agar kartu lebih hemat.',
      },
      reflection: {
        studentReflection: 'Seru menjadi "robot" yang hanya menurut persis kartu perintah teman.',
        teacherReflection: 'Kegiatan 100% tanpa komputer berjalan efektif dan melatih nalar logis.',
        improvementNote: 'Laminating/cetak tebal kartu panah agar awet dipakai ulang.',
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
    },
    {
      id: 'mod_seni_01',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_seni',
      tpId: 'tp_seni_01',
      cpId: 'cp_seni_01',
      atpId: 'atp_seni_01',
      title: 'Menggambar Ragam Hias Nusantara dengan Prinsip Ritme Warna dan Bentuk',
      meetingNumber: 'Pertemuan 1–2',
      semester: 1,
      durationMinutes: 70,
      topic: 'Prinsip Ritme dalam Karya Ragam Hias 2D',
      studentReadiness: 'Murid mengenal bentuk geometris, motif daun sederhana, dan pewarnaan pensil warna/krayon.',
      diagnosticLinkNote: 'Mengamati pola batik/ukiran pada seragam atau lingkungan sekolah.',
      deepLearningPrinciples: {
        berkesadaran: 'Murid diajak menghargai ketekunan pengrajin Nusantara dalam menciptakan pola ritme yang harmonis.',
        bermakna: 'Menemukan contoh pola berulang pada batik daerah, ubin sekolah, dan anyaman.',
        menggembirakan: 'Eksplorasi bebas membuat motif pembatas buku atau hiasan taplak kertas.',
      },
      learningExperience: {
        memahami: {
          goal: 'Murid mengenali pola pengulangan (repetisi) dan peralihan ukuran (ritme) pada gambar.',
          teacherActivity: 'Menunjukkan 2 contoh motif batik/kain daerah dan mengajak murid mencari pola yang berulang.',
          studentActivity: 'Mengidentifikasi bentuk dasar (daun/lingkaran/segitiga) dan urutan warnanya.',
          starterQuestion: 'Apa yang membuat pola batik ini terlihat teratur dan nyaman dipandang mata?',
          media: 'Contoh motif ragam hias Nusantara cetak',
          minutes: 15,
          evidence: 'Sketsa mini pola berulang 4 langkah.',
        },
        mengaplikasikan: {
          goal: 'Murid membuat karya ragam hias pembatas buku atau bingkai A4 berprinsip ritme.',
          teacherActivity: 'Membimbing pembuatan garis bantu tipis agar jarak pengulangan cukup seimbang.',
          studentActivity: 'Menggambar motif berirama secara berulang lalu mewarnai dengan 3 warna selaras.',
          starterQuestion: 'Bagaimana cara menyusun warna agar irama gambarmu terlihat hidup tetapi tetap rapi?',
          media: 'Kertas gambar A4, pensil, penggaris, pensil warna/krayon',
          minutes: 40,
          evidence: 'Karya ragam hias 2D berpola ritme teratur.',
        },
        merefleksikan: {
          goal: 'Murid melakukan galeri jalan (gallery walk) dan memberi apresiasi positif karya teman.',
          teacherActivity: 'Memandu aturan memberi pujian yang spesifik pada bagian warna atau kerapian.',
          studentActivity: 'Menulis satu kalimat apresiasi pada catatan kecil di samping karya 1 teman.',
          starterQuestion: 'Bagian ritme mana pada karya temanmu yang paling menarik perhatianmu?',
          media: 'Kertas memo apresiasi',
          minutes: 15,
          evidence: 'Karya dipajang sementara dan kartu apresiasi teman.',
        },
      },
      meetingGoal: 'Murid menghasilkan satu karya ragam hias 2D yang menerapkan prinsip ritme pengulangan bentuk dan warna.',
      successCriteria: 'Terlihat pengulangan teratur minimal 3 motif dan pewarnaan bersih.',
      evidenceOfLearning: 'Karya gambar ragam hias 2D Kelas V.',
      activities: {
        opening: 'Mengamati pola seragam batik sekolah dan berdiskusi tentang keteraturan gambar (10 menit).',
        core: 'Membuat garis bantu, menggambar ragam hias berpola ritme, dan mewarnai (45 menit).',
        closing: 'Gallery walk mini dan apresiasi karya teman (15 menit).',
      },
      differentiation: {
        content: 'Tersedia template titik bantu ringan bagi murid yang kesulitan menjaga jarak pola.',
        process: 'Bebas memilih motif flora sederhana atau motif geometris daerah.',
        product: 'Ukuran pembatas buku atau bingkai kartu ucapan sesuai kecepatan kerja murid.',
      },
      mediaAndSources: 'Contoh gambar ragam hias, kertas A4, pensil, penggaris, pensil warna.',
      assessmentPlan: {
        type: 'Formatif',
        technique: 'Penilaian produk karya seni rupa',
        instrument: 'Rubrik ritme pola, komposisi warna & kerapian',
        followUp: 'Karya terbaik dipilih untuk pameran papan pajangan kelas bulan ini.',
      },
      reflection: {
        studentReflection: 'Senang melihat motif sederhana berubah bagus ketika diulang rapi.',
        teacherReflection: 'Garis bantu tipis dengan penggaris sangat menolong kerapian hasil.',
        improvementNote: 'Sediakan tisu/kain kecil untuk membersihkan serutan pensil warna.',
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
    },
  ];

  const resources = [
    // Tambahan Bahan Ajar (existing: res_ba_01)
    {
      id: 'res_ba_02',
      resourceType: 'bahan_ajar',
      subjectId: 'sub_bind',
      tpId: 'tp_bind_01',
      lessonPlanId: 'mod_bind_01',
      title: 'Bahan Bacaan: Menemukan Ide Pokok & Kosakata (Teks Bank Sampah Sekolah)',
      topic: 'Ide Pokok dan Makna Kosakata',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A (Referensi Buku Bahasa Indonesia Kemendikdasmen)',
      licenseInfo: 'Internal Kelas — Bebas Cetak Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Dokumen Bacaan Cetak 1 Halaman',
      deviceRequirement: 'Tidak memerlukan perangkat digital',
      offlineFallbackNote: 'Dicetak hitam-putih hemat tinta untuk dibaca berpasangan.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary:
        'Memuat teks informasional 3 paragraf berjudul "Bank Sampah Mini Sekolah Kita" beserta panduan langkah menemukan kalimat utama (awal/akhir paragraf) dan daftar 6 kosakata denotatif-konotatif untuk latihan.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_ba_03',
      resourceType: 'bahan_ajar',
      subjectId: 'sub_mat',
      tpId: 'tp_mat_04',
      lessonPlanId: '',
      title: 'Ringkasan Visual: KPK, FPB & Mengubah Pecahan ke Desimal Sederhana',
      topic: 'KPK, FPB dan Desimal',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Internal Kelas',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Kartu Ringkasan Materi',
      deviceRequirement: 'Cetak / Papan Kelas',
      offlineFallbackNote: 'Ditempel di sudut belajar Matematika kelas V.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary:
        'Penjelasan ringkas perbedaan kapan menggunakan KPK (kejadian berulang bersamaan) vs FPB (membagi rata paket terbanyak), dilengkapi contoh pohon faktor dan tabel kesetaraan 1/2 = 0,5; 1/4 = 0,25; 3/4 = 0,75.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_ba_04',
      resourceType: 'bahan_ajar',
      subjectId: 'sub_pkn',
      tpId: 'tp_pkn_01',
      lessonPlanId: 'mod_pkn_01',
      title: 'Bahan Ajar: Pancasila sebagai Satu Kesatuan Nilai & Praktik Norma Kelas',
      topic: 'Kesatuan Sila Pancasila & Norma',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Adaptasi Bahan Ajar Pendidikan Pancasila Kelas V',
      licenseInfo: 'Internal Sekolah (Sesuaikan Contoh Lokal)',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Bacaan & Studi Kasus',
      deviceRequirement: 'Tanpa perangkat digital',
      offlineFallbackNote: 'Dibagikan 1 lembar per 2 murid saat diskusi kelompok.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary:
        'Menguraikan bagaimana menghargai pendapat teman saat musyawarah (Sila 4) saling terhubung dengan menjaga persatuan (Sila 3) dan keadilan pembagian piket (Sila 5), beserta 4 contoh norma di sekolah.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_ba_05',
      resourceType: 'bahan_ajar',
      subjectId: 'sub_bing',
      tpId: 'tp_bing_01',
      lessonPlanId: '',
      title: 'Mini Picture Glossary: Taste, Food, Drink & Polite Requests (Unit 1–3)',
      topic: 'Taste & Food Vocabulary',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Daftar Kosakata Dwibahasa',
      deviceRequirement: 'Tanpa internet',
      offlineFallbackNote: 'Versi cetak daftar kosakata disertai contoh kalimat tanya-jawab.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary:
        'Kosakata rasa (sweet, salty, sour, bitter, spicy), satuan makanan/minuman (a plate of rice, a glass of water, a bowl of soup), serta contoh dialog sopan saat membeli jajan sehat.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_ba_06',
      resourceType: 'bahan_ajar',
      subjectId: 'sub_kka',
      tpId: 'tp_kka_02',
      lessonPlanId: 'mod_kka_01',
      title: 'Panduan Ringkas Murid: Berpikir Komputasional, Keamanan Akun & Etika AI',
      topic: 'Berpikir Komputasional & Etika Kecerdasan Artifisial',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Rujukan Materi Koding & KA SD Fase C (Kepka BSKAP 046/H/KR/2025)',
      licenseInfo: 'Internal Kelas',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Komik/Selebaran Edukatif 1 Halaman',
      deviceRequirement: 'Sepenuhnya dapat dicetak luring',
      offlineFallbackNote: 'Cocok untuk sekolah tanpa lab komputer penuh.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary:
        'Menjelaskan 4 pilar berpikir komputasional dengan bahasa anak kelas V, cara menjaga kerahasiaan alamat/sandi, serta 3 aturan emas memakai AI (bukan untuk menyalin mentah jawaban, selalu cek kebenaran fakta).',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },

    // Tambahan LKPD Lengkap 9 Komponen (existing: res_lkpd_01)
    {
      id: 'res_lkpd_02',
      resourceType: 'lkpd',
      subjectId: 'sub_bind',
      tpId: 'tp_bind_01',
      lessonPlanId: 'mod_bind_01',
      title: 'LKPD Peta Pikiran Ide Pokok & Kosakata Baru Kelas V',
      topic: 'Ide Pokok dan Makna Kosakata',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Penggunaan Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Kerja Cetak (Hemat Tinta)',
      deviceRequirement: 'Tidak memerlukan perangkat digital',
      offlineFallbackNote: 'Format garis sederhana hitam-putih siap fotokopi.',
      lkpdTaskType: 'Analisis Teks & Literasi',
      lkpdComponents: {
        goal: 'Menemukan ide pokok dari setiap paragraf teks informasional dan menggunakan kosakata baru dalam kalimat.',
        instructions: '1. Bacalah teks "Bank Sampah Mini Sekolah Kita" dengan cermat.\n2. Diskusikan secara berpasangan.\n3. Isilah peta pikiran di bawah ini dengan tulisan rapi.',
        toolsMaterials: 'Teks bacaan, pensil/pulpen, penggaris',
        stimulus: 'Setiap minggu kelas V mengumpulkan kertas bekas bersih dan botol plastik. Kegiatan ini membantu mengurangi sampah halaman sekaligus melatih ketelitian mencatat.',
        steps: 'Langkah 1: Tandai kalimat utama di tiap paragraf.\nLangkah 2: Tuliskan inti paragraf 1–3 pada kotak peta pikiran.\nLangkah 3: Buat 2 kalimat baru memakai kata "memilah" dan "berkelanjutan".',
        questions: '1. Apa ide pokok Paragraf 1, Paragraf 2, dan Paragraf 3?\n2. Jelaskan makna kata "memilah" berdasarkan isi bacaan!\n3. Tuliskan 2 kalimatmu sendiri dengan kata tersebut!',
        answerSpaceNote: 'Sediakan 3 kotak peta pikiran besar dan 4 baris bergaris untuk membuat kalimat.',
        reflection: 'Paragraf mana yang paling mudah ditemukan ide pokonya dan mengapa?',
        rubricNote: 'Skor penuh bila ketiganya merangkum gagasan utama (bukan contoh rincian) dan kalimat baru berpola tepat.',
      },
      contentSummary: 'LKPD analisis teks informasional hemat tinta dengan kotak peta pikiran terstruktur untuk kelas V.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_lkpd_03',
      resourceType: 'lkpd',
      subjectId: 'sub_ipas',
      tpId: 'tp_ipas_01',
      lessonPlanId: 'mod_ipas_01',
      title: 'LKPD Penyelidikan 4 Sifat Cahaya di Kelas',
      topic: 'Sifat-sifat Cahaya',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Penggunaan Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Kerja Praktik Cetak',
      deviceRequirement: 'Tanpa internet (senter baterai / cahaya jendela)',
      offlineFallbackNote: 'Seluruh langkah dapat dilakukan dengan senter baterai atau cahaya matahari.',
      lkpdTaskType: 'Praktik Ilmiah & Pengamatan',
      lkpdComponents: {
        goal: 'Membuktikan bahwa cahaya merambat lurus, menembus benda bening, dapat dipantulkan, dan dapat dibiaskan.',
        instructions: '1. Lakukan percobaan secara bergantian per 4 murid.\n2. Catat hal yang benar-benar terlihat sebelum membaca kesimpulan di buku.',
        toolsMaterials: 'Senter, 3 kartu karton berlubang, gelas bening berisi air, pensil, cermin datar',
        stimulus: 'Mengapa pensil yang dimasukkan ke dalam gelas berisi air terlihat seolah-olah bengkok di batas permukaan air?',
        steps: 'Pos A: Sejajarkan 3 kartu berlubang lalu geser kartu tengah.\nPos B: Sorot gelas bening dan buku tebal.\nPos C: Arahkan senter ke cermin datar.\nPos D: Amati pensil di dalam gelas air dari sisi samping.',
        questions: '1. Apa yang terjadi saat lubang karton tengah digeser?\n2. Sebutkan benda di kelas yang tembus cahaya dan tidak tembus cahaya!\n3. Gambarlah arah sinar pantul pada cermin datar!\n4. Simpulkan 4 sifat cahaya berdasarkan hasil pengamatanmu!',
        answerSpaceNote: 'Sediakan kolom tabel Pos A–D serta kotak kosong ukuran 6x8 cm untuk menggambar arah sinar.',
        reflection: 'Percobaan mana yang paling mengejutkan hasil pengamatannya bagi kelompokmu?',
        rubricNote: 'Menggunakan Rubrik Unjuk Kerja Percobaan Sifat Cahaya (Langkah & Kesimpulan berbasis bukti).',
      },
      contentSummary: 'LKPD praktikum sains 4 pos eksperimen berbiaya rendah dengan kolom pengamatan dan gambar.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_lkpd_04',
      resourceType: 'lkpd',
      subjectId: 'sub_pkn',
      tpId: 'tp_pkn_02',
      lessonPlanId: 'mod_pkn_01',
      title: 'LKPD Studi Kasus Norma, Hak-Kewajiban & Musyawarah Kelas',
      topic: 'Norma, Hak, Kewajiban & Musyawarah',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Kerja Diskusi Cetak',
      deviceRequirement: 'Tanpa perangkat digital',
      offlineFallbackNote: 'Cetak 1 lembar per pasangan diskusi.',
      lkpdTaskType: 'Studi Kasus & Diskusi',
      lkpdComponents: {
        goal: 'Mengidentifikasi jenis norma, menyeimbangkan hak serta kewajiban, dan merumuskan solusi musyawarah.',
        instructions: '1. Baca 3 kasus singkat bersama kelompok.\n2. Diskusikan solusi adil tanpa menyalahkan teman.',
        toolsMaterials: 'Pulpen/pensil, buku catatan kelas',
        stimulus: 'Saat jam istirahat selesai, dua kelompok ingin memakai pojok baca pada waktu yang sama dan mulai berdebat keras.',
        steps: 'Langkah 1: Identifikasi hak dan kewajiban kedua kelompok.\nLangkah 2: Tentukan norma yang berlaku di kelas.\nLangkah 3: Susun kesepakatan jadwal bergilir melalui musyawarah.',
        questions: '1. Hak dan kewajiban apa yang seharusnya dijalankan kedua kelompok?\n2. Norma apa yang dilanggar jika mereka berteriak di ruang belajar?\n3. Tuliskan 2 poin usulan kesepakatan adil bagi seluruh kelas!',
        answerSpaceNote: 'Sediakan garis jawaban cukup untuk 3–4 kalimat tiap nomor.',
        reflection: 'Apa sikap yang paling membantu agar musyawarah berjalan damai?',
        rubricNote: 'Dinilai berdasarkan kejelasan identifikasi hak-kewajiban dan solusi musyawarah yang adil.',
      },
      contentSummary: 'LKPD studi kasus nyata kehidupan sekolah untuk melatih penerapan norma dan musyawarah.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_lkpd_05',
      resourceType: 'lkpd',
      subjectId: 'sub_seni',
      tpId: 'tp_seni_01',
      lessonPlanId: 'mod_seni_01',
      title: 'LKPD Eksplorasi Pola Ritme Ragam Hias Nusantara',
      topic: 'Prinsip Ritme Rupa 2D',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Kerja Sketsa A4',
      deviceRequirement: 'Tanpa perangkat digital',
      offlineFallbackNote: 'Dicetak di kertas HVS tebal/gambar tipis hemat tinta.',
      lkpdTaskType: 'Kreasi Artistik 2D',
      lkpdComponents: {
        goal: 'Membuat pola berirama menggunakan pengulangan motif flora atau geometris secara rapi.',
        instructions: '1. Amati contoh pola repetisi.\n2. Lanjutkan kotak latihan pola, lalu buat desain ragam hias milikmu pada bingkai utama.',
        toolsMaterials: 'Pensil 2B, penggaris, penghapus, pensil warna/krayon',
        stimulus: 'Motif batik parang dan sulur daun menggunakan pengulangan bentuk beraturan sehingga tampak mengalir indah.',
        steps: 'Langkah 1: Buat garis kisi bantu tipis.\nLangkah 2: Gambar 1 motif dasar di kotak pertama.\nLangkah 3: Ulangi dan variasikan arah/ukuran hingga penuh lalu warnai harmonis.',
        questions: '1. Motif apa yang kamu pilih untuk diulang?\n2. Warna apa saja yang kamu padukan agar ritmenya terlihat jelas?',
        answerSpaceNote: 'Sediakan bingkai gambar besar (14x20 cm) dan 2 baris keterangan karya di bawahnya.',
        reflection: 'Bagian mana dari karyamu yang paling kamu sukai dan ingin kamu tingkatkan?',
        rubricNote: 'Penilaian memperhatikan keteraturan pengulangan ritme, proporsi ruang, dan kebersihan karya.',
      },
      contentSummary: 'LKPD praktik menggambar ragam hias Nusantara berpola ritme langsung di atas lembar kerja.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_lkpd_06',
      resourceType: 'lkpd',
      subjectId: 'sub_kka',
      tpId: 'tp_kka_01',
      lessonPlanId: 'mod_kka_01',
      title: 'LKPD Algoritma Unplugged: Misi Robot Pembersih Kelas (Grid 5x5)',
      topic: 'Dekomposisi & Algoritma Langkah Berurutan',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A (Rujukan KKA Fase C)',
      licenseInfo: 'Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Lembar Kerja Papan Grid Cetak',
      deviceRequirement: '100% Luring tanpa komputer/listrik',
      offlineFallbackNote: 'Memakai gambar papan kotak 5x5 dan penghapus kecil sebagai bidak.',
      lkpdTaskType: 'Pemecahan Masalah Komputasional',
      lkpdComponents: {
        goal: 'Menyusun urutan instruksi algoritma bebas kesalahan untuk memandu robot mengambil sampah kertas menuju tempat sampah.',
        instructions: '1. Kerjakan berpasangan.\n2. Murid A menulis urutan kode panah.\n3. Murid B menggerakkan bidak persis mengikuti perintah Murid A.',
        toolsMaterials: 'Pensil, penghapus kecil sebagai bidak',
        stimulus: 'Robot hanya mengerti 4 perintah pasti: MAJU, PUTAR_KANAN, PUTAR_KIRI, AMBIL. Jika salah satu langkah, robot akan menabrak meja!',
        steps: 'Langkah 1: Pecah misi menjadi perjalanan ke kertas 1 lalu ke tempat sampah.\nLangkah 2: Tulis urutan perintah bernomor 1 s.d. selesai.\nLangkah 3: Uji bersama teman; tandai langkah yang salah (debug) lalu perbaiki.',
        questions: '1. Tuliskan urutan perintah lengkap untuk menyelesaikan Misi 1!\n2. Apakah ada langkah yang bisa disingkat tanpa mengubah tujuan akhir?\n3. Apa kesalahan yang ditemukan temanmu saat menguji perintahmu?',
        answerSpaceNote: 'Sediakan papan grid 5x5 bergambar meja/rintangan serta 12 kotak bernomor urutan perintah.',
        reflection: 'Mengapa komputer atau robot membutuhkan perintah yang sangat jelas tanpa menebak-nebak?',
        rubricNote: 'Keberhasilan misi mencapai tujuan tanpa menabrak dan adanya bukti perbaikan bila terjadi bug.',
      },
      contentSummary: 'LKPD Koding Unplugged siap cetak untuk melatih dekomposisi, algoritma, dan debugging tanpa perangkat.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },

    // Tambahan Media Belajar (existing: res_med_01)
    {
      id: 'res_med_02',
      resourceType: 'media',
      subjectId: 'sub_mat',
      tpId: 'tp_mat_06',
      lessonPlanId: '',
      title: 'Media Peraga: Pola Jaring-Jaring Kubus & Balok Lipat dari Kardus Bekas',
      topic: 'Jaring-Jaring dan Volume Bangun Ruang',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Buatan Guru & Murid Kelas V-A',
      licenseInfo: 'Alat Peraga Fisik Kelas',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Alat Peraga Lipat 3D',
      deviceRequirement: 'Tanpa listrik / internet',
      offlineFallbackNote: 'Menggunakan kemasan bekas kotak pasta gigi/kardus bersih yang direbahkan.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary: 'Membantu murid mengamati langsung bagaimana 6 sisi persegi/persegi panjang pada bidang datar dilipat membentuk bangun ruang kubus dan balok.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_med_03',
      resourceType: 'media',
      subjectId: 'sub_pkn',
      tpId: 'tp_pkn_02',
      lessonPlanId: 'mod_pkn_01',
      title: 'Kartu Studi Kasus Norma, Hak & Kewajiban Sekolah (12 Kartu)',
      topic: 'Norma dan Musyawarah Kelas',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Alat Bantu Diskusi Kelas',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Set Kartu Cetak',
      deviceRequirement: 'Tanpa perangkat digital',
      offlineFallbackNote: 'Dicetak pada kertas karton tipis untuk diskusi kelompok.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary: 'Berisi 12 skenario kehidupan nyata siswa kelas V untuk melatih identifikasi norma kesopanan, hukum, kewajiban piket, dan solusi musyawarah.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_med_04',
      resourceType: 'media',
      subjectId: 'sub_bing',
      tpId: 'tp_bing_01',
      lessonPlanId: '',
      title: 'Flashcard Bergambar Menu Makanan Sehat & Ungkapan Rasa (20 Kartu)',
      topic: 'Food, Drinks & Taste',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Kartu Gambar & Kata',
      deviceRequirement: 'Tanpa internet',
      offlineFallbackNote: 'Dapat digambar ulang sederhana oleh murid atau dicetak hitam-putih.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary: 'Kartu kosakata dwibahasa untuk permainan tebak rasa dan simulasi kantin sehat di kelas V.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_med_05',
      resourceType: 'media',
      subjectId: 'sub_ipas',
      tpId: 'tp_ipas_06',
      lessonPlanId: 'mod_ipas_02',
      title: 'Peta Dinding Indonesia & Kartu Potensi Wilayah Maritim-Agraris',
      topic: 'Letak Geografis & Potensi Daerah Indonesia',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Inventaris Sekolah & Kartu Guru',
      licenseInfo: 'Internal Sekolah',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Peta Fisik & Kartu Tempel',
      deviceRequirement: 'Sepenuhnya luring',
      offlineFallbackNote: 'Menggunakan peta dinding kelas dan stiker/kertas tempel.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary: 'Digunakan murid untuk menandai batas wilayah laut/darat Indonesia, letak pulau besar, serta ciri ekonomi pesisir dan dataran tinggi.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
    {
      id: 'res_med_06',
      resourceType: 'media',
      subjectId: 'sub_kka',
      tpId: 'tp_kka_01',
      lessonPlanId: 'mod_kka_01',
      title: 'Set Kartu Instruksi Panah & Papan Petak Unplugged Coding 5x5',
      topic: 'Algoritma Unplugged',
      author: DEFAULT_TEACHER_NAME,
      sourceOrigin: 'Disusun Guru Kelas V-A',
      licenseInfo: 'Internal Kelas',
      isSourceVerified: true,
      copyrightWarning: false,
      formatType: 'Kit Kartu Kertas',
      deviceRequirement: 'Tanpa komputer / tanpa internet',
      offlineFallbackNote: 'Dapat digunakan berkali-kali di meja belajar biasa.',
      lkpdTaskType: '',
      lkpdComponents: { goal: '', instructions: '', toolsMaterials: '', stimulus: '', steps: '', questions: '', answerSpaceNote: '', reflection: '', rubricNote: '' },
      contentSummary: 'Berisi kartu Maju, Putar Kanan, Putar Kiri, Ambil, dan Ulangi (Loop) ukuran 5x5 cm agar murid merakit algoritma secara taktil.',
      fileUrlOrRef: '',
      status: 'Siap digunakan',
      createdAt: now,
    },
  ];

  const teachingJournals = [
    {
      id: 'jrn_02',
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_bind',
      tpId: 'tp_bind_01',
      lessonPlanId: 'mod_bind_01',
      date: '2026-07-24',
      timeSlot: '09:30 - 11:15',
      material: 'Ide Pokok & Kosakata Baru (Teks Bank Sampah Mini Sekolah Kita)',
      activitiesRealized: 'Murid berpasangan menandai kalimat utama paragraf 1–3, menyusun peta pikiran pada LKPD, dan membuat 2 kalimat baru memakai kosakata denotatif.',
      attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
      obstacles: 'Satu kelompok sempat menganggap kalimat contoh di tengah paragraf sebagai ide pokok utama.',
      followUp: 'Diberi penegasan pertanyaan pemicu "kalimat mana yang dirangkum oleh contoh-contoh ini?" saat membahas hasil kelompok.',
      teacherConfirmedRealized: true,
      status: 'Siap digunakan',
    },
    {
      id: 'jrn_03',
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_ipas',
      tpId: 'tp_ipas_01',
      lessonPlanId: 'mod_ipas_01',
      date: '2026-08-04',
      timeSlot: '09:30 - 11:15',
      material: 'Pembuktian Sifat-Sifat Cahaya (Pos Percobaan 1–4)',
      activitiesRealized: 'Keempat kelompok bergilir menguji cahaya merambat lurus, menembus gelas bening, memantul pada cermin, dan pembiasan pensil di gelas air.',
      attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
      obstacles: 'Sinar senter di Pos C agak redup karena baterai mulai melemah.',
      followUp: 'Membuka separuh tirai jendela selatan sebagai cadangan berkas cahaya alami dan mengganti baterai senter.',
      teacherConfirmedRealized: true,
      status: 'Siap digunakan',
    },
    {
      id: 'jrn_04',
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_pkn',
      tpId: 'tp_pkn_02',
      lessonPlanId: 'mod_pkn_01',
      date: '2026-08-10',
      timeSlot: '07:30 - 09:15',
      material: 'Norma, Hak-Kewajiban & Musyawarah Kesepakatan Kelas V-A',
      activitiesRealized: 'Murid membahas kartu kasus norma kelas dan bermusyawarah memilih 5 kesepakatan kelas yang ditandatangani bersama di papan pajangan.',
      attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
      obstacles: 'Beberapa murid masih ragu mengemukakan usulan secara lisan di depan kelas penuh.',
      followUp: 'Diberikan kartu tulis usulan anonim terlebih dahulu sebelum musyawarah pleno berikutnya.',
      teacherConfirmedRealized: true,
      status: 'Siap digunakan',
    },
    {
      id: 'jrn_05',
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_seni',
      tpId: 'tp_seni_01',
      lessonPlanId: 'mod_seni_01',
      date: '2026-08-13',
      timeSlot: '09:30 - 11:15',
      material: 'Menggambar Ragam Hias 2D Berprinsip Ritme',
      activitiesRealized: 'Murid membuat garis bantu kisi tipis pada kertas A4, menggambar pengulangan motif daun/geometris, dan memulai pewarnaan tiga warna selaras.',
      attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
      obstacles: 'Dua murid belum menyelesaikan pewarnaan penuh karena detail motif cukup rapat.',
      followUp: 'Penyelesaian pewarnaan dan sesi gallery walk dilanjutkan 20 menit awal pertemuan Seni Rupa pekan depan.',
      teacherConfirmedRealized: true,
      status: 'Siap digunakan',
    },
    {
      id: 'jrn_06',
      academicYearId: DEFAULT_YEAR_ID,
      classroomId: DEFAULT_CLASS_ID,
      subjectId: 'sub_kka',
      tpId: 'tp_kka_01',
      lessonPlanId: 'mod_kka_01',
      date: '2026-10-09',
      timeSlot: '09:30 - 10:40',
      material: 'Algoritma Unplugged: Misi Robot Pembersih Kelas (Grid 5x5)',
      activitiesRealized: 'Pasangan murid menyusun kartu perintah panah dan melakukan uji coba peran programmer-robot tanpa perangkat digital.',
      attendanceSummary: '8 Hadir, 0 Sakit, 0 Izin, 0 Alpa',
      obstacles: 'Sering terjadi kekeliruan membedakan perintah "putar kanan" dari sudut pandang bidak robot vs pengamat.',
      followUp: 'Menambahkan tanda panah arah hadap di bagian depan bidak penghapus agar orientasi kiri-kanan jelas.',
      teacherConfirmedRealized: true,
      status: 'Siap digunakan',
    },
  ];

  const cocurricularPrograms = [
    {
      id: 'coc_01',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      name: 'Kokurikuler Lintas Mapel 1: Kebun Gizi Sekolah & Pengolahan Kompos Kelas V',
      schoolPolicyBasis: 'Permendikdasmen No. 10 & 13 Tahun 2025 (Kokurikuler Lintas Disiplin Ilmu & 8 Dimensi Profil Lulusan)',
      theme: 'Peduli Lingkungan, Ketahanan Pangan & Gaya Hidup Berkelanjutan',
      goal: 'Membiasakan murid bekerja sama merawat kebun sayur kelas, mengolah sisa organik menjadi kompos sederhana, dan mencatat data pertumbuhan tanaman secara ilmiah.',
      targetDimensions: 'Penalaran Kritis, Kolaborasi, Kemandirian, Kesehatan & Kewargaan (8 Dimensi Profil Lulusan)',
      scheduleText: 'Setiap Jumat minggu ke-2 dan ke-4 (2 JP)',
      picName: DEFAULT_TEACHER_NAME,
      crossSubjects: 'IPAS (ekosistem & pertumbuhan tumbuhan), Matematika (pengukuran tinggi & grafik batang), Bahasa Indonesia (laporan pengamatan)',
      activityPlan: 'Persiapan media tanam ramah lingkungan, penanaman bibit kangkung/bayam, piket penyiraman, pengukuran mingguan, panen bersama & presentasi data kelas.',
      studentInvolvement: 'Seluruh murid dibagi menjadi kelompok piket pengamatan dan pencatatan bergiliran dengan peran merata.',
      resourcesAndPartners: 'Polybag sekolah, bibit sayur lokal, komposter sederhana sekolah, dan dukungan komite orang tua.',
      successIndicators: 'Setiap kelompok menuntaskan grafik pertumbuhan 4 minggu, laporan ringkas, serta refleksi kerja sama.',
      status: 'Siap digunakan',
    },
    {
      id: 'coc_02',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      name: 'Kokurikuler Lintas Mapel 2: Gerakan 7 Kebiasaan Anak Indonesia Hebat & Bekal Sehat Kelas V',
      schoolPolicyBasis: 'Permendikdasmen No. 13 Tahun 2025 & Penguatan Karakter Gerakan 7 Kebiasaan Anak Indonesia Hebat',
      theme: 'Gerakan 7 Kebiasaan Anak Indonesia Hebat (Bangun Pagi, Beribadah, Berolahraga, Makan Sehat, Gemar Belajar, Bermasyarakat, Tidur Cepat)',
      goal: 'Menumbuhkan rutinitas harian sehat, disiplin diri, dan kepedulian sosial murid kelas V secara menyenangkan bersama keluarga di rumah dan di sekolah.',
      targetDimensions: 'Keimanan & Ketakwaan, Kesehatan, Kemandirian, Komunikasi (8 Dimensi Profil Lulusan)',
      scheduleText: 'Pembiasaan harian pagi 15 menit & evaluasi proyek tiap Jumat minggu ke-1 dan ke-3',
      picName: DEFAULT_TEACHER_NAME,
      crossSubjects: 'Pembiasaan Olahraga Pagi & Kesehatan, IPAS (sistem pencernaan & gizi seimbang), Pendidikan Pancasila (disiplin & bermasyarakat), Matematika (rekap data kebiasaan mingguan)',
      activityPlan: 'Pengisian kalender jejak 7 kebiasaan di rumah tanpa paksaan/penghakiman, senam pagi ceria bersama, hari bekal bergizi seimbang tanpa plastik sekali pakai, dan berbagi cerita buku bacaan.',
      studentInvolvement: 'Murid memantau perkembangan diri sendiri di buku saku kebiasaan dan bertukar inspirasi sehat bersama teman sebangku.',
      resourcesAndPartners: 'Kartu pemantau 7 kebiasaan hemat tinta, lapangan sekolah, koordinasi informasi positif dengan wali murid.',
      successIndicators: 'Terbentuknya rutinitas positif kelas (sarapan/bekal sehat, hadir tepat waktu, 15 menit gemar membaca) disertai refleksi murid.',
      status: 'Siap digunakan',
    },
    {
      id: 'coc_03',
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      name: 'Kokurikuler Lintas Mapel 3: Festival Kearifan Lokal, Wirausaha Mini & Literasi Digital Aman',
      schoolPolicyBasis: 'Permendikdasmen No. 10 & 13 Tahun 2025 — Proyek Kontekstual Kearifan Lokal Semester 2',
      theme: 'Kearifan Lokal Daerah, Ekonomi Kreatif & Etika Digital',
      goal: 'Mengenalkan potensi budaya serta produk olahan daerah sekitar melalui gelar karya mini kelas dan promosi poster/katalog yang jujur dan beretika.',
      targetDimensions: 'Kewargaan, Kreativitas, Kolaborasi, Komunikasi, Penalaran Kritis (8 Dimensi Profil Lulusan)',
      scheduleText: 'Semester 2 — Setiap Jumat minggu ke-2 dan ke-4 (persiapan 6 pekan menuju gelar karya akhir semester)',
      picName: DEFAULT_TEACHER_NAME,
      crossSubjects: 'IPAS (keragaman budaya & kegiatan ekonomi lokal), Seni Rupa (karya 3D & kemasan daur ulang), Bahasa Daerah (sapaan & promosi santun), Matematika (perhitungan modal-harga sederhana), Koding & KA (etika promosi & cek fakta informasi)',
      activityPlan: 'Eksplorasi makanan/kerajinan khas daerah, merancang kemasan kertas daur ulang, menghitung perkiraan biaya bahan sederhana, latihan menawarkan produk secara santun, dan pameran gelar karya mengundang kelas lain/orang tua.',
      studentInvolvement: 'Kelompok dibagi peran sebagai perancang kemasan, pencatat hitungan, pemandu tamu berbahasa daerah/Indonesia, dan penyusun poster etika informasi.',
      resourcesAndPartners: 'Bahan daur ulang bersih, ruang kelas V-A, narasumber usaha kecil sekitar sekolah / orang tua murid.',
      successIndicators: 'Setiap kelompok menampilkan 1 karya/produk kearifan lokal lengkap dengan daftar bahan, hitungan sederhana, dan cerita budayanya.',
      status: 'Siap digunakan',
    },
  ];

  const cocurricularExecutions = [
    {
      id: 'cocex_02',
      programId: 'coc_02',
      date: '2026-08-21',
      stage: 'Aksi Hari Bekal Sehat & Olahraga Pagi Bersama',
      activity: 'Senam ceria 15 menit di halaman dilanjutkan pengamatan isi bekal bergizi seimbang (karbohidrat, lauk, sayur/buah, air minum botol ulang) serta refleksi kebiasaan tidur cepat.',
      attendanceSummary: '8 murid hadir aktif',
      evidenceRef: 'Rekap Jurnal Pembiasaan Kelas V-A (Privat Sekolah)',
      mediaConsentVerified: true,
      isPrivateGallery: true,
      studentReflection: 'Bekal sayur dan buah dari rumah terasa lebih segar saat makan bersama di kelas.',
      teacherReflection: 'Menekankan penghargaan pada usaha membawa air minum botol sendiri tanpa membanding-bandingkan jenis bekal antarmurid.',
      followUp: 'Lanjutkan berbagi cerita 1 kebiasaan baik di rumah pada hari Senin pagi.',
    },
    {
      id: 'cocex_03',
      programId: 'coc_03',
      date: '2027-02-12',
      stage: 'Tahap Eksplorasi Ide Produk Kearifan Lokal',
      activity: 'Murid berdiskusi mengidentifikasi kue tradisional dan kerajinan anyaman dari wilayah kabupaten sekitar serta membuat sketsa kemasan ramah lingkungan.',
      attendanceSummary: '8 murid hadir aktif',
      evidenceRef: 'Portofolio Sketsa Awal Gelar Karya Kelas V-A',
      mediaConsentVerified: true,
      isPrivateGallery: true,
      studentReflection: 'Ternyata banyak jajanan dan motif anyaman khas daerah kita yang bisa dibuat kemasannya dari kertas koran/kardus bersih.',
      teacherReflection: 'Memastikan biaya bahan proyek tetap nol/sangat minimal menggunakan bahan rumah tangga yang sudah tersedia.',
      followUp: 'Pekan depan menghitung kebutuhan bahan dan pembagian peran kelompok.',
    },
  ];

  const extraPack = buildExtraLessonPlansAndResources({
    schoolId: DEFAULT_SCHOOL_ID,
    academicYearId: DEFAULT_YEAR_ID,
    classroomId: DEFAULT_CLASS_ID,
    teacherName: DEFAULT_TEACHER_NAME,
    now,
  });

  return {
    kspRef2025,
    cpList,
    analyses,
    tps,
    atps,
    protas,
    promes,
    lessonPlans: [...lessonPlans, ...extraPack.extraLessonPlans],
    resources: [...resources, ...extraPack.extraResources],
    teachingJournals: [...teachingJournals, ...extraPack.extraJournals],
    cocurricularPrograms,
    cocurricularExecutions,
  };
}

export function ensureEnrichedSeedRecords(): ReferencePackSummary {
  const now = new Date().toISOString();
  const pack = buildReferenceData(now);
  const summary: ReferencePackSummary = {
    curriculumRefsAdded: 0,
    analysesAdded: 0,
    tpsAdded: 0,
    atpsAdded: 0,
    protasAdded: 0,
    promesAdded: 0,
    lessonPlansAdded: 0,
    resourcesAdded: 0,
    journalsAdded: 0,
    cocurricularProgramsAdded: 0,
    cocurricularExecutionsAdded: 0,
    questionsAdded: 0,
    rubricsAdded: 0,
    totalAdded: 0,
  };

  // Idempotent migration: upgrade default demo school placeholder to SD Negeri Poncol 3
  const existingSchoolRow = db.prepare(`SELECT data_json FROM schools WHERE id = 'sch_contoh_01'`).get() as
    | { data_json: string }
    | undefined;
  if (existingSchoolRow) {
    const parsedSchool = JSON.parse(existingSchoolRow.data_json) as Record<string, unknown>;
    const needsNameUpgrade = parsedSchool.name === 'SD Contoh Nusantara';
    const needsRegionUpgrade =
      String(parsedSchool.regency || '').includes('Sesuaikan') ||
      String(parsedSchool.province || '').includes('Sesuaikan') ||
      parsedSchool.letterheadTitle === 'PEMERINTAH DAERAH · DINAS PENDIDIKAN';
    const currentPrincipalName = String(parsedSchool.principalName || '').trim();
    const currentPrincipalNip = String(parsedSchool.principalNip || '').trim();
    const needsPrincipalUpgrade =
      !currentPrincipalName ||
      currentPrincipalName.includes('Kepala Sekolah SD Negeri Poncol 3') ||
      currentPrincipalName.includes('Contoh') ||
      currentPrincipalNip === '-' ||
      !currentPrincipalNip;

    if (needsNameUpgrade || needsRegionUpgrade || needsPrincipalUpgrade) {
      const upgradedSchool = {
        ...parsedSchool,
        name: needsNameUpgrade ? 'SD Negeri Poncol 3' : parsedSchool.name,
        npsn: String(parsedSchool.npsn || '').includes('Demo') ? '' : parsedSchool.npsn,
        address: String(parsedSchool.address || '').includes('Jl. Poncol Raya No. 3')
          ? 'Kecamatan Poncol (Sesuaikan alamat jalan sekolah)'
          : parsedSchool.address,
        village: String(parsedSchool.village || '').includes('Kelurahan Poncol') ? 'Poncol' : parsedSchool.village,
        district: parsedSchool.district || 'Kecamatan Poncol',
        regency: String(parsedSchool.regency || '').includes('Sesuaikan')
          ? 'Kabupaten Magetan'
          : parsedSchool.regency,
        province: String(parsedSchool.province || '').includes('Sesuaikan')
          ? 'Jawa Timur'
          : parsedSchool.province,
        phone: parsedSchool.phone || '-',
        email: parsedSchool.email || 'admin@sdnponcol3.sch.id',
        principalName:
          !currentPrincipalName || currentPrincipalName.includes('Kepala Sekolah SD Negeri Poncol 3') || currentPrincipalName.includes('Contoh')
            ? OFFICIAL_PRINCIPAL_NAME
            : currentPrincipalName,
        principalNip:
          !currentPrincipalNip || currentPrincipalNip === '-'
            ? OFFICIAL_PRINCIPAL_NIP
            : currentPrincipalNip,
        letterheadTitle:
          parsedSchool.letterheadTitle === 'PEMERINTAH DAERAH · DINAS PENDIDIKAN' || !parsedSchool.letterheadTitle
            ? 'PEMERINTAH KABUPATEN MAGETAN · DINAS PENDIDIKAN, KEPEMUDAAN DAN OLAHRAGA'
            : parsedSchool.letterheadTitle,
        letterheadSubtitle: parsedSchool.letterheadSubtitle || 'SD NEGERI PONCOL 3 — Kelas V (Fase C)',
        isDemoData: false,
      };
      db.prepare(`UPDATE schools SET data_json = ?, updated_at = ? WHERE id = 'sch_contoh_01'`).run(
        JSON.stringify(upgradedSchool),
        now
      );
    }
  }

  const existingTeacherRow = db.prepare(`SELECT data_json FROM teachers WHERE id = 'tch_wali_5a'`).get() as
    | { data_json: string }
    | undefined;
  let activeTeacherFullName = 'Nurwanto, S.Pd.';
  if (existingTeacherRow) {
    const parsedTeacher = JSON.parse(existingTeacherRow.data_json) as Record<string, unknown>;
    if (String(parsedTeacher.fullName || '').trim()) {
      activeTeacherFullName = String(parsedTeacher.fullName);
    }
    if (String(parsedTeacher.workEmail || '').includes('sdcontohnusantara') || String(parsedTeacher.fullName || '').includes('Contoh')) {
      const upgradedTeacher = {
        ...parsedTeacher,
        fullName: 'Guru / Wali Kelas V-A, S.Pd.',
        nipNuptk: '-',
        position: 'Guru / Wali Kelas V-A SD Negeri Poncol 3',
        workEmail: 'guru.kelas5@sdnponcol3.sch.id',
        workPhone: '-',
      };
      db.prepare(`UPDATE teachers SET data_json = ?, updated_at = ? WHERE id = 'tch_wali_5a'`).run(
        JSON.stringify(upgradedTeacher),
        now
      );
      activeTeacherFullName = upgradedTeacher.fullName;
    }
  }

  const isLegacyTeacherPlaceholder = (val: unknown): boolean => {
    const s = String(val || '').trim();
    return (
      !s ||
      s.includes('Contoh') ||
      s === 'Guru / Wali Kelas V-A, S.Pd.' ||
      s === 'Guru / Wali Kelas V-A SD Negeri Poncol 3' ||
      s === 'Wali Kelas V SD Negeri Poncol 3, S.Pd.'
    );
  };

  // Sinkronkan identitas guru aktif ke rombel, mapel, jadwal, SK tugas, dan perangkat belajar yang masih memakai placeholder
  const classroomRows = db.prepare(`SELECT id, rombel_name, data_json FROM classrooms`).all() as Array<{
    id: string;
    rombel_name: string;
    data_json: string;
  }>;
  for (const row of classroomRows) {
    const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
    const needsTeacherSync = isLegacyTeacherPlaceholder(parsed.homeroomTeacherName);
    const needsRombelUpgrade = parsed.rombelName === 'V' && parsed.roomName === 'Ruang 5';
    if (needsTeacherSync || needsRombelUpgrade) {
      const nextRombel = needsRombelUpgrade ? 'V-A' : String(parsed.rombelName || row.rombel_name || 'V-A');
      const nextRoom = needsRombelUpgrade ? 'Ruang 5A' : String(parsed.roomName || 'Ruang 5A');
      const nextObj = {
        ...parsed,
        rombelName: nextRombel,
        roomName: nextRoom,
        homeroomTeacherName: needsTeacherSync ? activeTeacherFullName : parsed.homeroomTeacherName,
      };
      db.prepare(`UPDATE classrooms SET rombel_name = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
        nextRombel,
        JSON.stringify(nextObj),
        now,
        row.id
      );
    }
  }

  const subjectRowsForTeacher = db.prepare(`SELECT id, data_json FROM subjects`).all() as Array<{
    id: string;
    data_json: string;
  }>;
  for (const row of subjectRowsForTeacher) {
    const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
    if (isLegacyTeacherPlaceholder(parsed.teacherName)) {
      db.prepare(`UPDATE subjects SET data_json = ?, updated_at = ? WHERE id = ?`).run(
        JSON.stringify({ ...parsed, teacherName: activeTeacherFullName }),
        now,
        row.id
      );
    }
  }

  const schedRowsForTeacher = db.prepare(`SELECT id, data_json FROM schedules`).all() as Array<{
    id: string;
    data_json: string;
  }>;
  for (const row of schedRowsForTeacher) {
    const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
    if (isLegacyTeacherPlaceholder(parsed.teacherName)) {
      db.prepare(`UPDATE schedules SET data_json = ?, updated_at = ? WHERE id = ?`).run(
        JSON.stringify({ ...parsed, teacherName: activeTeacherFullName }),
        now,
        row.id
      );
    }
  }

  const syncJsonField = (table: string, field: string) => {
    const rows = db.prepare(`SELECT id, data_json FROM ${table}`).all() as Array<{ id: string; data_json: string }>;
    for (const row of rows) {
      const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
      if (isLegacyTeacherPlaceholder(parsed[field])) {
        db.prepare(`UPDATE ${table} SET data_json = ?, updated_at = ? WHERE id = ?`).run(
          JSON.stringify({ ...parsed, [field]: activeTeacherFullName }),
          now,
          row.id
        );
      }
    }
  };
  syncJsonField('learning_resources', 'author');
  syncJsonField('remedial_plans', 'mentor');
  syncJsonField('question_items', 'author');
  syncJsonField('cocurricular_programs', 'picName');

  const dutyRow01 = db.prepare(`SELECT data_json FROM class_duties WHERE id = 'dut_01'`).get() as
    | { data_json: string }
    | undefined;
  if (dutyRow01) {
    const parsedDuty = JSON.parse(dutyRow01.data_json) as Record<string, unknown>;
    if (parsedDuty.documentRef === 'SK Pembagian Tugas Contoh 2026') {
      db.prepare(`UPDATE class_duties SET data_json = ?, updated_at = ? WHERE id = 'dut_01'`).run(
        JSON.stringify({ ...parsedDuty, documentRef: 'SK Pembagian Tugas Guru SD Negeri Poncol 3' }),
        now
      );
    }
  }

  const ayRow2026 = db.prepare(`SELECT data_json FROM academic_years WHERE id = ?`).get(DEFAULT_YEAR_ID) as
    | { data_json: string }
    | undefined;
  let activeYearForCalendar: Record<string, unknown> | undefined;
  if (ayRow2026) {
    const parsedAy = JSON.parse(ayRow2026.data_json) as Record<string, unknown>;
    if (parsedAy.semester1End === '2026-12-18') {
      const upgradedAy = { ...parsedAy, semester1End: '2026-12-23' };
      db.prepare(`UPDATE academic_years SET data_json = ?, updated_at = ? WHERE id = ?`).run(
        JSON.stringify(upgradedAy),
        now,
        DEFAULT_YEAR_ID
      );
      activeYearForCalendar = upgradedAy;
    } else {
      activeYearForCalendar = parsedAy;
    }
  }

  const existingCalRows = db
    .prepare(`SELECT id, data_json FROM calendar_events WHERE academic_year_id = ?`)
    .all(DEFAULT_YEAR_ID) as Array<{ id: string; data_json: string }>;
  const isUntouchedDemoCalendar =
    existingCalRows.length > 0 &&
    existingCalRows.length <= 6 &&
    existingCalRows.every((r) => {
      const p = JSON.parse(r.data_json) as { sourceOrigin?: string };
      return (
        /^cal_0[1-6]$/.test(r.id) &&
        (String(p.sourceOrigin || '').includes('Contoh') || String(p.sourceOrigin || '').includes('Perlu Verifikasi SKB Resmi'))
      );
    });
  if (isUntouchedDemoCalendar) {
    db.prepare(`DELETE FROM calendar_events WHERE academic_year_id = ?`).run(DEFAULT_YEAR_ID);
    const ayParam = activeYearForCalendar as Parameters<typeof buildMagetanJatimCalendarTemplates>[0];
    const s1 = buildMagetanJatimCalendarTemplates(ayParam, 1).map((ev, idx) => ({
      id: `cal_jatim_s1_${String(idx + 1).padStart(2, '0')}`,
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      ...ev,
    }));
    const s2 = buildMagetanJatimCalendarTemplates(ayParam, 2).map((ev, idx) => ({
      id: `cal_jatim_s2_${String(idx + 1).padStart(2, '0')}`,
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      ...ev,
    }));
    for (const ev of [...s1, ...s2]) {
      db.prepare(
        `INSERT INTO calendar_events (id, school_id, academic_year_id, semester, date, day_type, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(ev.id, DEFAULT_SCHOOL_ID, DEFAULT_YEAR_ID, ev.semester, ev.date, ev.dayType, JSON.stringify(ev), now);
    }
  }

  // Idempotent cleanup: hapus mapel PAI & PJOK (diampu guru mapel, bukan guru kelas SD) di seluruh tabel
  const removedSubjects = db
    .prepare(
      `SELECT id FROM subjects WHERE id IN ('sub_pai', 'sub_pjok') OR id LIKE 'sub_pai_%' OR id LIKE 'sub_pjok_%' OR code IN ('PAI-V', 'PJOK-V')`
    )
    .all() as Array<{ id: string }>;
  const removedSubjectIds = Array.from(new Set(['sub_pai', 'sub_pjok', ...removedSubjects.map((r) => r.id)]));

  for (const remId of removedSubjectIds) {
    db.prepare(`DELETE FROM subjects WHERE id = ?`).run(remId);
    db.prepare(`DELETE FROM schedules WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM curriculum_refs WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM cp_analyses WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM learning_objectives WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM learning_sequences WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM annual_plans WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM semester_plans WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM lesson_plans WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM learning_resources WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM teaching_journals WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM assessments WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM question_items WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM rubrics WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM portfolios WHERE subject_id = ?`).run(remId);
    db.prepare(`DELETE FROM report_descriptions WHERE subject_id = ?`).run(remId);
  }
  db.prepare(`DELETE FROM schedules WHERE id LIKE 'p3_rab_01%' OR id LIKE 'p3_kam_01%'`).run();

  // Sinkronisasi penamaan mapel guru kelas SD (Seni Rupa, Muatan Lokal Bahasa Jawa, Koding & KA)
  const subjectNameUpgrades: Array<{ idOrCode: string[]; newName: string; newNote: string }> = [
    {
      idOrCode: ['sub_seni', 'SR-V'],
      newName: 'Seni Rupa',
      newNote: 'Cabang Seni Budaya pilihan SDN Poncol 3',
    },
    {
      idOrCode: ['sub_mulok', 'ML-V'],
      newName: 'Muatan Lokal Bahasa Jawa',
      newNote: 'Bahasa Jawa (Pergub Jawa Timur / Kab. Magetan)',
    },
    {
      idOrCode: ['sub_kka', 'KKA-V'],
      newName: 'Koding dan Kecerdasan Artifisial',
      newNote: 'Mapel resmi jadwal Kelas V SDN Poncol 3',
    },
  ];
  for (const upg of subjectNameUpgrades) {
    const rows = db
      .prepare(`SELECT id, name, data_json FROM subjects WHERE id = ? OR code = ?`)
      .all(upg.idOrCode[0], upg.idOrCode[1]) as Array<{ id: string; name: string; data_json: string }>;
    for (const row of rows) {
      if (
        row.name.includes('(Variasi') ||
        row.name === 'Muatan Lokal Bahasa Daerah' ||
        row.name.includes('(Opsional)')
      ) {
        const parsed = JSON.parse(row.data_json) as Record<string, unknown>;
        const nextObj = { ...parsed, name: upg.newName, localContentNote: upg.newNote };
        db.prepare(`UPDATE subjects SET name = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
          upg.newName,
          JSON.stringify(nextObj),
          now,
          row.id
        );
      }
    }
  }

  // Upgrade untouched initial sample schedules (sch_01..sch_08) to SDN Poncol 3 timetable safely
  const existingSchedRows = db
    .prepare(`SELECT id FROM schedules WHERE academic_year_id = ?`)
    .all(DEFAULT_YEAR_ID) as Array<{ id: string }>;
  const isUntouchedDemoSchedules =
    existingSchedRows.length > 0 && existingSchedRows.every((r) => r.id.startsWith('sch_0'));
  if (isUntouchedDemoSchedules) {
    db.prepare(`DELETE FROM schedules WHERE academic_year_id = ?`).run(DEFAULT_YEAR_ID);
    const poncol3Slots = buildPoncol3Schedules({
      classroomId: DEFAULT_CLASS_ID,
      academicYearId: DEFAULT_YEAR_ID,
      homeroomTeacherName: activeTeacherFullName,
      roomName: 'Ruang 5A',
    });
    for (const sc of poncol3Slots) {
      db.prepare(
        `INSERT INTO schedules (id, classroom_id, academic_year_id, day_of_week, start_time, subject_id, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(sc.id, DEFAULT_CLASS_ID, DEFAULT_YEAR_ID, sc.dayOfWeek, sc.startTime, sc.subjectId, JSON.stringify(sc), now);
    }
  }

  // Ensure default supervision records for Buku Kerja 1-7 exist idempotently
  for (const bk of BUKU_KERJA_SUPERVISION_DEFAULTS) {
    const supId = `sup_${DEFAULT_YEAR_ID}_s1_b${bk.bookNumber}`;
    const supObj = {
      id: supId,
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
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
      `INSERT OR IGNORE INTO supervision_records (id, school_id, academic_year_id, semester, book_number, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(supId, DEFAULT_SCHOOL_ID, DEFAULT_YEAR_ID, 1, bk.bookNumber, supObj.status, JSON.stringify(supObj), now);
  }

  // Upgrade untouched v1.0-demo KSP/CP cards safely without overriding user-edited docs
  const existingKsp = db.prepare(`SELECT data_json FROM curriculum_refs WHERE id = 'cur_ksp_01'`).get() as
    | { data_json: string }
    | undefined;
  if (existingKsp) {
    const parsed = JSON.parse(existingKsp.data_json) as { version?: string; isVerified?: boolean; title?: string };
    if ((parsed.version === 'v1.0-demo' || String(parsed.title || '').includes('Rujukan 2025/2026')) && !parsed.isVerified) {
      db.prepare(`UPDATE curriculum_refs SET status = ?, data_json = ?, updated_at = ? WHERE id = 'cur_ksp_01'`).run(
        pack.kspRef2025.status,
        JSON.stringify(pack.kspRef2025),
        now
      );
    }
  } else {
    db.prepare(
      `INSERT OR IGNORE INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      pack.kspRef2025.id,
      DEFAULT_SCHOOL_ID,
      DEFAULT_YEAR_ID,
      'KSP',
      null,
      pack.kspRef2025.status,
      JSON.stringify(pack.kspRef2025),
      now
    );
    summary.curriculumRefsAdded++;
  }

  for (const cp of pack.cpList) {
    const fullCp = {
      ...cp,
      schoolId: DEFAULT_SCHOOL_ID,
      academicYearId: DEFAULT_YEAR_ID,
      docType: 'CP',
      phase: 'Fase C',
      summaryVision: '',
      summaryMission: '',
      summaryOrganization: '',
      version: 'v3.0-sem12',
      enactmentDate: '2026-07-13',
      verifiedDate: '',
      isVerified: false,
      status: 'Draf',
      revisionNote:
        'Rujukan Fase C disiapkan sesuai struktur Kepka BSKAP 046/H/KR/2025 & Mulok Bahasa Jawa. Silakan sesuaikan atau tandai terverifikasi setelah dicocokkan dengan naskah resmi sekolah.',
    };

    const existing = db.prepare(`SELECT data_json FROM curriculum_refs WHERE id = ?`).get(cp.id) as
      | { data_json: string }
      | undefined;
    if (existing) {
      const parsed = JSON.parse(existing.data_json) as { version?: string; isVerified?: boolean; subjectName?: string; title?: string };
      const shouldUpgrade =
        !parsed.isVerified &&
        (parsed.version === 'v1.0-demo' ||
          parsed.version === 'v2.0-ref2025' ||
          String(parsed.title || '').includes('Template Provinsi/Kabupaten') ||
          String(parsed.subjectName || '').includes('(Opsional)') ||
          String(parsed.subjectName || '').includes('(Variasi'));
      if (shouldUpgrade) {
        db.prepare(`UPDATE curriculum_refs SET status = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
          fullCp.status,
          JSON.stringify(fullCp),
          now,
          cp.id
        );
      }
      continue;
    }

    const res = db
      .prepare(
        `INSERT OR IGNORE INTO curriculum_refs (id, school_id, academic_year_id, doc_type, subject_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(cp.id, DEFAULT_SCHOOL_ID, DEFAULT_YEAR_ID, 'CP', cp.subjectId, 'Draf', JSON.stringify(fullCp), now);
    if (res.changes > 0) summary.curriculumRefsAdded++;
  }

  for (const a of pack.analyses) {
    const existingAna = db.prepare(`SELECT data_json FROM cp_analyses WHERE id = ?`).get(a.id) as
      | { data_json: string }
      | undefined;
    if (existingAna && a.id === 'ana_mulok_01' && existingAna.data_json.includes('peraturan daerah masing-masing')) {
      db.prepare(`UPDATE cp_analyses SET data_json = ?, updated_at = ? WHERE id = ?`).run(JSON.stringify(a), now, a.id);
      continue;
    }
    const res = db
      .prepare(`INSERT OR IGNORE INTO cp_analyses (id, cp_id, subject_id, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`)
      .run(a.id, a.cpId, a.subjectId, JSON.stringify(a), now);
    if (res.changes > 0) summary.analysesAdded++;
  }

  // Safely upgrade legacy default TPs that had old generic placeholders or shifted codes (only if unedited default text matches)
  const legacyDefaultTpMarkers = [
    'Template',
    'bahasa daerah',
    'bagian tubuh dan ungkapan keluhan kesehatan ringan serta menulis 3',
    'pernapasan dan pencernaan manusia serta mengaitkannya',
    'membaca peta Indonesia untuk menjelaskan karakteristik',
    'ragam kegiatan ekonomi di daerah sekitar serta meneladani',
    'keliling dan luas bangun datar (segitiga',
    'jaring-jaring serta menghitung volume kubus',
    'mengumpulkan, menyajikan, dan menafsirkan data hasil',
    'menulis teks deskripsi dan teks prosedur sederhana berdasarkan pengamatan',
    'menyimpulkan informasi penting dari paparan lisan/audiovisual',
    'surat pribadi atau surat undangan kegiatan kelas serta menuliskan ringkasan',
    'merancang dan membuat karya seni 3D sederhana menggunakan teknik ikatan',
    'keamanan privasi digital serta menjelaskan prinsip kerja dasar dan etika penggunaan kecerdasan artifisial',
  ];

  for (const tp of pack.tps) {
    const obj = { ...tp, schoolId: DEFAULT_SCHOOL_ID, academicYearId: DEFAULT_YEAR_ID, phase: 'Fase C', gradeTarget: 'Kelas V' };
    const existingTp = db.prepare(`SELECT data_json FROM learning_objectives WHERE id = ?`).get(tp.id) as
      | { data_json: string }
      | undefined;
    if (existingTp) {
      const parsedTp = JSON.parse(existingTp.data_json) as { statement?: string };
      if (legacyDefaultTpMarkers.some((m) => String(parsedTp.statement || '').includes(m))) {
        db.prepare(
          `UPDATE learning_objectives SET cp_id = ?, code = ?, semester_target = ?, status = ?, data_json = ?, updated_at = ? WHERE id = ?`
        ).run(tp.cpId, tp.code, tp.semesterTarget, tp.status, JSON.stringify(obj), now, tp.id);
      }
      continue;
    }

    const res = db
      .prepare(
        `INSERT OR IGNORE INTO learning_objectives (id, school_id, academic_year_id, subject_id, cp_id, code, semester_target, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        tp.id,
        DEFAULT_SCHOOL_ID,
        DEFAULT_YEAR_ID,
        tp.subjectId,
        tp.cpId,
        tp.code,
        tp.semesterTarget,
        tp.status,
        JSON.stringify(obj),
        now
      );
    if (res.changes > 0) summary.tpsAdded++;
  }

  // Upsert default ATP, Prota & Promes so code/semester alignment stays intact when upgrading to Sem 1–2 lengkap
  for (const a of pack.atps) {
    const obj = { academicYearId: DEFAULT_YEAR_ID, ...a };
    const existingAtp = db.prepare(`SELECT id FROM learning_sequences WHERE id = ?`).get(a.id) as { id: string } | undefined;
    if (existingAtp) {
      db.prepare(
        `UPDATE learning_sequences SET subject_id = ?, semester = ?, tp_id = ?, order_index = ?, data_json = ?, updated_at = ? WHERE id = ?`
      ).run(a.subjectId, a.semester, a.tpId, a.orderIndex, JSON.stringify(obj), now, a.id);
      continue;
    }
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO learning_sequences (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(a.id, DEFAULT_YEAR_ID, a.subjectId, a.semester, a.tpId, a.orderIndex, a.status, JSON.stringify(obj), now);
    if (res.changes > 0) summary.atpsAdded++;
  }

  for (const p of pack.protas) {
    const obj = { academicYearId: DEFAULT_YEAR_ID, ...p };
    const existingProta = db.prepare(`SELECT id FROM annual_plans WHERE id = ?`).get(p.id) as { id: string } | undefined;
    if (existingProta) {
      db.prepare(
        `UPDATE annual_plans SET semester = ?, tp_id = ?, order_index = ?, data_json = ?, updated_at = ? WHERE id = ?`
      ).run(p.semester, p.tpId, p.orderIndex, JSON.stringify(obj), now, p.id);
      continue;
    }
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO annual_plans (id, academic_year_id, subject_id, semester, tp_id, order_index, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(p.id, DEFAULT_YEAR_ID, p.subjectId, p.semester, p.tpId, p.orderIndex, p.status, JSON.stringify(obj), now);
    if (res.changes > 0) summary.protasAdded++;
  }

  for (const pm of pack.promes) {
    const obj = { academicYearId: DEFAULT_YEAR_ID, ...pm };
    const existingProm = db.prepare(`SELECT id FROM semester_plans WHERE id = ?`).get(pm.id) as { id: string } | undefined;
    if (existingProm) {
      db.prepare(
        `UPDATE semester_plans SET semester = ?, tp_id = ?, data_json = ?, updated_at = ? WHERE id = ?`
      ).run(pm.semester, pm.tpId, JSON.stringify(obj), now, pm.id);
      continue;
    }
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO semester_plans (id, academic_year_id, subject_id, semester, tp_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(pm.id, DEFAULT_YEAR_ID, pm.subjectId, pm.semester, pm.tpId, pm.status, JSON.stringify(obj), now);
    if (res.changes > 0) summary.promesAdded++;
  }

  for (const lp of pack.lessonPlans) {
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO lesson_plans (id, school_id, academic_year_id, classroom_id, subject_id, tp_id, semester, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(lp.id, DEFAULT_SCHOOL_ID, DEFAULT_YEAR_ID, DEFAULT_CLASS_ID, lp.subjectId, lp.tpId, lp.semester, lp.status, JSON.stringify(lp), now);
    if (res.changes > 0) {
      summary.lessonPlansAdded++;
      addDocumentVersion({
        entityType: 'LessonPlan',
        entityId: lp.id,
        title: lp.title,
        changedBy: DEFAULT_TEACHER_NAME,
        changeSummary: 'Paket modul ajar referensi Kelas V (Pembelajaran Mendalam)',
        snapshot: lp,
      });
    }
  }

  for (const r of pack.resources) {
    const obj = { schoolId: DEFAULT_SCHOOL_ID, academicYearId: DEFAULT_YEAR_ID, ...r };
    if (r.id === 'res_med_05') {
      db.prepare(`UPDATE learning_resources SET tp_id = ?, lesson_plan_id = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
        r.tpId,
        r.lessonPlanId,
        JSON.stringify(obj),
        now,
        r.id
      );
    }
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO learning_resources (id, school_id, academic_year_id, resource_type, subject_id, tp_id, lesson_plan_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(r.id, DEFAULT_SCHOOL_ID, DEFAULT_YEAR_ID, r.resourceType, r.subjectId, r.tpId, r.lessonPlanId, r.status, JSON.stringify(obj), now);
    if (res.changes > 0) summary.resourcesAdded++;
  }

  for (const j of pack.teachingJournals) {
    const obj = {
      ...j,
      academicYearId: j.academicYearId || DEFAULT_YEAR_ID,
      classroomId: j.classroomId || DEFAULT_CLASS_ID,
    };
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO teaching_journals (id, academic_year_id, classroom_id, subject_id, tp_id, lesson_plan_id, date, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(j.id, DEFAULT_YEAR_ID, DEFAULT_CLASS_ID, j.subjectId, j.tpId, j.lessonPlanId, j.date, j.status, JSON.stringify(obj), now);
    if (res.changes > 0) summary.journalsAdded++;
  }

  for (const coc of pack.cocurricularPrograms) {
    const existingCoc = db.prepare(`SELECT data_json FROM cocurricular_programs WHERE id = ?`).get(coc.id) as
      | { data_json: string }
      | undefined;
    if (existingCoc) {
      const parsed = JSON.parse(existingCoc.data_json) as { schoolPolicyBasis?: string; crossSubjects?: string };
      if (
        (coc.id === 'coc_01' && parsed.schoolPolicyBasis === 'Program Kokurikuler Satuan Pendidikan Tahun Ajaran 2026/2027') ||
        (coc.id === 'coc_02' && String(parsed.crossSubjects || '').includes('PJOK'))
      ) {
        db.prepare(`UPDATE cocurricular_programs SET status = ?, data_json = ?, updated_at = ? WHERE id = ?`).run(
          coc.status,
          JSON.stringify(coc),
          now,
          coc.id
        );
      }
      continue;
    }

    const res = db
      .prepare(
        `INSERT OR IGNORE INTO cocurricular_programs (id, school_id, academic_year_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(coc.id, DEFAULT_SCHOOL_ID, DEFAULT_YEAR_ID, coc.status, JSON.stringify(coc), now);
    if (res.changes > 0) summary.cocurricularProgramsAdded++;
  }

  for (const ex of pack.cocurricularExecutions) {
    const res = db
      .prepare(`INSERT OR IGNORE INTO cocurricular_executions (id, program_id, date, data_json, updated_at) VALUES (?, ?, ?, ?, ?)`)
      .run(ex.id, ex.programId, ex.date, JSON.stringify(ex), now);
    if (res.changes > 0) summary.cocurricularExecutionsAdded++;
  }

  const bankPack = buildBankSoalAndRubrikPack({
    schoolId: DEFAULT_SCHOOL_ID,
    teacherName: activeTeacherFullName,
  });

  for (const q of bankPack.questions) {
    if (q.id === 'que_01') {
      const existingQue = db.prepare(`SELECT data_json FROM question_items WHERE id = 'que_01'`).get() as
        | { data_json: string }
        | undefined;
      if (existingQue) {
        const parsed = JSON.parse(existingQue.data_json) as { source?: string };
        if (parsed.source === 'Dibuat Guru Kelas V-A') {
          db.prepare(
            `UPDATE question_items SET subject_id = ?, assessment_id = ?, tp_id = ?, data_json = ?, updated_at = ? WHERE id = 'que_01'`
          ).run(q.subjectId, q.assessmentId, q.tpId, JSON.stringify(q), now);
        }
        continue;
      }
    }
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO question_items (id, school_id, subject_id, assessment_id, tp_id, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
      .run(q.id, q.schoolId, q.subjectId, q.assessmentId, q.tpId, JSON.stringify(q), now);
    if (res.changes > 0) summary.questionsAdded++;
  }

  for (const r of bankPack.rubrics) {
    const res = db
      .prepare(
        `INSERT OR IGNORE INTO rubrics (id, school_id, subject_id, tp_id, assessment_id, status, data_json, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(r.id, r.schoolId, r.subjectId, r.tpId, r.assessmentId, r.status, JSON.stringify(r), now);
    if (res.changes > 0) summary.rubricsAdded++;
  }

  summary.totalAdded =
    summary.curriculumRefsAdded +
    summary.analysesAdded +
    summary.tpsAdded +
    summary.atpsAdded +
    summary.protasAdded +
    summary.promesAdded +
    summary.lessonPlansAdded +
    summary.resourcesAdded +
    summary.journalsAdded +
    summary.cocurricularProgramsAdded +
    summary.cocurricularExecutionsAdded +
    summary.questionsAdded +
    summary.rubricsAdded;

  return summary;
}

export function applyCurriculumReferencePack(params: {
  userId: string;
  userName: string;
  userRole: string;
}): ReferencePackSummary {
  const summary = ensureEnrichedSeedRecords();
  addAuditLog({
    userId: params.userId,
    userName: params.userName,
    userRole: params.userRole,
    action: 'APPLY_REFERENCE_PACK_2025',
    entityType: 'CurriculumReference',
    entityId: 'pack_2025_kelas5',
    summary: `Melengkapi paket data referensi Kelas V Sem 1–2 (8 mapel guru kelas): ${summary.totalAdded} entri baru ditambahkan`,
  });
  return summary;
}
