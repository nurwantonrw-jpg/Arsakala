import type {
  AcademicYear,
  AnnualPlanItem,
  CalendarEvent,
  Classroom,
  SemesterPlanItem,
  Subject,
} from '../types/app';

export interface MonthlyEffectiveWeekRow {
  monthKey: string;
  monthLabel: string;
  totalWeeks: number;
  nonEffectiveWeeks: number;
  effectiveWeeks: number;
  relatedEvents: string[];
}

export interface SubjectHoursAuditRow {
  subjectId: string;
  subjectName: string;
  subjectCode: string;
  weeklyHours: number;
  availableJp: number;
  protaJp: number;
  promesJp: number;
  deltaProtaJp: number;
  statusLabel: 'Sesuai' | 'Sisa JP Longgar' | 'Melebihi JP Efektif';
}

export interface EffectiveWeekAnalysis {
  semester: 1 | 2;
  startDate: string;
  endDate: string;
  totalCalendarWeeks: number;
  totalNonEffectiveWeeks: number;
  effectiveWeeks: number;
  learningDaysPerWeek: 5 | 6;
  estimatedEffectiveDays: number;
  monthlyRows: MonthlyEffectiveWeekRow[];
  subjectAudits: SubjectHoursAuditRow[];
}

const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

function parseIsoDate(iso: string): Date | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

function toIsoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function overlapsRange(dayIso: string, startIso: string, endIso: string): boolean {
  const end = endIso && endIso >= startIso ? endIso : startIso;
  return dayIso >= startIso && dayIso <= end;
}

export function calculateEffectiveWeekAnalysis(params: {
  academicYear?: AcademicYear;
  classroom?: Classroom;
  semester: 1 | 2;
  calendarEvents: CalendarEvent[];
  subjects: Subject[];
  annualPlans: AnnualPlanItem[];
  semesterPlans: SemesterPlanItem[];
  manualNonEffectiveAdjustment?: number;
}): EffectiveWeekAnalysis {
  const {
    academicYear,
    classroom,
    semester,
    calendarEvents,
    subjects,
    annualPlans,
    semesterPlans,
    manualNonEffectiveAdjustment = 0,
  } = params;

  const yearStartNum = academicYear?.name?.match(/\d{4}/)?.[0]
    ? Number(academicYear.name.match(/\d{4}/)?.[0])
    : 2026;

  const fallbackStart = semester === 1 ? `${yearStartNum}-07-13` : `${yearStartNum + 1}-01-04`;
  const fallbackEnd = semester === 1 ? `${yearStartNum}-12-18` : `${yearStartNum + 1}-06-18`;

  const startStr =
    semester === 1
      ? academicYear?.semester1Start || fallbackStart
      : academicYear?.semester2Start || fallbackStart;
  const endStr =
    semester === 1
      ? academicYear?.semester1End || fallbackEnd
      : academicYear?.semester2End || fallbackEnd;

  const startDate = parseIsoDate(startStr) || new Date(Date.UTC(yearStartNum, semester === 1 ? 6 : 0, 13));
  const endDate = parseIsoDate(endStr) || new Date(Date.UTC(yearStartNum + (semester === 1 ? 0 : 1), semester === 1 ? 11 : 5, 18));

  const learningDaysPerWeek: 5 | 6 = classroom?.learningDaysPerWeek === 6 ? 6 : 5;
  const semEvents = calendarEvents.filter((e) => e.semester === semester);

  // Align cursor to Monday of startDate's week
  const startDow = startDate.getUTCDay(); // 0 Sun .. 6 Sat
  const diffToMonday = startDow === 0 ? -6 : 1 - startDow;
  const weekCursor = new Date(startDate);
  weekCursor.setUTCDate(weekCursor.getUTCDate() + diffToMonday);

  const monthMap = new Map<
    string,
    {
      monthLabel: string;
      totalWeeks: number;
      nonEffectiveWeeks: number;
      relatedEvents: Set<string>;
    }
  >();

  let safety = 0;
  while (weekCursor <= endDate && safety < 40) {
    safety++;
    let schoolDaysInWeek = 0;
    let nonEffectiveDaysInWeek = 0;
    let repDayForMonth: Date | null = null;
    const weekEventTitles = new Set<string>();

    for (let offset = 0; offset < 7; offset++) {
      const day = new Date(weekCursor);
      day.setUTCDate(day.getUTCDate() + offset);
      const dow = day.getUTCDay(); // 1..5 (or 6 if 6-day week)
      const isLearningDow = learningDaysPerWeek === 6 ? dow >= 1 && dow <= 6 : dow >= 1 && dow <= 5;
      if (!isLearningDow) continue;
      if (day < startDate || day > endDate) continue;

      schoolDaysInWeek++;
      if (!repDayForMonth) repDayForMonth = new Date(day);

      const dayIso = toIsoDate(day);
      let isNonEffDay = false;
      for (const ev of semEvents) {
        if (overlapsRange(dayIso, ev.date, ev.endDate)) {
          weekEventTitles.add(ev.title);
          if (ev.dayType === 'libur' || (ev.dayType === 'kegiatan_khusus' && ev.category === 'asesmen')) {
            isNonEffDay = true;
          }
        }
      }
      if (isNonEffDay) {
        nonEffectiveDaysInWeek++;
      }
    }

    if (schoolDaysInWeek > 0 && repDayForMonth) {
      // Assign week to the month of Wednesday (or first active learning day)
      const wed = new Date(weekCursor);
      wed.setUTCDate(wed.getUTCDate() + 2);
      const bucketDate = wed >= startDate && wed <= endDate ? wed : repDayForMonth;
      const mKey = `${bucketDate.getUTCFullYear()}-${String(bucketDate.getUTCMonth() + 1).padStart(2, '0')}`;
      const mLabel = `${MONTH_NAMES_ID[bucketDate.getUTCMonth()]} ${bucketDate.getUTCFullYear()}`;

      if (!monthMap.has(mKey)) {
        monthMap.set(mKey, {
          monthLabel: mLabel,
          totalWeeks: 0,
          nonEffectiveWeeks: 0,
          relatedEvents: new Set<string>(),
        });
      }
      const bucket = monthMap.get(mKey)!;
      bucket.totalWeeks += 1;

      // A week is counted as non-effective if >= 3 learning days are blocked or fewer than 3 active school days remain
      const activeEffectiveDays = schoolDaysInWeek - nonEffectiveDaysInWeek;
      if (activeEffectiveDays < Math.ceil(learningDaysPerWeek / 2)) {
        bucket.nonEffectiveWeeks += 1;
      }
      for (const t of weekEventTitles) {
        bucket.relatedEvents.add(t);
      }
    }

    weekCursor.setUTCDate(weekCursor.getUTCDate() + 7);
  }

  const monthlyRows: MonthlyEffectiveWeekRow[] = Array.from(monthMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([monthKey, val]) => ({
      monthKey,
      monthLabel: val.monthLabel,
      totalWeeks: val.totalWeeks,
      nonEffectiveWeeks: val.nonEffectiveWeeks,
      effectiveWeeks: Math.max(0, val.totalWeeks - val.nonEffectiveWeeks),
      relatedEvents: Array.from(val.relatedEvents),
    }));

  const totalCalendarWeeks = monthlyRows.reduce((acc, r) => acc + r.totalWeeks, 0);
  const autoNonEffectiveWeeks = monthlyRows.reduce((acc, r) => acc + r.nonEffectiveWeeks, 0);
  const totalNonEffectiveWeeks = Math.max(0, Math.min(totalCalendarWeeks, autoNonEffectiveWeeks + manualNonEffectiveAdjustment));
  const effectiveWeeks = Math.max(0, totalCalendarWeeks - totalNonEffectiveWeeks);
  const estimatedEffectiveDays = effectiveWeeks * learningDaysPerWeek;

  const subjectAudits: SubjectHoursAuditRow[] = subjects
    .filter((s) => s.isActive)
    .map((s) => {
      const availableJp = effectiveWeeks * (s.weeklyHours || 0);
      const protaJp = annualPlans
        .filter((p) => p.subjectId === s.id && p.semester === semester)
        .reduce((acc, p) => acc + (Number(p.estimatedHours) || 0), 0);
      const promesJp = semesterPlans
        .filter((pm) => pm.subjectId === s.id && pm.semester === semester)
        .reduce((acc, pm) => acc + (Number(pm.hoursAllocated) || 0), 0);
      const deltaProtaJp = availableJp - protaJp;

      let statusLabel: SubjectHoursAuditRow['statusLabel'] = 'Sesuai';
      if (protaJp > availableJp) {
        statusLabel = 'Melebihi JP Efektif';
      } else if (deltaProtaJp > (s.weeklyHours || 2) * 4) {
        statusLabel = 'Sisa JP Longgar';
      }

      return {
        subjectId: s.id,
        subjectName: s.name,
        subjectCode: s.code,
        weeklyHours: s.weeklyHours,
        availableJp,
        protaJp,
        promesJp,
        deltaProtaJp,
        statusLabel,
      };
    });

  return {
    semester,
    startDate: startStr,
    endDate: endStr,
    totalCalendarWeeks,
    totalNonEffectiveWeeks,
    effectiveWeeks,
    learningDaysPerWeek,
    estimatedEffectiveDays,
    monthlyRows,
    subjectAudits,
  };
}

export function buildMagetanJatimCalendarTemplates(
  academicYear: AcademicYear | undefined,
  semester: 1 | 2
): Array<Omit<CalendarEvent, 'id' | 'schoolId' | 'academicYearId'>> {
  const startYear = academicYear?.name?.match(/\d{4}/)?.[0]
    ? Number(academicYear.name.match(/\d{4}/)?.[0])
    : 2026;
  const nextYear = startYear + 1;

  if (semester === 1) {
    return [
      {
        semester: 1,
        date: `${startYear}-07-13`,
        endDate: `${startYear}-07-15`,
        title: 'Hari Pertama Masuk & MPLS SD Negeri Poncol 3',
        dayType: 'kegiatan_khusus',
        category: 'awal_akhir_semester',
        sourceOrigin: 'Kaldik Provinsi Jawa Timur & Dinas Dikpora Kab. Magetan',
        notes: 'Pengenalan lingkungan kelas V, kesepakatan kelas, dan asesmen diagnostik awal.',
        isConfirmed: true,
      },
      {
        semester: 1,
        date: `${startYear}-08-17`,
        endDate: `${startYear}-08-17`,
        title: 'Hari Proklamasi Kemerdekaan RI',
        dayType: 'libur',
        category: 'libur_nasional',
        sourceOrigin: 'SKB 3 Menteri Hari Libur Nasional',
        notes: 'Hari libur nasional (ikuti ketentuan upacara bendera sekolah/kecamatan).',
        isConfirmed: true,
      },
      {
        semester: 1,
        date: `${startYear}-08-25`,
        endDate: `${startYear}-08-25`,
        title: 'Maulid Nabi Muhammad SAW',
        dayType: 'libur',
        category: 'libur_nasional',
        sourceOrigin: 'SKB 3 Menteri Hari Libur Nasional',
        notes: 'Hari libur nasional keagamaan (verifikasi ulang bila ada pergeseran kalender Hijriah).',
        isConfirmed: startYear === 2026,
      },
      {
        semester: 1,
        date: `${startYear}-09-21`,
        endDate: `${startYear}-09-25`,
        title: 'Sumatif Tengah Semester 1 (STS Ganjil)',
        dayType: 'kegiatan_khusus',
        category: 'asesmen',
        sourceOrigin: 'Rujukan Kaldik SD Kab. Magetan — Sesuaikan Sekolah',
        notes: 'Pekan evaluasi tengah semester ganjil Kelas V.',
        isConfirmed: false,
      },
      {
        semester: 1,
        date: `${startYear}-12-07`,
        endDate: `${startYear}-12-12`,
        title: 'Sumatif Akhir Semester 1 (SAS Ganjil)',
        dayType: 'kegiatan_khusus',
        category: 'asesmen',
        sourceOrigin: 'Rujukan Kaldik Provinsi Jawa Timur & Kab. Magetan',
        notes: 'Pelaksanaan asesmen sumatif akhir semester ganjil jenjang SD.',
        isConfirmed: false,
      },
      {
        semester: 1,
        date: `${startYear}-12-23`,
        endDate: `${startYear}-12-23`,
        title: 'Penyerahan Rapor Semester 1',
        dayType: 'kegiatan_khusus',
        category: 'awal_akhir_semester',
        sourceOrigin: 'Kaldik Provinsi Jawa Timur 2026/2027',
        notes: 'Pertemuan wali murid dan pembagian rapor semester ganjil Kelas V-A.',
        isConfirmed: startYear === 2026,
      },
      {
        semester: 1,
        date: `${startYear}-12-24`,
        endDate: `${startYear}-12-25`,
        title: 'Cuti Bersama & Hari Raya Natal',
        dayType: 'libur',
        category: 'libur_nasional',
        sourceOrigin: 'SKB 3 Menteri Hari Libur Nasional & Cuti Bersama',
        notes: '24 Desember cuti bersama dan 25 Desember libur nasional Natal.',
        isConfirmed: true,
      },
      {
        semester: 1,
        date: `${startYear}-12-26`,
        endDate: `${startYear}-12-31`,
        title: 'Libur Semester Ganjil',
        dayType: 'libur',
        category: 'libur_sekolah',
        sourceOrigin: 'Kaldik Provinsi Jawa Timur 2026/2027',
        notes: 'Libur akhir semester ganjil (berlanjut hingga 3 Januari sebelum masuk Semester 2).',
        isConfirmed: true,
      },
    ];
  }

  return [
    {
      semester: 2,
      date: `${nextYear}-01-01`,
      endDate: `${nextYear}-01-01`,
      title: 'Tahun Baru Masehi',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri Hari Libur Nasional',
      notes: 'Hari libur nasional awal tahun masehi.',
      isConfirmed: true,
    },
    {
      semester: 2,
      date: `${nextYear}-01-04`,
      endDate: `${nextYear}-01-04`,
      title: 'Hari Pertama Masuk Semester 2',
      dayType: 'efektif',
      category: 'awal_akhir_semester',
      sourceOrigin: 'Kaldik Provinsi Jawa Timur 2026/2027',
      notes: 'Awal kegiatan belajar mengajar semester genap.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-01-05`,
      endDate: `${nextYear}-01-05`,
      title: 'Isra Mikraj Nabi Muhammad SAW 1448 H',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri 2027 (Kepmen 1205/2026)',
      notes: 'Hari libur nasional keagamaan.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-02-05`,
      endDate: `${nextYear}-02-06`,
      title: 'Cuti Bersama & Tahun Baru Imlek 2578 Kongzili',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri 2027 (Kepmen 1205/2026)',
      notes: '5 Februari cuti bersama dan 6 Februari Tahun Baru Imlek 2578.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-02-08`,
      endDate: `${nextYear}-02-10`,
      title: 'Kegiatan Permulaan Puasa Ramadan 1448 H',
      dayType: 'kegiatan_khusus',
      category: 'kegiatan_sekolah',
      sourceOrigin: 'Rujukan Kaldik Provinsi Jawa Timur 2026/2027',
      notes: 'Kegiatan pembiasaan ibadah awal Ramadan / pembelajaran terarah (sesuaikan edaran Dinas Kab. Magetan).',
      isConfirmed: false,
    },
    {
      semester: 2,
      date: `${nextYear}-03-08`,
      endDate: `${nextYear}-03-08`,
      title: 'Hari Suci Nyepi (Tahun Baru Saka 1949)',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri 2027 (Kepmen 1205/2026)',
      notes: 'Hari libur nasional keagamaan.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-03-09`,
      endDate: `${nextYear}-03-17`,
      title: 'Libur Sekitar Hari Raya Idulfitri 1448 H & Cuti Bersama',
      dayType: 'libur',
      category: 'libur_sekolah',
      sourceOrigin: 'Kaldik Provinsi Jawa Timur 2026/2027 & SKB 3 Menteri 2027',
      notes: 'Mencakup libur nasional Idulfitri (10–11 Mar), cuti bersama (9, 12, 15 Mar), serta libur khusus sekolah Kaldik Jatim.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-03-25`,
      endDate: `${nextYear}-03-26`,
      title: 'Cuti Bersama & Wafat Yesus Kristus',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri 2027 (Kepmen 1205/2026)',
      notes: '25 Maret cuti bersama dan 26 Maret libur nasional Wafat Yesus Kristus.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-03-29`,
      endDate: `${nextYear}-04-02`,
      title: 'Sumatif Tengah Semester 2 (STS Genap)',
      dayType: 'kegiatan_khusus',
      category: 'asesmen',
      sourceOrigin: 'Rujukan Kaldik SD Kab. Magetan — Sesuaikan Sekolah',
      notes: 'Evaluasi tengah semester genap Kelas V setelah libur Idulfitri.',
      isConfirmed: false,
    },
    {
      semester: 2,
      date: `${nextYear}-05-01`,
      endDate: `${nextYear}-05-01`,
      title: 'Hari Buruh Internasional',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri Hari Libur Nasional',
      notes: 'Hari libur nasional.',
      isConfirmed: true,
    },
    {
      semester: 2,
      date: `${nextYear}-05-06`,
      endDate: `${nextYear}-05-06`,
      title: 'Kenaikan Yesus Kristus',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri 2027 (Kepmen 1205/2026)',
      notes: 'Hari libur nasional keagamaan.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-05-17`,
      endDate: `${nextYear}-05-20`,
      title: 'Hari Raya Iduladha 1448 H, Cuti Bersama & Hari Raya Waisak',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri 2027 (Kepmen 1205/2026)',
      notes: '17 Mei Iduladha 1448 H, 18–19 Mei Cuti Bersama, 20 Mei Hari Raya Waisak 2571 BE.',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-06-01`,
      endDate: `${nextYear}-06-01`,
      title: 'Hari Lahir Pancasila',
      dayType: 'libur',
      category: 'libur_nasional',
      sourceOrigin: 'SKB 3 Menteri Hari Libur Nasional',
      notes: 'Hari libur nasional.',
      isConfirmed: true,
    },
    {
      semester: 2,
      date: `${nextYear}-06-07`,
      endDate: `${nextYear}-06-12`,
      title: 'Sumatif Akhir Tahun (SAT / SAS Genap)',
      dayType: 'kegiatan_khusus',
      category: 'asesmen',
      sourceOrigin: 'Rujukan Kaldik Provinsi Jawa Timur & Kab. Magetan',
      notes: 'Asesmen sumatif akhir tahun Kelas V sebelum kenaikan kelas.',
      isConfirmed: false,
    },
    {
      semester: 2,
      date: `${nextYear}-06-18`,
      endDate: `${nextYear}-06-18`,
      title: 'Penyerahan Rapor Kenaikan Kelas (5 Hari Belajar)',
      dayType: 'kegiatan_khusus',
      category: 'awal_akhir_semester',
      sourceOrigin: 'Kaldik Provinsi Jawa Timur 2026/2027',
      notes: 'Pembagian rapor kenaikan Kelas V ke Kelas VI (18 Juni untuk 5 hari kerja / 19 Juni untuk 6 hari kerja).',
      isConfirmed: nextYear === 2027,
    },
    {
      semester: 2,
      date: `${nextYear}-06-21`,
      endDate: `${nextYear}-06-30`,
      title: 'Libur Akhir Tahun Ajaran / Kenaikan Kelas',
      dayType: 'libur',
      category: 'libur_sekolah',
      sourceOrigin: 'Kaldik Provinsi Jawa Timur 2026/2027',
      notes: 'Libur kenaikan kelas (berlangsung 21 Juni s.d. 10 Juli).',
      isConfirmed: nextYear === 2027,
    },
  ];
}
