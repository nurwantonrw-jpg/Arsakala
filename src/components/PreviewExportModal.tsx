import { useEffect, useState } from 'react';
import { Download, FileSpreadsheet, FileText, Printer, X } from 'lucide-react';
import { useWorkspace } from '../context/WorkspaceContext';
import { CoverPageSheet } from './CoverPageSheet';
import { OfficialStampSeal } from './RealisticIcons';
import { SCHOOL_ASSETS, SchoolAssetImage } from './SchoolAssetImage';
import {
  buildSchoolLetterheadInfo,
  exportToCsv,
  exportToDocx,
  exportToPdf,
  exportToXlsx,
  resolveExportIdentity,
  type ExportOptions,
} from '../utils/exporters';
import { buildExportFilename, formatDateId } from '../utils/formatters';

export function PreviewExportModal() {
  const { previewPayload, closePreview, workspace, activeSemester, notifySave } = useWorkspace();
  const school = workspace?.schools[0];
  const teacher = workspace?.teachers[0];
  const activeClass = workspace?.classrooms[0];

  const [includeCover, setIncludeCover] = useState(true);
  const [includeLetterhead, setIncludeLetterhead] = useState(true);
  const [paperSize, setPaperSize] = useState<'A4' | 'F4'>(school?.defaultPaperSize || 'F4');
  const [orientation, setOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const [marginMm, setMarginMm] = useState<number>(school?.defaultMarginMm || 18);
  const [includePageNumbers, setIncludePageNumbers] = useState(true);
  const [includeSignatureBlock, setIncludeSignatureBlock] = useState(true);
  const [includeUploadedSignatures, setIncludeUploadedSignatures] = useState(true);
  const [exportStatus, setExportStatus] = useState<string>('');

  useEffect(() => {
    if (!previewPayload) return;
    setIncludeCover(previewPayload.includeCover !== false);
    setOrientation(previewPayload.preferredOrientation || 'portrait');
    setExportStatus('');
  }, [previewPayload]);

  useEffect(() => {
    if (school?.defaultPaperSize) {
      setPaperSize(school.defaultPaperSize);
    }
    if (typeof school?.defaultMarginMm === 'number') {
      setMarginMm(school.defaultMarginMm);
    }
  }, [school?.defaultPaperSize, school?.defaultMarginMm]);

  if (!previewPayload || !school) return null;

  const defaultClassLabel = activeClass
    ? `Kelas ${activeClass.gradeLevel} (${activeClass.rombelName} · ${activeClass.phase})`
    : 'Kelas V (V-A · Fase C)';
  const defaultSemesterLabel =
    activeSemester === 1 ? 'Semester 1 (Ganjil)' : 'Semester 2 (Genap)';

  const opts: ExportOptions = {
    includeCover,
    includeLetterhead,
    paperSize,
    orientation,
    marginMm,
    includePageNumbers,
    includeSignatureBlock,
    teacherName: teacher?.fullName || previewPayload.teacherName || previewPayload.createdBy,
    teacherNip: teacher?.nipNuptk || '',
    teacherSignatureLabel: teacher?.signatureLabel || `Guru Kelas ${activeClass?.gradeLevel || 'V'}`,
    className: previewPayload.className || defaultClassLabel,
    semesterLabel: previewPayload.semesterLabel || defaultSemesterLabel,
    bookLabel: previewPayload.bookLabel,
    includeUploadedSignatures,
    principalSignatureDataUrl: school.principalSignatureDataUrl,
    schoolStampDataUrl: school.schoolStampDataUrl,
    teacherSignatureDataUrl: teacher?.teacherSignatureDataUrl,
  };

  const identity = resolveExportIdentity(previewPayload, school, opts);
  const letterhead = buildSchoolLetterheadInfo(school);
  const guruDisplay = identity.teacherNipClean
    ? `${identity.teacherName} (NIP. ${identity.teacherNipClean})`
    : identity.teacherName;
  const kategoriOrMapel =
    [identity.bookLabel, identity.subjectLabel].filter(Boolean).join(' · ') ||
    previewPayload.docKind.replace(/_/g, ' ');

  const baseFile = buildExportFilename({
    yearName: previewPayload.yearName,
    docKind: previewPayload.docKind,
    subjectName: previewPayload.subjectName,
    version: previewPayload.version,
  });

  const handleExport = async (fmt: 'PDF' | 'DOCX' | 'XLSX' | 'CSV') => {
    setExportStatus(`Menyiapkan berkas ${fmt}...`);
    try {
      let file = '';
      if (fmt === 'PDF') file = await exportToPdf(previewPayload, school, opts);
      if (fmt === 'DOCX') file = await exportToDocx(previewPayload, school, opts);
      if (fmt === 'XLSX') file = exportToXlsx(previewPayload);
      if (fmt === 'CSV') file = exportToCsv(previewPayload);
      setExportStatus(`Berhasil mengunduh: ${file}`);
      notifySave('saved', `Ekspor ${fmt} selesai`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengekspor dokumen.';
      setExportStatus(`Gagal: ${msg}`);
    }
  };

  const sheetMaxWidth =
    orientation === 'landscape' ? '960px' : paperSize === 'F4' ? '740px' : '720px';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="preview-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="no-print flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 id="preview-title" className="text-lg font-bold text-slate-900 dark:text-slate-50">
              Pratinjau & Ekspor Dokumen
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
              Nama file otomatis: {baseFile}
            </p>
          </div>
          <button
            type="button"
            onClick={closePreview}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label="Tutup pratinjau"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Pengaturan Ekspor */}
          <aside className="no-print space-y-4 overflow-y-auto border-b border-slate-200 bg-slate-50 p-5 lg:col-span-4 lg:border-r lg:border-b-0 dark:border-slate-800 dark:bg-slate-950/60">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Pengaturan Tata Letak</h3>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeCover}
                onChange={(e) => setIncludeCover(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-800"
              />
              Sertakan halaman sampul (cover)
            </label>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeLetterhead}
                onChange={(e) => setIncludeLetterhead(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-800"
              />
              Sertakan kop surat sekolah (halaman isi)
            </label>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includePageNumbers}
                onChange={(e) => setIncludePageNumbers(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-800"
              />
              Nomor halaman otomatis
            </label>

            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300">
              <input
                type="checkbox"
                checked={includeSignatureBlock}
                onChange={(e) => setIncludeSignatureBlock(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-800"
              />
              Blok tanda tangan Kepala Sekolah &amp; Guru
            </label>

            {includeSignatureBlock && (
              <label className="flex items-center gap-2.5 pl-6 text-xs text-slate-600 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={includeUploadedSignatures}
                  onChange={(e) => setIncludeUploadedSignatures(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-blue-800"
                />
                Sertakan TTD &amp; stempel yang diunggah
              </label>
            )}

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Ukuran Kertas
                </label>
                <select
                  value={paperSize}
                  onChange={(e) => setPaperSize(e.target.value as 'A4' | 'F4')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="F4">F4 (215 × 330 mm)</option>
                  <option value="A4">A4 (210 × 297 mm)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                  Orientasi
                </label>
                <select
                  value={orientation}
                  onChange={(e) => setOrientation(e.target.value as 'portrait' | 'landscape')}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                >
                  <option value="portrait">Potret (Portrait)</option>
                  <option value="landscape">Lanskap (Landscape)</option>
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
                Margin Halaman (mm): <span className="font-mono-tabular">{marginMm} mm</span>
              </label>
              <input
                type="range"
                min={12}
                max={30}
                value={marginMm}
                onChange={(e) => setMarginMm(Number(e.target.value))}
                className="w-full"
              />
            </div>

            <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
              <h4 className="mb-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100">Unduh &amp; Cetak Dokumen</h4>
              <div className="grid grid-cols-1 gap-2">
                {previewPayload.allowedFormats.includes('PDF') && (
                  <button
                    type="button"
                    onClick={() => handleExport('PDF')}
                    className="btn-brand inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2.5 text-sm font-medium whitespace-nowrap"
                  >
                    <Download className="h-4 w-4" /> Unduh PDF
                  </button>
                )}
                {previewPayload.allowedFormats.includes('DOCX') && (
                  <button
                    type="button"
                    onClick={() => handleExport('DOCX')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap"
                  >
                    <FileText className="h-4 w-4" /> Unduh DOCX (Word)
                  </button>
                )}
                {previewPayload.allowedFormats.includes('XLSX') && (
                  <button
                    type="button"
                    onClick={() => handleExport('XLSX')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-4 w-4" /> Unduh XLSX (Excel)
                  </button>
                )}
                {previewPayload.allowedFormats.includes('CSV') && (
                  <button
                    type="button"
                    onClick={() => handleExport('CSV')}
                    className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 whitespace-nowrap"
                  >
                    <FileSpreadsheet className="h-4 w-4" /> Unduh CSV
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  <Printer className="h-4 w-4" /> Cetak Langsung
                </button>
              </div>
              {exportStatus && (
                <p className="mt-3 text-xs text-slate-600 dark:text-slate-300">{exportStatus}</p>
              )}
              <p className="mt-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
                Sampul bersih tanpa logo SD/Pemda. Identitas guru (tanpa NUPTK), kelas, semester, tahun ajaran, dan sekolah tercantum rapi di setiap dokumen.
              </p>
            </div>
          </aside>

          {/* Kanvas Pratinjau Kertas F4 / A4 Realistis */}
          <div className="overflow-y-auto bg-stone-200/85 p-6 lg:col-span-8 dark:bg-slate-950">
            <div
              className="no-print mx-auto mb-2.5 flex items-center justify-between text-[11px] font-medium text-stone-600 dark:text-slate-400"
              style={{ maxWidth: sheetMaxWidth }}
            >
              <span>
                Pratinjau Lembar Cetak ARSAKALA · {paperSize === 'F4' ? 'F4 / Folio (215 × 330 mm)' : 'A4 (210 × 297 mm)'} ·{' '}
                {orientation === 'portrait' ? 'Potret' : 'Lanskap'}
              </span>
              <span className="font-mono-tabular">Margin {marginMm} mm</span>
            </div>

            {includeCover && (
              <div className="mb-6">
                <div
                  className="no-print mx-auto mb-1.5 text-[11px] font-semibold text-stone-600 dark:text-slate-400"
                  style={{ maxWidth: sheetMaxWidth }}
                >
                  Halaman 1 · Sampul Dokumen
                </div>
                <CoverPageSheet
                  meta={{
                    schoolName: identity.schoolName,
                    bookLabel: identity.bookLabel || undefined,
                    title: previewPayload.title,
                    subjectName: identity.subjectLabel || undefined,
                    teacherName: identity.teacherName,
                    teacherRoleLabel: identity.teacherRoleLabel,
                    teacherNip: identity.teacherNipClean,
                    className: identity.className,
                    semesterLabel: identity.semesterLabel,
                    yearName: identity.yearName,
                  }}
                  paperSize={paperSize}
                  orientation={orientation}
                />
              </div>
            )}

            <div
              className="no-print mx-auto mb-1.5 text-[11px] font-semibold text-stone-600 dark:text-slate-400"
              style={{ maxWidth: sheetMaxWidth }}
            >
              {includeCover ? 'Halaman 2+ · Isi & Pengesahan Dokumen' : 'Isi & Pengesahan Dokumen'}
            </div>

            <div
              className="print-container paper-sheet mx-auto ring-1 ring-stone-300/90"
              style={{
                maxWidth: sheetMaxWidth,
                minHeight: orientation === 'portrait' ? (paperSize === 'F4' ? '1040px' : '960px') : '660px',
                padding: `${marginMm * 1.45}px`,
              }}
            >
              {includeLetterhead && (
                <div className="mb-5">
                  <div className="flex items-center gap-3 pb-2.5 border-b-[3px] border-black">
                    <div className="flex h-16 w-14 shrink-0 items-center justify-center sm:h-[74px] sm:w-[66px]">
                      <SchoolAssetImage
                        src={SCHOOL_ASSETS.PEMDA_CREST}
                        alt="Logo Pemerintah Kabupaten Magetan"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <div className="min-w-0 flex-1 text-center text-black">
                      <div className="text-[13px] leading-snug font-bold tracking-[0.04em] uppercase sm:text-[15px]">
                        {letterhead.topTitle}
                      </div>
                      <div className="text-base leading-tight font-extrabold tracking-[0.03em] uppercase sm:text-[18px]">
                        {letterhead.schoolName}
                      </div>
                      {letterhead.subTitle && (
                        <div className="text-[11px] font-bold tracking-wide uppercase">
                          {letterhead.subTitle}
                        </div>
                      )}
                      <div className="mt-0.5 text-[11px] leading-snug text-slate-900 sm:text-[12px]">
                        {letterhead.addressLine}
                      </div>
                      <div className="text-[11px] leading-snug text-slate-900 sm:text-[12px]">
                        {letterhead.postalAndMetaPrefix && (
                          <span>{letterhead.postalAndMetaPrefix} </span>
                        )}
                        {letterhead.email && (
                          <span>
                            Email:{' '}
                            <span className="text-blue-700 underline">{letterhead.email}</span>
                          </span>
                        )}
                      </div>
                    </div>
                    <div className="flex h-16 w-14 shrink-0 items-center justify-center sm:h-[74px] sm:w-[66px]">
                      <SchoolAssetImage
                        src={SCHOOL_ASSETS.EMBLEM_CREST}
                        alt={`Logo ${school.name}`}
                        className="h-full w-full object-contain"
                      />
                    </div>
                  </div>
                  <div className="mt-[2px] border-b border-black" />
                </div>
              )}

              <div className="mb-4">
                <h1 className="text-lg font-bold text-[#0b355e]">{previewPayload.title}</h1>
                {previewPayload.subtitle && (
                  <p className="mt-0.5 text-xs text-slate-600">{previewPayload.subtitle}</p>
                )}
              </div>

              {/* Blok Identitas Dokumen Wajib (Nama Sekolah, Nama Guru, Kelas, Semester, Tahun Ajaran) */}
              <div className="mb-5 overflow-hidden border border-slate-300 text-[11px] text-slate-800">
                <table className="w-full border-collapse">
                  <tbody>
                    <tr className="border-b border-slate-300">
                      <td className="w-[17%] border-r border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold">
                        Nama Sekolah
                      </td>
                      <td className="w-[35%] border-r border-slate-300 px-2.5 py-1.5">: {identity.schoolName}</td>
                      <td className="w-[17%] border-r border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold">
                        Semester
                      </td>
                      <td className="w-[31%] px-2.5 py-1.5">: {identity.semesterLabel}</td>
                    </tr>
                    <tr className="border-b border-slate-300">
                      <td className="border-r border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold">Nama Guru</td>
                      <td className="border-r border-slate-300 px-2.5 py-1.5">: {guruDisplay}</td>
                      <td className="border-r border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold">
                        Tahun Ajaran
                      </td>
                      <td className="px-2.5 py-1.5">: {identity.yearName}</td>
                    </tr>
                    <tr>
                      <td className="border-r border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold">
                        Kelas / Fase
                      </td>
                      <td className="border-r border-slate-300 px-2.5 py-1.5">: {identity.className}</td>
                      <td className="border-r border-slate-300 bg-slate-50 px-2.5 py-1.5 font-semibold">
                        Dokumen / Mapel
                      </td>
                      <td className="px-2.5 py-1.5">: {kategoriOrMapel}</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="space-y-5">
                {previewPayload.sections.map((sec, i) => (
                  <section key={i}>
                    <h2 className="mb-2 text-sm font-bold text-[#0b355e]">{sec.heading}</h2>
                    {sec.paragraphs?.map((p, pi) => (
                      <p key={pi} className="mb-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-800">
                        {p}
                      </p>
                    ))}
                    {sec.table && sec.table.rows.length > 0 && (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse border border-slate-300 text-xs">
                          <thead>
                            <tr className="bg-[#0b4a8b] text-white">
                              {sec.table.columns.map((c, ci) => (
                                <th key={ci} className="border border-slate-300 px-2.5 py-2 text-left font-semibold">
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {sec.table.rows.map((r, ri) => (
                              <tr key={ri} className={ri % 2 === 1 ? 'bg-slate-50' : 'bg-white'}>
                                {r.map((cell, ci) => (
                                  <td
                                    key={ci}
                                    className="border border-slate-300 px-2.5 py-1.5 align-top whitespace-pre-line"
                                  >
                                    {cell}
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </section>
                ))}
              </div>

              {includeSignatureBlock && (
                <div className="relative mt-10 grid grid-cols-2 gap-8 text-xs text-slate-800">
                  <div className="relative">
                    <p>Mengetahui,</p>
                    <p>Kepala Sekolah,</p>
                    <div className="relative flex h-16 items-center">
                      {includeUploadedSignatures && school.principalSignatureDataUrl && (
                        <img
                          src={school.principalSignatureDataUrl}
                          alt="Tanda tangan Kepala Sekolah"
                          className="max-h-14 max-w-[140px] object-contain"
                        />
                      )}
                      {includeUploadedSignatures && school.schoolStampDataUrl && (
                        <img
                          src={school.schoolStampDataUrl}
                          alt="Stempel sekolah"
                          className="pointer-events-none absolute top-0 left-20 max-h-16 max-w-[70px] object-contain opacity-85"
                        />
                      )}
                    </div>
                    <p className="font-bold">{school.principalName}</p>
                    <p>NIP. {school.principalNip || '-'}</p>
                  </div>
                  <div className="relative">
                    {!(includeUploadedSignatures && school.schoolStampDataUrl) && (
                      <div className="pointer-events-none absolute -top-2 right-6 opacity-60">
                        <OfficialStampSeal schoolName={school.name} className="h-16 w-16" />
                      </div>
                    )}
                    <p>
                      {school.regency}, {formatDateId(new Date().toISOString())}
                    </p>
                    <p>{identity.teacherRoleLabel},</p>
                    <div className="flex h-16 items-center">
                      {includeUploadedSignatures && teacher?.teacherSignatureDataUrl && (
                        <img
                          src={teacher.teacherSignatureDataUrl}
                          alt="Tanda tangan Wali Kelas"
                          className="max-h-14 max-w-[140px] object-contain"
                        />
                      )}
                    </div>
                    <p className="font-bold">{identity.teacherName}</p>
                    {identity.teacherNipClean && <p>NIP. {identity.teacherNipClean}</p>}
                  </div>
                </div>
              )}

              <style>{`@media print { @page { size: ${
                paperSize === 'F4'
                  ? orientation === 'landscape'
                    ? '330mm 215mm'
                    : '215mm 330mm'
                  : `A4 ${orientation}`
              }; margin: ${marginMm}mm; } }`}</style>

              {includePageNumbers && (
                <div className="mt-8 flex items-center justify-between border-t border-slate-200 pt-2 text-[11px] text-slate-500">
                  <span>
                    ARSAKALA · {identity.schoolName} · {identity.className}
                  </span>
                  <span className="font-mono-tabular">
                    {paperSize} {orientation === 'portrait' ? 'Potret' : 'Lanskap'} · Halaman Isi
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
