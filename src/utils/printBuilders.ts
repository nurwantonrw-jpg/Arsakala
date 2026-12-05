import type { WorkspaceData } from '../context/WorkspaceContext';
import type { ScheduleItem } from '../types/app';
import { formatTeacherNipOnly } from './coverRenderer';
import type { ExportPayload, ExportSection } from './exporters';
import { formatDateId } from './formatters';
import { calculateEffectiveWeekAnalysis } from './pekanEfektif';

export interface PrintBuildContext {
  workspace: WorkspaceData;
  activeYearId: string;
  activeSemester: 1 | 2;
  subjectId?: string;
  userName?: string;
}

const WEEKDAYS: Array<ScheduleItem['dayOfWeek']> = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

const STANDARD_PERIOD_BANDS: Array<{ jam: string; start: string; end: string; fixedLabel?: string }> = [
  { jam: '-', start: '07:00', end: '07:35' },
  { jam: '1', start: '07:35', end: '08:10' },
  { jam: '2', start: '08:10', end: '08:45' },
  { jam: '3', start: '08:45', end: '09:20' },
  { jam: '4', start: '09:20', end: '09:55' },
  { jam: '-', start: '09:55', end: '10:15', fixedLabel: 'ISTIRAHAT' },
  { jam: '5', start: '10:15', end: '10:50' },
  { jam: '6', start: '10:50', end: '11:25' },
  { jam: '7', start: '11:25', end: '12:00' },
  { jam: '8', start: '12:00', end: '12:35' },
  { jam: '-', start: '12:35', end: '13:05', fixedLabel: 'ISTIRAHAT / SHOLAT DHUHUR' },
  { jam: '9', start: '13:05', end: '13:40' },
  { jam: '10', start: '13:40', end: '14:15' },
];

function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map((n) => Number(n));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function getContextLabels(ctx: PrintBuildContext) {
  const school = ctx.workspace.schools[0];
  const teacher = ctx.workspace.teachers[0];
  const activeClass = ctx.workspace.classrooms[0];
  const activeYear = ctx.workspace.academicYears.find((y) => y.id === ctx.activeYearId);
  const schoolName = school?.name || 'SD Negeri Poncol 3';
  const teacherName = teacher?.fullName || ctx.userName || 'Nurwanto, S.Pd.';
  const teacherNipClean = formatTeacherNipOnly(teacher?.nipNuptk);
  const className = activeClass
    ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})`
    : 'Kelas V (V-A · Fase C)';
  const yearName = activeYear?.name || '2026/2027';
  const semesterLabel = ctx.activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)';
  return {
    school,
    teacher,
    activeClass,
    activeYear,
    schoolName,
    teacherName,
    teacherNipClean,
    className,
    yearName,
    semesterLabel,
  };
}

export function buildScheduleMatrixSection(schedules: ScheduleItem[]): ExportSection {
  const rows: string[][] = STANDARD_PERIOD_BANDS.map((band) => {
    const bandStart = timeToMinutes(band.start);
    const bandEnd = timeToMinutes(band.end);
    const cols = WEEKDAYS.map((day) => {
      const match = schedules.find((s) => {
        if (s.dayOfWeek !== day) return false;
        const sStart = timeToMinutes(s.startTime);
        const sEnd = timeToMinutes(s.endTime);
        return sStart < bandEnd && sEnd > bandStart;
      });
      if (match) return match.subjectName;
      return band.fixedLabel || '-';
    });
    return [band.jam, `${band.start} - ${band.end}`, ...cols];
  });

  // Include Saturday or evening custom rows if any exist outside standard bands
  const extraSlots = schedules.filter(
    (s) =>
      !WEEKDAYS.includes(s.dayOfWeek) ||
      timeToMinutes(s.endTime) > timeToMinutes('14:15') ||
      timeToMinutes(s.startTime) < timeToMinutes('07:00')
  );
  for (const ex of extraSlots) {
    rows.push([
      '-',
      `${ex.startTime} - ${ex.endTime} (${ex.dayOfWeek})`,
      ...WEEKDAYS.map((d) => (d === ex.dayOfWeek ? ex.subjectName : '-')),
    ]);
  }

  return {
    heading: '1. Matriks Jadwal Pelajaran Mingguan (Senin s.d. Jumat)',
    table: {
      columns: ['Jam', 'Waktu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'],
      rows,
    },
  };
}

export function buildSchedulePrintPayload(ctx: PrintBuildContext): ExportPayload {
  const { schoolName, teacherName, className, yearName } = getContextLabels(ctx);
  const dayOrder: Array<ScheduleItem['dayOfWeek']> = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const sorted = [...ctx.workspace.schedules].sort((a, b) => {
    const diff = dayOrder.indexOf(a.dayOfWeek) - dayOrder.indexOf(b.dayOfWeek);
    return diff !== 0 ? diff : a.startTime.localeCompare(b.startTime);
  });

  const jpBySubject = new Map<string, { name: string; slots: number; jp: number }>();
  for (const s of sorted) {
    const jp = typeof s.jpCount === 'number' ? s.jpCount : 0;
    if (jp <= 0) continue;
    const prev = jpBySubject.get(s.subjectName) || { name: s.subjectName, slots: 0, jp: 0 };
    jpBySubject.set(s.subjectName, { name: s.subjectName, slots: prev.slots + 1, jp: prev.jp + jp });
  }

  const totalWeeklyJp = Array.from(jpBySubject.values()).reduce((sum, item) => sum + item.jp, 0);

  return {
    docKind: 'Jadwal_Pelajaran',
    bookLabel: 'Buku Kerja 1 · Jadwal Pelajaran',
    title: 'Jadwal Pelajaran Mingguan',
    subtitle: `${className} · ${schoolName} · Total Beban ${totalWeeklyJp} JP / Minggu`,
    subjectName: 'Semua Mata Pelajaran & Pembiasaan',
    schoolName,
    teacherName,
    className,
    semesterLabel: 'Semester 1 & 2 (Ganjil & Genap)',
    yearName,
    version: 'v1',
    createdBy: teacherName,
    preferredOrientation: 'landscape',
    allowedFormats: ['PDF', 'DOCX', 'XLSX'],
    sections: [
      buildScheduleMatrixSection(sorted),
      {
        heading: '2. Rekapitulasi Alokasi Jam Pelajaran (JP) per Minggu',
        table: {
          columns: ['No', 'Mata Pelajaran / Kegiatan', 'Jumlah Pertemuan', 'Total JP/Minggu'],
          rows: [
            ...Array.from(jpBySubject.values()).map((item, idx) => [
              String(idx + 1),
              item.name,
              `${item.slots} blok`,
              `${item.jp} JP`,
            ]),
            ['', 'TOTAL JAM PELAJARAN MINGGUAN', `${sorted.filter((x) => (x.jpCount || 0) > 0).length} blok`, `${totalWeeklyJp} JP`],
          ],
        },
      },
      {
        heading: '3. Rincian Blok Jadwal & Pengampu',
        table: {
          columns: ['Hari', 'Waktu', 'JP', 'Mata Pelajaran / Kegiatan', 'Ruang', 'Guru / Pembimbing'],
          rows: sorted.map((s) => [
            s.dayOfWeek,
            `${s.startTime} - ${s.endTime}`,
            typeof s.jpCount === 'number' ? (s.jpCount > 0 ? `${s.jpCount} JP` : 'Non-JP') : '-',
            s.subjectName,
            s.roomName,
            s.teacherName,
          ]),
        },
      },
    ],
    flatRows: sorted.map((s) => ({
      Hari: s.dayOfWeek,
      Mulai: s.startTime,
      Selesai: s.endTime,
      JP: typeof s.jpCount === 'number' ? s.jpCount : 0,
      Mapel: s.subjectName,
      Ruang: s.roomName,
      Guru: s.teacherName,
    })),
  };
}

export function buildProtaPrintPayload(ctx: PrintBuildContext): ExportPayload {
  const { schoolName, teacherName, className, yearName, activeClass, activeYear } = getContextLabels(ctx);
  const subjectMap = new Map(ctx.workspace.subjects.map((s) => [s.id, s]));
  const tpMap = new Map(ctx.workspace.learningObjectives.map((t) => [t.id, t]));
  const filterSubId = ctx.subjectId && ctx.subjectId !== 'all' ? ctx.subjectId : null;
  const targetSubj = filterSubId ? subjectMap.get(filterSubId) : null;

  const filteredRows = ctx.workspace.annualPlans
    .filter((p) => !filterSubId || p.subjectId === filterSubId)
    .sort((a, b) => a.semester - b.semester || a.subjectId.localeCompare(b.subjectId) || a.orderIndex - b.orderIndex);

  const jpe1 = calculateEffectiveWeekAnalysis({
    academicYear: activeYear,
    classroom: activeClass,
    semester: 1,
    calendarEvents: ctx.workspace.calendarEvents,
    subjects: ctx.workspace.subjects,
    annualPlans: ctx.workspace.annualPlans,
    semesterPlans: ctx.workspace.semesterPlans,
  });
  const jpe2 = calculateEffectiveWeekAnalysis({
    academicYear: activeYear,
    classroom: activeClass,
    semester: 2,
    calendarEvents: ctx.workspace.calendarEvents,
    subjects: ctx.workspace.subjects,
    annualPlans: ctx.workspace.annualPlans,
    semesterPlans: ctx.workspace.semesterPlans,
  });

  const totalSem1Jp = filteredRows.filter((r) => r.semester === 1).reduce((s, r) => s + r.estimatedHours, 0);
  const totalSem2Jp = filteredRows.filter((r) => r.semester === 2).reduce((s, r) => s + r.estimatedHours, 0);

  return {
    docKind: 'Prota',
    bookLabel: 'Buku Kerja 3 · Perencanaan Tahunan',
    title: 'Program Tahunan (Prota)',
    subtitle: `${targetSubj ? targetSubj.name : 'Semua Mata Pelajaran Guru Kelas'} · Sem 1 (${jpe1.effectiveWeeks} Pekan Efektif) & Sem 2 (${jpe2.effectiveWeeks} Pekan Efektif)`,
    subjectName: targetSubj ? targetSubj.name : 'Semua Mata Pelajaran (8 Mapel)',
    schoolName,
    teacherName,
    className,
    semesterLabel: 'Semester 1 & 2 (Ganjil & Genap)',
    yearName,
    version: 'v1',
    createdBy: teacherName,
    preferredOrientation: 'landscape',
    allowedFormats: ['PDF', 'DOCX', 'XLSX'],
    sections: [
      {
        heading: '1. Ringkasan Kapasitas Pekan Efektif & Total Jam Pelajaran Tahunan',
        paragraphs: [
          `Pekan Efektif Semester 1: ${jpe1.effectiveWeeks} Pekan | Total Alokasi Prota Sem 1: ${totalSem1Jp} JP`,
          `Pekan Efektif Semester 2: ${jpe2.effectiveWeeks} Pekan | Total Alokasi Prota Sem 2: ${totalSem2Jp} JP`,
          `Total Keseluruhan Alokasi Prota Tahun Ajaran ${yearName}: ${totalSem1Jp + totalSem2Jp} JP`,
        ],
      },
      {
        heading: '2. Matriks Program Tahunan (Distribusi TP & Alokasi JP)',
        table: {
          columns: ['No', 'Sem', 'Mata Pelajaran', 'Kode TP', 'Tujuan Pembelajaran / Pokok Materi', 'Minggu', 'JP', 'Status'],
          rows:
            filteredRows.length > 0
              ? filteredRows.map((r, idx) => [
                  String(idx + 1),
                  String(r.semester),
                  subjectMap.get(r.subjectId)?.name || r.subjectId,
                  tpMap.get(r.tpId)?.code || '-',
                  r.tpSummary,
                  String(r.estimatedWeeks),
                  String(r.estimatedHours),
                  r.status,
                ])
              : [['-', '-', '-', '-', 'Belum ada baris Prota pada filter ini', '-', '-', '-']],
        },
      },
    ],
    flatRows: filteredRows.map((r, idx) => ({
      No: idx + 1,
      Semester: r.semester,
      Mapel: subjectMap.get(r.subjectId)?.name || r.subjectId,
      Kode_TP: tpMap.get(r.tpId)?.code || '-',
      Ringkasan_TP: r.tpSummary,
      Minggu: r.estimatedWeeks,
      JP: r.estimatedHours,
      Status: r.status,
    })),
  };
}

export function buildPromesPrintPayload(ctx: PrintBuildContext): ExportPayload {
  const { schoolName, teacherName, className, yearName, semesterLabel, activeClass, activeYear } = getContextLabels(ctx);
  const subjectMap = new Map(ctx.workspace.subjects.map((s) => [s.id, s]));
  const filterSubId = ctx.subjectId && ctx.subjectId !== 'all' ? ctx.subjectId : null;
  const targetSubj = filterSubId ? subjectMap.get(filterSubId) : null;

  const filteredRows = ctx.workspace.semesterPlans.filter(
    (pm) => pm.semester === ctx.activeSemester && (!filterSubId || pm.subjectId === filterSubId)
  );

  const jpe = calculateEffectiveWeekAnalysis({
    academicYear: activeYear,
    classroom: activeClass,
    semester: ctx.activeSemester,
    calendarEvents: ctx.workspace.calendarEvents,
    subjects: ctx.workspace.subjects,
    annualPlans: ctx.workspace.annualPlans,
    semesterPlans: ctx.workspace.semesterPlans,
  });

  const totalJp = filteredRows.reduce((sum, r) => sum + (r.hoursAllocated || 0), 0);

  return {
    docKind: 'Promes',
    bookLabel: 'Buku Kerja 3 · Perencanaan Semester',
    title: 'Program Semester (Promes)',
    subtitle: `${targetSubj ? targetSubj.name : 'Semua Mata Pelajaran Guru Kelas'} · ${semesterLabel} · ${jpe.effectiveWeeks} Pekan Efektif`,
    subjectName: targetSubj ? targetSubj.name : 'Semua Mata Pelajaran (8 Mapel)',
    schoolName,
    teacherName,
    className,
    semesterLabel,
    yearName,
    version: 'v1',
    createdBy: teacherName,
    preferredOrientation: 'landscape',
    allowedFormats: ['PDF', 'DOCX', 'XLSX'],
    sections: [
      {
        heading: `1. Ringkasan Pekan Efektif & Beban Jam ${semesterLabel}`,
        paragraphs: [
          `Rentang Kalender: ${formatDateId(jpe.startDate)} s.d. ${formatDateId(jpe.endDate)} (${jpe.effectiveWeeks} Pekan Efektif).`,
          `Total Alokasi Terjadwal: ${totalJp} JP dari ${filteredRows.length} agenda/TP pembelajaran.`,
        ],
      },
      {
        heading: `2. Distribusi Mingguan ${semesterLabel}`,
        table: {
          columns: ['No', 'Mata Pelajaran', 'Ringkasan TP / Agenda', 'Pekan Efektif', 'Rentang Tanggal', 'JP', 'Jenis', 'Status'],
          rows:
            filteredRows.length > 0
              ? filteredRows.map((pm, idx) => [
                  String(idx + 1),
                  subjectMap.get(pm.subjectId)?.name || pm.subjectId,
                  pm.tpSummary,
                  pm.weekRange,
                  pm.dateRange,
                  String(pm.hoursAllocated),
                  pm.markerType,
                  pm.status,
                ])
              : [['-', '-', 'Belum ada baris Promes pada filter ini', '-', '-', '-', '-', '-']],
        },
      },
    ],
    flatRows: filteredRows.map((pm, idx) => ({
      No: idx + 1,
      Semester: ctx.activeSemester,
      Mapel: subjectMap.get(pm.subjectId)?.name || pm.subjectId,
      TP_Agenda: pm.tpSummary,
      Pekan: pm.weekRange,
      Tanggal: pm.dateRange,
      JP: pm.hoursAllocated,
      Jenis: pm.markerType,
      Status: pm.status,
    })),
  };
}

export function buildAtpPrintPayload(ctx: PrintBuildContext): ExportPayload {
  const { schoolName, teacherName, className, yearName, semesterLabel } = getContextLabels(ctx);
  const subjectMap = new Map(ctx.workspace.subjects.map((s) => [s.id, s]));
  const tpMap = new Map(ctx.workspace.learningObjectives.map((t) => [t.id, t]));
  const filterSubId = ctx.subjectId && ctx.subjectId !== 'all' ? ctx.subjectId : null;
  const targetSubj = filterSubId ? subjectMap.get(filterSubId) : null;

  const rows = ctx.workspace.learningSequences
    .filter((a) => (!filterSubId || a.subjectId === filterSubId) && a.semester === ctx.activeSemester)
    .sort((a, b) => a.subjectId.localeCompare(b.subjectId) || a.orderIndex - b.orderIndex);

  return {
    docKind: 'ATP',
    bookLabel: 'Buku Kerja 2 · Kurikulum',
    title: 'Alur Tujuan Pembelajaran (ATP)',
    subtitle: `${targetSubj ? targetSubj.name : 'Semua Mata Pelajaran Kelas V'} · Fase C · ${semesterLabel}`,
    subjectName: targetSubj ? targetSubj.name : 'Semua Mata Pelajaran (8 Mapel)',
    schoolName,
    teacherName,
    className,
    semesterLabel,
    yearName,
    version: 'v1',
    createdBy: teacherName,
    preferredOrientation: 'landscape',
    allowedFormats: ['PDF', 'DOCX', 'XLSX'],
    sections: [
      {
        heading: `Daftar Urutan Alur Tujuan Pembelajaran (${semesterLabel})`,
        table: {
          columns: ['Urut', 'Mapel', 'Kode TP', 'Rumusan Tujuan Pembelajaran (TP)', 'Prasyarat', 'JP', 'Status'],
          rows:
            rows.length > 0
              ? rows.map((a) => {
                  const tp = tpMap.get(a.tpId);
                  return [
                    String(a.orderIndex),
                    subjectMap.get(a.subjectId)?.name || a.subjectId,
                    tp?.code || a.tpId,
                    tp?.statement || '-',
                    a.prerequisiteTpCode || '-',
                    `${a.allocatedHours} JP`,
                    a.status,
                  ];
                })
              : [['-', '-', '-', 'Belum ada data ATP pada filter ini', '-', '-', '-']],
        },
      },
    ],
    flatRows: rows.map((a) => {
      const tp = tpMap.get(a.tpId);
      return {
        Urutan: a.orderIndex,
        Semester: a.semester,
        Mapel: subjectMap.get(a.subjectId)?.name || a.subjectId,
        Kode_TP: tp?.code || a.tpId,
        Rumusan_TP: tp?.statement || '-',
        Prasyarat: a.prerequisiteTpCode || '-',
        Alokasi_JP: a.allocatedHours,
        Status: a.status,
      };
    }),
  };
}

export function buildBukuKerjaPayload(bookNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7, ctx: PrintBuildContext): ExportPayload {
  const { school, teacher, activeClass, activeYear, schoolName, teacherName, teacherNipClean, className, yearName, semesterLabel } =
    getContextLabels(ctx);
  const subjectMap = new Map(ctx.workspace.subjects.map((s) => [s.id, s]));
  const tpMap = new Map(ctx.workspace.learningObjectives.map((t) => [t.id, t]));
  const stuMap = new Map(ctx.workspace.students.map((s) => [s.id, s]));
  const activeStudents = ctx.workspace.students.filter((s) => s.status === 'aktif');

  if (bookNumber === 1) {
    const sem1Events = ctx.workspace.calendarEvents.filter((e) => e.semester === 1);
    const sem2Events = ctx.workspace.calendarEvents.filter((e) => e.semester === 2);
    const jpe1 = calculateEffectiveWeekAnalysis({
      academicYear: activeYear,
      classroom: activeClass,
      semester: 1,
      calendarEvents: ctx.workspace.calendarEvents,
      subjects: ctx.workspace.subjects,
      annualPlans: ctx.workspace.annualPlans,
      semesterPlans: ctx.workspace.semesterPlans,
    });
    const jpe2 = calculateEffectiveWeekAnalysis({
      academicYear: activeYear,
      classroom: activeClass,
      semester: 2,
      calendarEvents: ctx.workspace.calendarEvents,
      subjects: ctx.workspace.subjects,
      annualPlans: ctx.workspace.annualPlans,
      semesterPlans: ctx.workspace.semesterPlans,
    });
    const schedSection = buildScheduleMatrixSection(ctx.workspace.schedules);
    schedSection.heading = '4. Matriks Jadwal Pelajaran Mingguan Kelas V';

    return {
      docKind: 'Buku_Kerja_1',
      bookLabel: 'Buku Kerja 1',
      title: 'Administrasi Umum, Kalender, Pekan Efektif & Jadwal',
      subtitle: 'Data Dasar Satuan Pendidikan, Kalender Pendidikan, Pekan Efektif, Jadwal Pelajaran & Pembagian Tugas',
      subjectName: 'Administrasi Umum Guru Kelas',
      schoolName,
      teacherName,
      className,
      semesterLabel: 'Semester 1 & 2 (Ganjil & Genap)',
      yearName,
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX'],
      sections: [
        {
          heading: '1. Profil Satuan Pendidikan, Kepala Sekolah & Guru Kelas',
          paragraphs: [
            `Satuan Pendidikan: ${schoolName} (NPSN: ${school?.npsn || '-'})`,
            `Alamat: ${school?.address || ''}, ${school?.village || ''}, Kec. ${school?.district || ''}, ${school?.regency || ''}, ${school?.province || ''}`,
            `Kepala Sekolah: ${school?.principalName || '-'} (NIP. ${school?.principalNip || '-'})`,
            `Guru / Wali Kelas: ${teacherName}${teacherNipClean ? ` (NIP. ${teacherNipClean})` : ''} · Rombel ${activeClass?.rombelName || 'V-A'} (${activeStudents.length} murid aktif)`,
          ],
        },
        {
          heading: '2. Analisis Pekan Efektif Semester 1 & Semester 2',
          table: {
            columns: ['Semester', 'Rentang Kalender', 'Minggu Kalender', 'Tidak Efektif', 'Pekan Efektif (JPE)', 'Estimasi Hari Efektif'],
            rows: [
              [
                'Semester 1 (Ganjil)',
                `${formatDateId(jpe1.startDate)} s.d. ${formatDateId(jpe1.endDate)}`,
                String(jpe1.totalCalendarWeeks),
                String(jpe1.totalNonEffectiveWeeks),
                `${jpe1.effectiveWeeks} Pekan`,
                `${jpe1.estimatedEffectiveDays} Hari`,
              ],
              [
                'Semester 2 (Genap)',
                `${formatDateId(jpe2.startDate)} s.d. ${formatDateId(jpe2.endDate)}`,
                String(jpe2.totalCalendarWeeks),
                String(jpe2.totalNonEffectiveWeeks),
                `${jpe2.effectiveWeeks} Pekan`,
                `${jpe2.estimatedEffectiveDays} Hari`,
              ],
            ],
          },
        },
        {
          heading: '3. Agenda Kalender Pendidikan Semester 1 & 2',
          table: {
            columns: ['Sem', 'Tanggal', 'Agenda / Kegiatan', 'Jenis Hari', 'Sumber Data'],
            rows: [...sem1Events, ...sem2Events].map((ev) => [
              String(ev.semester),
              `${formatDateId(ev.date)}${ev.endDate && ev.endDate !== ev.date ? ` s.d. ${formatDateId(ev.endDate)}` : ''}`,
              ev.title,
              ev.dayType.replace(/_/g, ' '),
              ev.sourceOrigin,
            ]),
          },
        },
        schedSection,
        {
          heading: '5. Pembagian Tugas Wali Kelas & Kegiatan Rutin Sekolah',
          table: {
            columns: ['Nama Tugas', 'Kategori', 'Jadwal', 'Rujukan / SK', 'Status'],
            rows:
              ctx.workspace.classDuties.length > 0
                ? ctx.workspace.classDuties.map((d) => [
                    d.title,
                    d.category,
                    d.scheduleText || '-',
                    d.documentRef || '-',
                    d.isActive ? 'Aktif' : 'Diarsipkan',
                  ])
                : [['-', '-', 'Belum ada tugas tercatat', '-', '-']],
          },
        },
      ],
    };
  }

  if (bookNumber === 2) {
    const kspRefs = ctx.workspace.curriculumRefs.filter((c) => c.docType === 'KSP');
    const cpRefs = ctx.workspace.curriculumRefs.filter((c) => c.docType === 'CP');
    return {
      docKind: 'Buku_Kerja_2',
      bookLabel: 'Buku Kerja 2',
      title: 'Kurikulum: KSP, CP Fase C, Analisis CP, TP & ATP',
      subtitle: 'Perangkat Kurikulum Satuan Pendidikan, Capaian Pembelajaran, Tujuan Pembelajaran & Alur Tujuan Pembelajaran',
      subjectName: '8 Mata Pelajaran Kelas V',
      schoolName,
      teacherName,
      className,
      semesterLabel,
      yearName,
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX'],
      sections: [
        {
          heading: '1. Kurikulum Satuan Pendidikan (KSP) & Struktur Mata Pelajaran Kelas V',
          paragraphs: kspRefs.map((k) => `${k.title} (${k.sourceDoc}, ${k.version}): ${k.summaryVision || k.statementText}`),
          table: {
            columns: ['Kode', 'Mata Pelajaran', 'Fase', 'JP/Minggu', 'Kategori', 'Pengampu'],
            rows: ctx.workspace.subjects.map((s) => [
              s.code,
              s.name,
              s.phase,
              `${s.weeklyHours} JP`,
              s.category,
              s.teacherName || teacherName,
            ]),
          },
        },
        {
          heading: '2. Capaian Pembelajaran (CP) Fase C & Analisis CP',
          table: {
            columns: ['Mapel', 'Elemen', 'Capaian Pembelajaran / Kompetensi', 'Ruang Lingkup & Konteks'],
            rows:
              ctx.workspace.cpAnalyses.length > 0
                ? ctx.workspace.cpAnalyses.map((ca) => [
                    subjectMap.get(ca.subjectId)?.name || ca.subjectId,
                    ca.element,
                    ca.competency,
                    `${ca.contentConcept} (${ca.learningContext})`,
                  ])
                : cpRefs.map((cp) => [
                    cp.subjectName,
                    cp.element,
                    cp.statementText,
                    cp.competencyScope || cp.sourceDoc,
                  ]),
          },
        },
        {
          heading: '3. Tujuan Pembelajaran (TP) Khusus Target Kelas V',
          table: {
            columns: ['Sem', 'Kode TP', 'Mapel', 'Rumusan Tujuan Pembelajaran', 'Materi Pokok', 'JP'],
            rows: ctx.workspace.learningObjectives.map((tp) => [
              String(tp.semesterTarget),
              tp.code,
              subjectMap.get(tp.subjectId)?.name || tp.subjectId,
              tp.statement,
              tp.material,
              `${tp.estimatedHours} JP`,
            ]),
          },
        },
        {
          heading: `4. Alur Tujuan Pembelajaran (ATP) — ${semesterLabel}`,
          table: {
            columns: ['Urut', 'Mapel', 'Kode TP', 'Rumusan TP', 'Prasyarat', 'JP', 'Status'],
            rows: ctx.workspace.learningSequences
              .filter((a) => a.semester === ctx.activeSemester)
              .map((a) => {
                const tp = tpMap.get(a.tpId);
                return [
                  String(a.orderIndex),
                  subjectMap.get(a.subjectId)?.name || a.subjectId,
                  tp?.code || '-',
                  tp?.statement || '-',
                  a.prerequisiteTpCode || '-',
                  `${a.allocatedHours} JP`,
                  a.status,
                ];
              }),
          },
        },
      ],
    };
  }

  if (bookNumber === 3) {
    const protaPayload = buildProtaPrintPayload(ctx);
    const promesPayload = buildPromesPrintPayload(ctx);
    return {
      docKind: 'Buku_Kerja_3',
      bookLabel: 'Buku Kerja 3',
      title: 'Program Tahunan (Prota) & Program Semester (Promes)',
      subtitle: 'Perencanaan Alokasi Waktu Tahunan (Sem 1 & 2) serta Distribusi Mingguan Semester Aktif',
      subjectName: 'Semua Mata Pelajaran (8 Mapel)',
      schoolName,
      teacherName,
      className,
      semesterLabel,
      yearName,
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX'],
      sections: [
        ...protaPayload.sections.map((s, idx) => ({
          ...s,
          heading: `A.${idx + 1}. ${s.heading.replace(/^\d+\.\s*/, '')}`,
        })),
        ...promesPayload.sections.map((s, idx) => ({
          ...s,
          heading: `B.${idx + 1}. ${s.heading.replace(/^\d+\.\s*/, '')}`,
        })),
      ],
    };
  }

  if (bookNumber === 4) {
    return {
      docKind: 'Buku_Kerja_4',
      bookLabel: 'Buku Kerja 4',
      title: 'Modul Ajar, Bahan Ajar, LKPD & Jurnal Mengajar',
      subtitle: 'Perangkat Pelaksanaan Pembelajaran Mendalam, Media Pembelajaran & Catatan Realisasi Mengajar',
      subjectName: 'Pelaksanaan Pembelajaran Kelas V',
      schoolName,
      teacherName,
      className,
      semesterLabel,
      yearName,
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX'],
      sections: [
        {
          heading: '1. Daftar Modul Ajar Pembelajaran Mendalam',
          table: {
            columns: ['Sem', 'Mapel', 'Judul Modul Ajar', 'Pertemuan & Waktu', 'Topik & TP', 'Asesmen', 'Status'],
            rows:
              ctx.workspace.lessonPlans.length > 0
                ? ctx.workspace.lessonPlans.map((m) => [
                    String(m.semester),
                    subjectMap.get(m.subjectId)?.name || m.subjectId,
                    m.title,
                    `${m.meetingNumber} (${m.durationMinutes} mnt)`,
                    `${m.topic}\n(${tpMap.get(m.tpId)?.code || '-'})`,
                    `${m.assessmentPlan.type}: ${m.assessmentPlan.technique}`,
                    m.status,
                  ])
                : [['-', '-', 'Belum ada modul ajar tercatat', '-', '-', '-', '-']],
          },
        },
        {
          heading: '2. Daftar Bahan Ajar, LKPD & Media Pembelajaran',
          table: {
            columns: ['Jenis', 'Mapel', 'Judul Perangkat', 'Topik', 'Format & Sumber', 'Status'],
            rows:
              ctx.workspace.learningResources.length > 0
                ? ctx.workspace.learningResources.map((r) => [
                    r.resourceType.toUpperCase().replace('_', ' '),
                    subjectMap.get(r.subjectId)?.name || r.subjectId,
                    r.title,
                    r.topic || '-',
                    `${r.formatType} (${r.sourceOrigin})`,
                    r.status,
                  ])
                : [['-', '-', 'Belum ada bahan ajar / LKPD tercatat', '-', '-', '-']],
          },
        },
        {
          heading: '3. Jurnal Mengajar Harian Guru',
          table: {
            columns: ['Tanggal & Jam', 'Mapel', 'Materi', 'Kegiatan Terlaksana', 'Kendala & Tindak Lanjut'],
            rows:
              ctx.workspace.teachingJournals.length > 0
                ? ctx.workspace.teachingJournals.map((j) => [
                    `${formatDateId(j.date)}\n(${j.timeSlot})`,
                    subjectMap.get(j.subjectId)?.name || j.subjectId,
                    j.material,
                    j.activitiesRealized,
                    `${j.obstacles || '-'} | TL: ${j.followUp || '-'}`,
                  ])
                : [['-', '-', 'Belum ada jurnal mengajar tercatat', '-', '-']],
          },
        },
      ],
    };
  }

  if (bookNumber === 5) {
    const qList = ctx.workspace.questionItems.filter((q) => q.semester === ctx.activeSemester);
    return {
      docKind: 'Buku_Kerja_5',
      bookLabel: 'Buku Kerja 5',
      title: 'Asesmen, Bank Soal, Rubrik & Program Remedial',
      subtitle: 'Kisi-kisi Soal, Instrumen Penilaian Kinerja, Daftar Asesmen & Tindak Lanjut Remedial/Pengayaan',
      subjectName: 'Evaluasi & Penilaian Pembelajaran',
      schoolName,
      teacherName,
      className,
      semesterLabel,
      yearName,
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX'],
      sections: [
        {
          heading: '1. Daftar Rencana & Pelaksanaan Asesmen Kelas V',
          table: {
            columns: ['Tanggal', 'Mapel', 'Nama Asesmen', 'Jenis & Metode', 'Teknik & Instrumen', 'Tahap'],
            rows:
              ctx.workspace.assessments.length > 0
                ? ctx.workspace.assessments.map((a) => [
                    formatDateId(a.date),
                    subjectMap.get(a.subjectId)?.name || a.subjectId,
                    a.name,
                    `${a.assessmentType} (${a.method})`,
                    `${a.technique}: ${a.instrumentSummary}`,
                    a.stageStatus.replace(/_/g, ' '),
                  ])
                : [['-', '-', 'Belum ada asesmen tercatat', '-', '-', '-']],
          },
        },
        {
          heading: `2. Kisi-kisi & Bank Soal (${semesterLabel})`,
          table: {
            columns: ['No', 'Mapel', 'TP & Materi', 'Indikator & Level', 'Ringkasan Soal', 'Kunci & Skor'],
            rows:
              qList.length > 0
                ? qList.map((q, idx) => [
                    String(idx + 1),
                    subjectMap.get(q.subjectId)?.name || q.subjectId,
                    `${tpMap.get(q.tpId)?.code || q.tpId}\n${q.material}`,
                    `${q.indicator}\n(${q.cognitiveLevel} · ${q.questionType})`,
                    q.promptText,
                    `${q.answerKey} (Skor ${q.maxScore})`,
                  ])
                : [['-', '-', '-', '-', 'Belum ada butir soal pada semester ini', '-']],
          },
        },
        {
          heading: '3. Rekap Rubrik Penilaian Kinerja & Produk',
          table: {
            columns: ['Mapel', 'Nama Rubrik', 'Bentuk & Jenis', 'Aspek Kriteria Utama', 'Status'],
            rows: ctx.workspace.rubrics.map((r) => [
              subjectMap.get(r.subjectId)?.name || r.subjectId,
              r.name,
              `${r.performanceForm} (${r.rubricType})`,
              r.criteria.map((c) => `${c.aspect}${r.useWeights ? ` ${c.weightPercent}%` : ''}`).join(', '),
              r.status,
            ]),
          },
        },
        {
          heading: '4. Rencana Tindak Lanjut Remedial & Pengayaan',
          table: {
            columns: ['Tanggal', 'Nama Murid', 'Jenis', 'Materi', 'Strategi & Metode', 'Skor Awal/Akhir', 'Status'],
            rows:
              ctx.workspace.remedialPlans.length > 0
                ? ctx.workspace.remedialPlans.map((rm) => [
                    formatDateId(rm.planDate),
                    rm.studentName,
                    rm.planType,
                    rm.material,
                    `${rm.strategy}: ${rm.method}`,
                    `${rm.initialScore ?? '-'} → ${rm.followUpScore ?? '-'}`,
                    rm.status,
                  ])
                : [['-', '-', '-', 'Belum ada agenda remedial/pengayaan tercatat', '-', '-', '-']],
          },
        },
      ],
    };
  }

  if (bookNumber === 6) {
    const layout = ctx.workspace.seatingLayouts[0];
    return {
      docKind: 'Buku_Kerja_6',
      bookLabel: 'Buku Kerja 6',
      title: 'Administrasi Wali Kelas, Presensi & Buku Penghubung',
      subtitle: 'Daftar Peserta Didik, Rekap Kehadiran, Denah Kelas, Catatan Perkembangan & Komunikasi Wali Murid',
      subjectName: 'Administrasi Wali Kelas V',
      schoolName,
      teacherName,
      className,
      semesterLabel,
      yearName,
      version: 'v1',
      createdBy: teacherName,
      preferredOrientation: 'landscape',
      allowedFormats: ['PDF', 'DOCX'],
      sections: [
        {
          heading: '1. Daftar Murid Aktif & Rekap Kehadiran',
          table: {
            columns: ['ID', 'Nama Lengkap Murid', 'L/P', 'NIS', 'Hadir', 'Sakit', 'Izin', 'Alpa'],
            rows: activeStudents.map((st) => {
              const recs = ctx.workspace.attendanceRecords.filter((r) => r.studentId === st.id);
              return [
                st.internalCode,
                st.fullName,
                st.gender || '-',
                st.nis || '-',
                String(recs.filter((r) => r.status === 'Hadir').length),
                String(recs.filter((r) => r.status === 'Sakit').length),
                String(recs.filter((r) => r.status === 'Izin').length),
                String(recs.filter((r) => r.status === 'Tanpa Keterangan').length),
              ];
            }),
          },
        },
        {
          heading: '2. Informasi Denah Tempat Duduk & Kebiasaan Positif Kelas',
          paragraphs: [
            layout
              ? `Denah aktif: ${layout.title} (${layout.deskColumns} meja × ${layout.deskRows} baris, posisi meja guru: ${layout.teacherDeskPosition.replace(/_/g, ' ')}).`
              : 'Denah kelas belum disimpan.',
          ],
          table: {
            columns: ['Tanggal', 'Kategori Pembiasaan', 'Kegiatan', 'Pelaksanaan', 'Refleksi'],
            rows:
              ctx.workspace.classHabits.length > 0
                ? ctx.workspace.classHabits.map((h) => [
                    formatDateId(h.date),
                    h.category,
                    h.activity,
                    h.executionNote,
                    h.reflection || '-',
                  ])
                : [['-', '-', 'Belum ada catatan pembiasaan tercatat', '-', '-']],
          },
        },
        {
          heading: '3. Catatan Perkembangan Murid & Buku Penghubung Orang Tua',
          table: {
            columns: ['Tanggal', 'Nama Murid', 'Kategori / Topik', 'Pengamatan Faktual / Ringkasan', 'Tindak Lanjut & Status'],
            rows: [
              ...ctx.workspace.studentNotes.map((n) => [
                formatDateId(n.date),
                stuMap.get(n.studentId)?.fullName || n.studentId,
                `Catatan: ${n.category}`,
                n.factualObservation,
                `${n.teacherAction} (${n.status})`,
              ]),
              ...ctx.workspace.parentContacts.map((c) => [
                formatDateId(c.date),
                stuMap.get(c.studentId)?.fullName || c.studentId,
                `Penghubung: ${c.topic}`,
                `${c.factualSummary} (${c.channel})`,
                `${c.followUp} (${c.status.replace(/_/g, ' ')})`,
              ]),
            ],
          },
        },
      ],
    };
  }

  // Buku Kerja 7
  const mergedSup = [1, 2, 3, 4, 5, 6, 7].map((num) => {
    const found = ctx.workspace.supervisionRecords.find(
      (r) => r.semester === ctx.activeSemester && r.bookNumber === num
    );
    return {
      bookNumber: num,
      bookTitle: found?.bookTitle || `Buku Kerja ${num}`,
      status: found?.status || 'Belum Diperiksa',
      date: found?.supervisionDate ? formatDateId(found.supervisionDate) : '-',
      notes: found?.notes || '-',
    };
  });

  return {
    docKind: 'Buku_Kerja_7',
    bookLabel: 'Buku Kerja 7',
    title: 'Kokurikuler, Pelaporan Capaian, Refleksi & Supervisi',
    subtitle: 'Program Kokurikuler, Rekap Deskripsi Hasil Belajar, Refleksi Profesional Guru & Supervisi Kepala Sekolah',
    subjectName: 'Kokurikuler, Pelaporan & Pengawasan',
    schoolName,
    teacherName,
    className,
    semesterLabel,
    yearName,
    version: 'v1',
    createdBy: teacherName,
    preferredOrientation: 'landscape',
    allowedFormats: ['PDF', 'DOCX'],
    sections: [
      {
        heading: '1. Program & Pelaksanaan Kegiatan Kokurikuler',
        table: {
          columns: ['Nama Program', 'Tema & Dimensi', 'Lintas Mapel', 'Jadwal', 'Penanggung Jawab', 'Status'],
          rows:
            ctx.workspace.cocurricularPrograms.length > 0
              ? ctx.workspace.cocurricularPrograms.map((p) => [
                  p.name,
                  `${p.theme} (${p.targetDimensions})`,
                  p.crossSubjects,
                  p.scheduleText,
                  p.picName,
                  p.status,
                ])
              : [['-', '-', 'Belum ada program kokurikuler', '-', '-', '-']],
        },
      },
      {
        heading: '2. Rekap Deskripsi Capaian Belajar Tervalidasi',
        table: {
          columns: ['Nama Murid', 'Mata Pelajaran', 'Nilai / Predikat', 'Ringkasan Deskripsi Capaian', 'Status'],
          rows:
            ctx.workspace.reportDescriptions.filter((r) => r.semester === ctx.activeSemester).length > 0
              ? ctx.workspace.reportDescriptions
                  .filter((r) => r.semester === ctx.activeSemester)
                  .slice(0, 40)
                  .map((r) => [
                    stuMap.get(r.studentId)?.fullName || r.studentId,
                    subjectMap.get(r.subjectId)?.name || r.subjectId,
                    r.finalScoreDisplay,
                    r.descriptionText,
                    r.teacherApproved ? 'Disetujui Guru' : r.status,
                  ])
              : [['-', '-', '-', 'Belum ada narasi deskripsi capaian untuk semester ini', '-']],
        },
      },
      {
        heading: '3. Refleksi Profesional Guru',
        table: {
          columns: ['Tanggal', 'Lingkup', 'Mapel', 'Hal yang Berjalan Baik', 'Rencana Perbaikan'],
          rows:
            ctx.workspace.teacherReflections.length > 0
              ? ctx.workspace.teacherReflections.map((r) => [
                  formatDateId(r.date),
                  r.scopeType,
                  subjectMap.get(r.subjectId)?.name || 'Umum',
                  r.whatWorked,
                  r.nextChanges,
                ])
              : [['-', '-', '-', 'Belum ada refleksi guru tercatat', '-']],
        },
      },
      {
        heading: `4. Rekap Supervisi Kepala Sekolah (${semesterLabel})`,
        table: {
          columns: ['Buku', 'Komponen Administrasi', 'Status Supervisi', 'Tanggal', 'Catatan Supervisor'],
          rows: mergedSup.map((s) => [`Buku ${s.bookNumber}`, s.bookTitle, s.status, s.date, s.notes]),
        },
      },
    ],
  };
}

export function buildAnnualBundlePayload(ctx: PrintBuildContext): ExportPayload {
  const { school, activeClass, schoolName, teacherName, teacherNipClean, className, yearName, semesterLabel } =
    getContextLabels(ctx);
  const subjectMap = new Map(ctx.workspace.subjects.map((s) => [s.id, s]));
  const activeStudents = ctx.workspace.students.filter((s) => s.status === 'aktif');
  const mergedSup = [1, 2, 3, 4, 5, 6, 7].map((num) => {
    const found = ctx.workspace.supervisionRecords.find(
      (r) => r.semester === ctx.activeSemester && r.bookNumber === num
    );
    return {
      bookNumber: num,
      bookTitle: found?.bookTitle || `Buku Kerja ${num}`,
      status: found?.status || 'Belum Diperiksa',
      supervisionDate: found?.supervisionDate || '',
      notes: found?.notes || '',
    };
  });

  return {
    docKind: 'Bundel_Buku_Kerja_1_7',
    bookLabel: 'Bundel Lengkap Buku Kerja 1–7',
    title: 'Bundel Arsip Administrasi Guru Kelas (Buku Kerja 1–7)',
    subtitle: `${schoolName} · ${className} · ${semesterLabel}`,
    subjectName: 'Kompilasi Lengkap Buku Kerja 1–7',
    schoolName,
    teacherName,
    className,
    semesterLabel,
    yearName,
    version: 'Lengkap',
    createdBy: teacherName,
    preferredOrientation: 'landscape',
    allowedFormats: ['PDF', 'DOCX'],
    sections: [
      {
        heading: 'Identitas Dokumen & Daftar Isi Buku Kerja 1–7',
        paragraphs: [
          `Satuan Pendidikan: ${schoolName} (${school?.address || ''}, ${school?.district || ''}, ${school?.regency || ''})`,
          `Kepala Sekolah: ${school?.principalName || 'YAYUK LESTARI, S.Pd'} (NIP. ${school?.principalNip || '19800330 200901 2 006'})`,
          `Wali Kelas V: ${teacherName}${teacherNipClean ? ` (NIP. ${teacherNipClean})` : ''}`,
          `Cakupan Bundel: Buku 1 (Data Dasar, Kaldik, Pekan Efektif & Jadwal) · Buku 2 (KSP, CP, TP & ATP) · Buku 3 (Prota & Promes) · Buku 4 (Modul Ajar, LKPD & Jurnal) · Buku 5 (Asesmen, Bank Soal & Rubrik) · Buku 6 (Wali Kelas & Presensi) · Buku 7 (Kokurikuler, Pelaporan & Supervisi).`,
        ],
      },
      {
        heading: 'Buku Kerja 1 & 3 · Struktur Mata Pelajaran, TP, Prota & Promes Kelas V',
        table: {
          columns: ['Kode', 'Mata Pelajaran', 'JP/Mgg', 'Jml TP Aktif', 'Prota', 'Promes'],
          rows: ctx.workspace.subjects.map((sub) => [
            sub.code,
            sub.name,
            String(sub.weeklyHours),
            String(ctx.workspace.learningObjectives.filter((t) => t.subjectId === sub.id).length),
            String(ctx.workspace.annualPlans.filter((p) => p.subjectId === sub.id).length),
            String(ctx.workspace.semesterPlans.filter((p) => p.subjectId === sub.id && p.semester === ctx.activeSemester).length),
          ]),
        },
      },
      {
        heading: 'Buku Kerja 4 · Daftar Modul Ajar & Bahan Ajar / LKPD',
        table: {
          columns: ['Mapel', 'Judul Modul Ajar', 'Pertemuan', 'Durasi', 'Status'],
          rows:
            ctx.workspace.lessonPlans.length > 0
              ? ctx.workspace.lessonPlans.map((m) => [
                  subjectMap.get(m.subjectId)?.name || '-',
                  m.title,
                  m.meetingNumber,
                  `${m.durationMinutes} mnt`,
                  m.status,
                ])
              : [['-', 'Belum ada modul ajar tercatat', '-', '-', '-']],
        },
      },
      {
        heading: 'Buku Kerja 6 · Daftar Murid Aktif & Rekap Kehadiran',
        table: {
          columns: ['Kode', 'Nama Peserta Didik', 'L/P', 'Hadir', 'Sakit', 'Izin', 'Alpa'],
          rows: activeStudents.map((st) => {
            const recs = ctx.workspace.attendanceRecords.filter((r) => r.studentId === st.id);
            return [
              st.internalCode,
              st.fullName,
              st.gender || '-',
              String(recs.filter((r) => r.status === 'Hadir').length),
              String(recs.filter((r) => r.status === 'Sakit').length),
              String(recs.filter((r) => r.status === 'Izin').length),
              String(recs.filter((r) => r.status === 'Tanpa Keterangan').length),
            ];
          }),
        },
      },
      {
        heading: 'Buku Kerja 1, 4 & 7 · Ringkasan Jadwal, Jurnal Mengajar & Kokurikuler',
        paragraphs: [
          `Rombel Aktif: ${activeClass?.rombelName || 'V-A'} · Total slot jadwal pelajaran aktif: ${ctx.workspace.schedules.length} blok mingguan.`,
          `Total entri jurnal mengajar harian: ${ctx.workspace.teachingJournals.length} pertemuan.`,
          `Program Kokurikuler aktif: ${ctx.workspace.cocurricularPrograms.map((c) => c.name).join(', ') || '-'}.`,
        ],
      },
      {
        heading: `Buku Kerja 7 · Rekap Supervisi Kepala Sekolah (${semesterLabel})`,
        table: {
          columns: ['Buku', 'Komponen Administrasi', 'Status Supervisi', 'Tanggal', 'Catatan Supervisor'],
          rows: mergedSup.map((sup) => [
            `Buku ${sup.bookNumber}`,
            sup.bookTitle,
            sup.status,
            sup.supervisionDate ? formatDateId(sup.supervisionDate) : '-',
            sup.notes || '-',
          ]),
        },
      },
    ],
  };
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

export function buildMonthlyBlankAttendancePayload(
  ctx: PrintBuildContext & { monthStr: string }
): ExportPayload {
  const { activeClass, schoolName, teacherName, className, yearName, semesterLabel } =
    getContextLabels(ctx);

  const match = /^(\d{4})-(\d{2})$/.exec((ctx.monthStr || '').trim());
  const now = new Date();
  const yearNum = match ? Number(match[1]) : now.getFullYear();
  const monthNum = match ? Math.min(12, Math.max(1, Number(match[2]))) : now.getMonth() + 1;
  const paddedMonth = String(monthNum).padStart(2, '0');
  const ymPrefix = `${yearNum}-${paddedMonth}`;
  const monthLabel = `${MONTH_NAMES_ID[monthNum - 1]} ${yearNum}`;
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const learningDays = activeClass?.learningDaysPerWeek ?? 5;

  const monthStartIso = `${ymPrefix}-01`;
  const monthEndIso = `${ymPrefix}-${String(daysInMonth).padStart(2, '0')}`;
  const eventsThisMonth = ctx.workspace.calendarEvents.filter((ev) => {
    const start = ev.date;
    const end = ev.endDate || ev.date;
    return start <= monthEndIso && end >= monthStartIso;
  });

  const nonEffectiveDates = new Map<string, string>();
  for (const ev of eventsThisMonth) {
    const isHoliday =
      ev.dayType === 'libur' ||
      ev.category === 'libur_nasional' ||
      ev.category === 'libur_sekolah' ||
      /libur|cuti/i.test(`${ev.category} ${ev.title}`);
    if (isHoliday) {
      const start = ev.date;
      const end = ev.endDate || ev.date;
      for (let d = 1; d <= daysInMonth; d++) {
        const dateIso = `${ymPrefix}-${String(d).padStart(2, '0')}`;
        if (dateIso >= start && dateIso <= end) {
          nonEffectiveDates.set(dateIso, ev.title);
        }
      }
    }
  }

  let effectiveSchoolDays = 0;
  const dayColumns: string[] = [];
  const dayNonEffective: boolean[] = [];

  for (let d = 1; d <= daysInMonth; d++) {
    const dayStr = String(d).padStart(2, '0');
    const dateIso = `${ymPrefix}-${dayStr}`;
    const weekday = new Date(yearNum, monthNum - 1, d).getDay(); // 0 = Minggu, 6 = Sabtu
    const isWeekend = weekday === 0 || (learningDays <= 5 && weekday === 6);
    const isCalendarHoliday = nonEffectiveDates.has(dateIso);
    const isOff = isWeekend || isCalendarHoliday;
    if (!isOff) effectiveSchoolDays++;
    dayColumns.push(String(d));
    dayNonEffective.push(isOff);
  }

  const activeStudents = [...ctx.workspace.students]
    .filter((s) => s.status === 'aktif')
    .sort((a, b) => a.internalCode.localeCompare(b.internalCode, 'id'));

  const columns = ['No', 'Kode', 'Nama Murid', 'L/P', ...dayColumns, 'S', 'I', 'A'];
  const rows =
    activeStudents.length > 0
      ? activeStudents.map((st, idx) => [
          String(idx + 1),
          st.internalCode,
          st.fullName,
          st.gender || '-',
          ...dayNonEffective.map((isOff) => (isOff ? '×' : '')),
          '',
          '',
          '',
        ])
      : [['-', '-', 'Belum ada murid aktif terdaftar', '-', ...dayNonEffective.map(() => ''), '', '', '']];

  const eventNotes =
    eventsThisMonth.length > 0
      ? eventsThisMonth.map((ev) => `${formatDateId(ev.date)}: ${ev.title} (${ev.category})`).join(' · ')
      : 'Tidak ada catatan hari libur khusus pada kalender bulan ini.';

  return {
    docKind: 'Blanko_Presensi_Bulanan',
    bookLabel: 'Buku Kerja 6 · Blanko Presensi Bulanan',
    title: `Daftar Hadir Peserta Didik Bulan ${monthLabel}`,
    subtitle: `${schoolName} · ${className} · ${effectiveSchoolDays} Hari Belajar Efektif (${learningDays} Hari Kerja/Mgg)`,
    schoolName,
    teacherName,
    className,
    semesterLabel,
    yearName,
    version: ymPrefix,
    createdBy: teacherName,
    preferredOrientation: 'landscape',
    allowedFormats: ['PDF', 'DOCX', 'XLSX', 'CSV'],
    sections: [
      {
        heading: `Lembar Presensi Fisik Kelas ${activeClass?.rombelName || 'V-A'} — ${monthLabel}`,
        paragraphs: [
          `Keterangan Pengisian: (✓) Hadir · (S) Sakit · (I) Izin · (A) Tanpa Keterangan · (×) Akhir pekan / hari libur kalender.`,
          `Agenda Kalender Bulan ${monthLabel}: ${eventNotes}`,
        ],
        table: {
          columns,
          rows,
        },
      },
    ],
  };
}

