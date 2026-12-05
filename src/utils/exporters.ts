import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlignmentType,
  BorderStyle,
  Document,
  Footer,
  HeadingLevel,
  ImageRun,
  Packer,
  PageNumber,
  PageOrientation,
  Paragraph,
  SectionType,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx';
import * as XLSX from 'xlsx';
import type { School } from '../types/app';
import {
  formatTeacherNipOnly,
  renderCoverPngDataUrl,
  type CoverMetadata,
} from './coverRenderer';
import { buildExportFilename, formatDateId } from './formatters';

export interface ExportSection {
  heading: string;
  paragraphs?: string[];
  table?: {
    columns: string[];
    rows: string[][];
  };
}

export interface ExportPayload {
  docKind: string;
  title: string;
  subtitle: string;
  subjectName?: string;
  bookLabel?: string;
  schoolName?: string;
  teacherName?: string;
  className?: string;
  semesterLabel?: string;
  yearName: string;
  version?: string;
  createdBy: string;
  includeCover?: boolean;
  preferredOrientation?: 'portrait' | 'landscape';
  allowedFormats: Array<'PDF' | 'DOCX' | 'XLSX' | 'CSV'>;
  sections: ExportSection[];
  flatRows?: Record<string, string | number>[];
}

export interface ExportOptions {
  includeCover?: boolean;
  includeLetterhead: boolean;
  paperSize: 'A4' | 'F4';
  orientation: 'portrait' | 'landscape';
  marginMm: number;
  includePageNumbers: boolean;
  includeSignatureBlock: boolean;
  teacherName: string;
  teacherNip: string;
  teacherSignatureLabel?: string;
  className?: string;
  semesterLabel?: string;
  bookLabel?: string;
  includeUploadedSignatures?: boolean;
  principalSignatureDataUrl?: string;
  schoolStampDataUrl?: string;
  teacherSignatureDataUrl?: string;
}

export function resolveExportIdentity(
  payload: ExportPayload,
  school: School,
  opts: ExportOptions
): {
  schoolName: string;
  teacherName: string;
  teacherRoleLabel: string;
  teacherNipClean: string;
  className: string;
  semesterLabel: string;
  yearName: string;
  bookLabel: string;
  subjectLabel: string;
} {
  const schoolName = payload.schoolName || school.name || 'SD Negeri Poncol 3';
  const teacherName = opts.teacherName || payload.teacherName || payload.createdBy || 'Nurwanto, S.Pd.';
  const teacherRoleLabel = opts.teacherSignatureLabel || 'Guru Kelas V';
  const teacherNipClean = formatTeacherNipOnly(opts.teacherNip);
  const className = opts.className || payload.className || 'Kelas V (V-A · Fase C)';
  const semesterLabel = opts.semesterLabel || payload.semesterLabel || 'Semester 1 & 2';
  const yearName = payload.yearName || '2026/2027';
  const bookLabel = opts.bookLabel || payload.bookLabel || '';
  const subjectLabel = payload.subjectName || '';
  return {
    schoolName,
    teacherName,
    teacherRoleLabel,
    teacherNipClean,
    className,
    semesterLabel,
    yearName,
    bookLabel,
    subjectLabel,
  };
}

function detectImageType(dataUrl?: string): 'png' | 'jpg' {
  if (!dataUrl) return 'png';
  return /^data:image\/jpe?g/i.test(dataUrl) ? 'jpg' : 'png';
}

function mmToTwip(mm: number): number {
  return Math.round(mm * 56.692913);
}

function dataUrlToUint8Array(dataUrl?: string): Uint8Array | null {
  if (!dataUrl || !dataUrl.includes(',')) return null;
  try {
    const base64 = dataUrl.split(',')[1] || '';
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const PEMDA_LOGO_URL = '/assets/aistudio/logo_pemda_magetan.png';
const SCHOOL_LOGO_URL = '/assets/aistudio/LOGO_SDN_PONCOL_3_444dbfd5.png';

export interface SchoolLetterheadInfo {
  topTitle: string;
  subTitle: string;
  schoolName: string;
  addressLine: string;
  postalAndMetaPrefix: string;
  email: string;
}

export function buildSchoolLetterheadInfo(school: School): SchoolLetterheadInfo {
  const topTitle = (school.letterheadTitle || 'PEMERINTAH KABUPATEN MAGETAN').trim().toUpperCase();
  const subTitle =
    school.letterheadSubtitle && !/kelas v \(fase c\)/i.test(school.letterheadSubtitle)
      ? school.letterheadSubtitle.trim().toUpperCase()
      : '';
  const schoolName = (school.name || 'SD Negeri Poncol 3').trim().toUpperCase();

  const rawAddress = (school.address || '').trim();
  const hasFullLocality =
    rawAddress &&
    ((school.regency && rawAddress.toLowerCase().includes(school.regency.toLowerCase())) ||
      (school.district && rawAddress.toLowerCase().includes(school.district.toLowerCase())));

  const addressLine = hasFullLocality
    ? rawAddress
    : [rawAddress, school.village, school.district, school.regency]
        .map((s) => (s || '').trim())
        .filter(Boolean)
        .join(', ');

  const postalCode = (school.postalCode || '633632').trim();
  const npsn = school.npsn && !/isi npsn/i.test(school.npsn) ? school.npsn.trim() : '';
  const phone = school.phone && school.phone.trim() !== '-' ? school.phone.trim() : '';
  const email = (school.email || 'sdnponcoltigaa@gmail.com').trim();

  const metaParts = [
    postalCode ? `Kode Pos: ${postalCode}` : '',
    phone ? `Telp: ${phone}` : '',
    npsn ? `NPSN: ${npsn}` : '',
  ].filter(Boolean);

  return {
    topTitle,
    subTitle,
    schoolName,
    addressLine: addressLine || 'Desa Poncol Kecamatan Poncol, Kabupaten Magetan',
    postalAndMetaPrefix: metaParts.join(' · '),
    email,
  };
}

async function loadPngAsset(url: string): Promise<{ dataUrl: string; bytes: Uint8Array } | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    const bytes = new Uint8Array(buf);
    const blob = new Blob([bytes], { type: 'image/png' });
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gagal membaca logo'));
      reader.readAsDataURL(blob);
    });
    return { dataUrl, bytes };
  } catch {
    return null;
  }
}

function buildColumnAlignStyles(columns: string[]): Record<number, { halign?: 'center' | 'left' | 'right'; cellWidth?: number }> {
  const styles: Record<number, { halign?: 'center' | 'left' | 'right'; cellWidth?: number }> = {};
  const isWideRegister = columns.length >= 20;
  columns.forEach((col, idx) => {
    const lower = col.trim().toLowerCase();
    if (isWideRegister) {
      if (lower === 'no') {
        styles[idx] = { halign: 'center', cellWidth: 6.5 };
      } else if (lower === 'kode') {
        styles[idx] = { halign: 'center', cellWidth: 13 };
      } else if (lower === 'l/p' || lower === 'jk') {
        styles[idx] = { halign: 'center', cellWidth: 7 };
      } else if (/^\d{1,2}$/.test(lower) || lower === 's' || lower === 'i' || lower === 'a') {
        styles[idx] = { halign: 'center', cellWidth: 5.1 };
      }
      return;
    }
    if (
      lower === 'no' ||
      lower === 'sem' ||
      lower === 'urut' ||
      lower === 'urutan' ||
      lower === 'l/p' ||
      lower === 'jk'
    ) {
      styles[idx] = { halign: 'center', cellWidth: 12 };
    } else if (
      lower === 'jp' ||
      lower === 'jam' ||
      lower === 'minggu' ||
      lower === 'hadir' ||
      lower === 'sakit' ||
      lower === 'izin' ||
      lower === 'alpa' ||
      lower === 'selisih'
    ) {
      styles[idx] = { halign: 'center', cellWidth: 16 };
    }
  });
  return styles;
}

export async function exportToPdf(payload: ExportPayload, school: School, opts: ExportOptions): Promise<string> {
  const format: [number, number] | 'a4' = opts.paperSize === 'F4' ? [215, 330] : 'a4';
  const doc = new jsPDF({
    orientation: opts.orientation,
    unit: 'mm',
    format,
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const margin = Math.max(12, opts.marginMm || 18);
  const bottomSafeMargin = Math.max(margin, 16);
  const identity = resolveExportIdentity(payload, school, opts);
  const shouldIncludeCover = opts.includeCover !== false && payload.includeCover !== false;

  if (shouldIncludeCover) {
    const coverMeta: CoverMetadata = {
      schoolName: identity.schoolName,
      bookLabel: identity.bookLabel || undefined,
      title: payload.title,
      subjectName: identity.subjectLabel || undefined,
      teacherName: identity.teacherName,
      teacherRoleLabel: identity.teacherRoleLabel,
      teacherNip: identity.teacherNipClean,
      className: identity.className,
      semesterLabel: identity.semesterLabel,
      yearName: identity.yearName,
    };
    const cover = renderCoverPngDataUrl(coverMeta, {
      paperSize: opts.paperSize,
      orientation: opts.orientation,
    });
    if (cover.dataUrl) {
      doc.addImage(cover.dataUrl, 'PNG', 0, 0, pageWidth, pageHeight);
      doc.addPage();
    }
  }

  let y = margin;

  if (opts.includeLetterhead) {
    const [pemdaLogo, schoolLogo] = await Promise.all([
      loadPngAsset(PEMDA_LOGO_URL),
      loadPngAsset(SCHOOL_LOGO_URL),
    ]);
    const lh = buildSchoolLetterheadInfo(school);
    const logoWidth = 17.5;
    const logoHeight = 19.8;
    const sideReserve = 22;
    const maxHeaderW = pageWidth - margin * 2 - sideReserve * 2;
    const textCenterX = pageWidth / 2;
    const headerStartY = y;

    if (pemdaLogo?.dataUrl) {
      try {
        doc.addImage(pemdaLogo.dataUrl, 'PNG', margin + 1, headerStartY - 1, logoWidth, logoHeight);
      } catch {
        // Abaikan error gambar agar teks Kop tetap tercetak
      }
    }
    if (schoolLogo?.dataUrl) {
      try {
        doc.addImage(
          schoolLogo.dataUrl,
          'PNG',
          pageWidth - margin - logoWidth - 1,
          headerStartY - 1,
          logoWidth,
          logoHeight
        );
      } catch {
        // Abaikan error gambar agar teks Kop tetap tercetak
      }
    }

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11.5);
    const topLines = doc.splitTextToSize(lh.topTitle, maxHeaderW);
    doc.text(topLines, textCenterX, y + 2, { align: 'center' });
    y += Math.max(4.8, topLines.length * 4.5);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text(lh.schoolName, textCenterX, y + 2.5, { align: 'center' });
    y += 5.5;

    if (lh.subTitle) {
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      const subLines = doc.splitTextToSize(lh.subTitle, maxHeaderW);
      doc.text(subLines, textCenterX, y + 1.5, { align: 'center' });
      y += subLines.length * 4;
    }

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const addrLines = doc.splitTextToSize(lh.addressLine, maxHeaderW);
    doc.text(addrLines, textCenterX, y + 2, { align: 'center' });
    y += addrLines.length * 4.1;

    const line4Prefix = [lh.postalAndMetaPrefix, lh.email ? 'Email: ' : ''].filter(Boolean).join(' ');
    const line4Email = lh.email || '';
    const line4Y = y + 2;
    if (line4Email) {
      const prefixW = doc.getTextWidth(line4Prefix);
      const emailW = doc.getTextWidth(line4Email);
      const totalW = prefixW + emailW;
      const startX = textCenterX - totalW / 2;
      doc.setTextColor(15, 23, 42);
      doc.text(line4Prefix, startX, line4Y);
      doc.setTextColor(0, 0, 238);
      doc.text(line4Email, startX + prefixW, line4Y);
      doc.setDrawColor(0, 0, 238);
      doc.setLineWidth(0.2);
      doc.line(startX + prefixW, line4Y + 0.6, startX + prefixW + emailW, line4Y + 0.6);
      doc.setDrawColor(15, 23, 42);
      doc.setTextColor(15, 23, 42);
    } else if (line4Prefix) {
      doc.text(line4Prefix, textCenterX, line4Y, { align: 'center' });
    }

    y = Math.max(y + 5.5, headerStartY + logoHeight + 2.5);
    doc.setDrawColor(0, 0, 0);
    doc.setLineWidth(0.85);
    doc.line(margin, y, pageWidth - margin, y);
    doc.setLineWidth(0.28);
    doc.line(margin, y + 1.1, pageWidth - margin, y + 1.1);
    doc.setDrawColor(15, 23, 42);
    y += 7;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  const titleLines = doc.splitTextToSize(payload.title, pageWidth - margin * 2);
  doc.text(titleLines, margin, y);
  y += titleLines.length * 5 + 0.5;

  if (payload.subtitle) {
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(71, 85, 105);
    const subLines = doc.splitTextToSize(payload.subtitle, pageWidth - margin * 2);
    doc.text(subLines, margin, y);
    y += subLines.length * 4 + 2;
    doc.setTextColor(15, 23, 42);
  }

  // Mandatory Standardized 5-Field Document Identity Grid
  const guruDisplay = identity.teacherNipClean
    ? `${identity.teacherName} (NIP. ${identity.teacherNipClean})`
    : identity.teacherName;
  const kategoriOrMapel = [identity.bookLabel, identity.subjectLabel].filter(Boolean).join(' · ') || payload.docKind.replace(/_/g, ' ');

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    body: [
      ['Nama Sekolah', `: ${identity.schoolName}`, 'Semester', `: ${identity.semesterLabel}`],
      ['Nama Guru', `: ${guruDisplay}`, 'Tahun Ajaran', `: ${identity.yearName}`],
      ['Kelas / Fase', `: ${identity.className}`, 'Dokumen / Mapel', `: ${kategoriOrMapel}`],
    ],
    theme: 'grid',
    styles: {
      fontSize: 8.2,
      cellPadding: 1.8,
      lineColor: [203, 213, 225],
      lineWidth: 0.2,
      textColor: [15, 23, 42],
    },
    columnStyles: {
      0: { cellWidth: 27, fontStyle: 'bold', fillColor: [248, 250, 252] },
      1: { cellWidth: (pageWidth - margin * 2) * 0.52 - 27 },
      2: { cellWidth: 28, fontStyle: 'bold', fillColor: [248, 250, 252] },
      3: { cellWidth: (pageWidth - margin * 2) * 0.48 - 28 },
    },
  });
  y = ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 16) + 6;

  for (const sec of payload.sections) {
    if (y > pageHeight - bottomSafeMargin - 22) {
      doc.addPage();
      y = margin;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10.5);
    doc.setTextColor(11, 53, 94);
    const headingLines = doc.splitTextToSize(sec.heading, pageWidth - margin * 2);
    doc.text(headingLines, margin, y);
    y += headingLines.length * 4.5 + 1.5;
    doc.setTextColor(15, 23, 42);

    if (sec.paragraphs && sec.paragraphs.length > 0) {
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9.2);
      for (const p of sec.paragraphs) {
        const lines = doc.splitTextToSize(p, pageWidth - margin * 2);
        if (y + lines.length * 4.3 > pageHeight - bottomSafeMargin - 10) {
          doc.addPage();
          y = margin;
        }
        doc.text(lines, margin, y);
        y += lines.length * 4.3 + 1.8;
      }
    }

    if (sec.table && sec.table.rows.length > 0) {
      const colCount = sec.table.columns.length;
      const bodyFontSize = colCount >= 20 ? 6 : colCount >= 7 ? 7.2 : colCount >= 5 ? 7.8 : 8.5;
      autoTable(doc, {
        startY: y,
        margin: { top: margin, left: margin, right: margin, bottom: bottomSafeMargin },
        head: [sec.table.columns],
        body: sec.table.rows,
        showHead: 'everyPage',
        styles: {
          fontSize: bodyFontSize,
          cellPadding: colCount >= 20 ? 1.0 : 2.2,
          overflow: 'linebreak',
          valign: 'top',
          lineColor: [203, 213, 225],
          lineWidth: 0.2,
        },
        headStyles: {
          fillColor: [11, 74, 139],
          textColor: 255,
          fontStyle: 'bold',
          halign: 'left',
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: buildColumnAlignStyles(sec.table.columns),
        theme: 'grid',
      });
      const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || y + 20;
      y = finalY + 6;
    } else {
      y += 2;
    }
  }

  if (opts.includeSignatureBlock) {
    if (y > pageHeight - bottomSafeMargin - 46) {
      doc.addPage();
      y = margin;
    }
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    const rightX = pageWidth - margin - 68;
    doc.text('Mengetahui,', margin, y);
    doc.text(`${school.regency}, ${formatDateId(new Date().toISOString())}`, rightX, y);
    y += 5;
    doc.text('Kepala Sekolah,', margin, y);
    doc.text(`${identity.teacherRoleLabel},`, rightX, y);

    if (opts.includeUploadedSignatures) {
      if (opts.schoolStampDataUrl) {
        try {
          const fmt = detectImageType(opts.schoolStampDataUrl) === 'jpg' ? 'JPEG' : 'PNG';
          doc.addImage(opts.schoolStampDataUrl, fmt, margin + 26, y + 1, 20, 20);
        } catch {
          // ignore malformed stamp data URL
        }
      }
      if (opts.principalSignatureDataUrl) {
        try {
          const fmt = detectImageType(opts.principalSignatureDataUrl) === 'jpg' ? 'JPEG' : 'PNG';
          doc.addImage(opts.principalSignatureDataUrl, fmt, margin, y + 2, 34, 16);
        } catch {
          // ignore malformed signature data URL
        }
      }
      if (opts.teacherSignatureDataUrl) {
        try {
          const fmt = detectImageType(opts.teacherSignatureDataUrl) === 'jpg' ? 'JPEG' : 'PNG';
          doc.addImage(opts.teacherSignatureDataUrl, fmt, rightX, y + 2, 34, 16);
        } catch {
          // ignore malformed signature data URL
        }
      }
    }

    y += 21;
    doc.setFont('helvetica', 'bold');
    doc.text(school.principalName, margin, y);
    doc.text(identity.teacherName, rightX, y);
    y += 4.5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(`NIP. ${school.principalNip || '-'}`, margin, y);
    if (identity.teacherNipClean) {
      doc.text(`NIP. ${identity.teacherNipClean}`, rightX, y);
    }
  }

  if (opts.includePageNumbers) {
    const totalPages = doc.getNumberOfPages();
    const startPage = shouldIncludeCover && totalPages > 1 ? 2 : 1;
    const contentTotal = shouldIncludeCover && totalPages > 1 ? totalPages - 1 : totalPages;
    const footerY = pageHeight - 8;
    for (let i = startPage; i <= totalPages; i++) {
      doc.setPage(i);
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`ARSAKALA · ${identity.schoolName} · ${identity.className}`, margin, footerY);
      const displayPageNum = shouldIncludeCover && totalPages > 1 ? i - 1 : i;
      doc.text(`Halaman ${displayPageNum} dari ${contentTotal}`, pageWidth - margin, footerY, {
        align: 'right',
      });
      doc.setTextColor(15, 23, 42);
    }
  }

  const filename = `${buildExportFilename({
    yearName: payload.yearName,
    docKind: payload.docKind,
    subjectName: payload.subjectName,
    version: payload.version,
  })}.pdf`;
  doc.save(filename);
  return filename;
}

export async function exportToDocx(payload: ExportPayload, school: School, opts: ExportOptions): Promise<string> {
  const children: Array<Paragraph | Table> = [];
  const identity = resolveExportIdentity(payload, school, opts);
  const shouldIncludeCover = opts.includeCover !== false && payload.includeCover !== false;

  const pageWidthMm = opts.paperSize === 'F4' ? 215 : 210;
  const pageHeightMm = opts.paperSize === 'F4' ? 330 : 297;
  const effWidthMm = opts.orientation === 'landscape' ? pageHeightMm : pageWidthMm;
  const effHeightMm = opts.orientation === 'landscape' ? pageWidthMm : pageHeightMm;
  const marginTwip = mmToTwip(Math.max(12, opts.marginMm || 18));

  const coverSectionChildren: Paragraph[] = [];
  if (shouldIncludeCover) {
    const coverMeta: CoverMetadata = {
      schoolName: identity.schoolName,
      bookLabel: identity.bookLabel || undefined,
      title: payload.title,
      subjectName: identity.subjectLabel || undefined,
      teacherName: identity.teacherName,
      teacherRoleLabel: identity.teacherRoleLabel,
      teacherNip: identity.teacherNipClean,
      className: identity.className,
      semesterLabel: identity.semesterLabel,
      yearName: identity.yearName,
    };
    const cover = renderCoverPngDataUrl(coverMeta, {
      paperSize: opts.paperSize,
      orientation: opts.orientation,
    });
    if (cover.bytes.length > 0) {
      const fullWidthPx = Math.round(((effWidthMm - 1) * 96) / 25.4);
      const fullHeightPx = Math.round(((effHeightMm - 2.5) * 96) / 25.4);
      coverSectionChildren.push(
        new Paragraph({
          spacing: { before: 0, after: 0, line: 240 },
          children: [
            new ImageRun({
              data: cover.bytes,
              transformation: { width: fullWidthPx, height: fullHeightPx },
              type: 'png',
            }),
          ],
        })
      );
    }
  }

  if (opts.includeLetterhead) {
    const [pemdaLogo, schoolLogo] = await Promise.all([
      loadPngAsset(PEMDA_LOGO_URL),
      loadPngAsset(SCHOOL_LOGO_URL),
    ]);
    const lh = buildSchoolLetterheadInfo(school);

    const letterheadParagraphs: Paragraph[] = [
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 20 },
        children: [new TextRun({ text: lh.topTitle, bold: true, size: 24, color: '000000' })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 30 },
        children: [new TextRun({ text: lh.schoolName, bold: true, size: 28, color: '000000' })],
      }),
      ...(lh.subTitle
        ? [
            new Paragraph({
              alignment: AlignmentType.CENTER,
              spacing: { after: 20 },
              children: [new TextRun({ text: lh.subTitle, bold: true, size: 19, color: '000000' })],
            }),
          ]
        : []),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 20 },
        children: [new TextRun({ text: lh.addressLine, size: 20, color: '000000' })],
      }),
      new Paragraph({
        alignment: AlignmentType.CENTER,
        spacing: { after: 60 },
        children: [
          ...(lh.postalAndMetaPrefix
            ? [new TextRun({ text: `${lh.postalAndMetaPrefix}${lh.email ? ' ' : ''}`, size: 20, color: '000000' })]
            : []),
          ...(lh.email
            ? [
                new TextRun({ text: 'Email: ', size: 20, color: '000000' }),
                new TextRun({ text: lh.email, size: 20, color: '0000FF', underline: {} }),
              ]
            : []),
        ],
      }),
    ];

    const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const bottomRule = { style: BorderStyle.THICK_THIN_SMALL_GAP, size: 18, color: '000000' };
    const cellBorders = { top: noBorder, left: noBorder, right: noBorder, bottom: bottomRule };

    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 14, type: WidthType.PERCENTAGE },
                borders: cellBorders,
                margins: { top: 20, bottom: 80, left: 0, right: 60 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: pemdaLogo?.bytes
                      ? [
                          new ImageRun({
                            data: pemdaLogo.bytes,
                            transformation: { width: 58, height: 65 },
                            type: 'png',
                          }),
                        ]
                      : [new TextRun({ text: '' })],
                  }),
                ],
              }),
              new TableCell({
                width: { size: 72, type: WidthType.PERCENTAGE },
                borders: cellBorders,
                margins: { top: 20, bottom: 80, left: 40, right: 40 },
                children: letterheadParagraphs,
              }),
              new TableCell({
                width: { size: 14, type: WidthType.PERCENTAGE },
                borders: cellBorders,
                margins: { top: 20, bottom: 80, left: 60, right: 0 },
                children: [
                  new Paragraph({
                    alignment: AlignmentType.CENTER,
                    children: schoolLogo?.bytes
                      ? [
                          new ImageRun({
                            data: schoolLogo.bytes,
                            transformation: { width: 56, height: 63 },
                            type: 'png',
                          }),
                        ]
                      : [new TextRun({ text: '' })],
                  }),
                ],
              }),
            ],
          }),
        ],
      }),
      new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: '' })] })
    );
  }

  children.push(
    new Paragraph({
      heading: HeadingLevel.HEADING_1,
      spacing: { after: 60 },
      children: [new TextRun({ text: payload.title, bold: true, size: 26, color: '0B355E' })],
    })
  );

  if (payload.subtitle) {
    children.push(
      new Paragraph({
        spacing: { after: 140 },
        children: [
          new TextRun({
            text: payload.subtitle,
            size: 19,
            color: '475569',
          }),
        ],
      })
    );
  }

  // Mandatory 5-Field Document Identity Table
  const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
  const identityCellBorders = { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder };
  const idMargins = { top: 65, bottom: 65, left: 100, right: 100 };
  const guruDisplay = identity.teacherNipClean
    ? `${identity.teacherName} (NIP. ${identity.teacherNipClean})`
    : identity.teacherName;
  const kategoriOrMapel = [identity.bookLabel, identity.subjectLabel].filter(Boolean).join(' · ') || payload.docKind.replace(/_/g, ' ');

  const makeIdentityRow = (lLabel: string, lVal: string, rLabel: string, rVal: string) =>
    new TableRow({
      cantSplit: true,
      children: [
        new TableCell({
          width: { size: 16, type: WidthType.PERCENTAGE },
          shading: { fill: 'F8FAFC' },
          borders: identityCellBorders,
          margins: idMargins,
          children: [new Paragraph({ children: [new TextRun({ text: lLabel, bold: true, size: 17 })] })],
        }),
        new TableCell({
          width: { size: 36, type: WidthType.PERCENTAGE },
          borders: identityCellBorders,
          margins: idMargins,
          children: [new Paragraph({ children: [new TextRun({ text: `: ${lVal}`, size: 17 })] })],
        }),
        new TableCell({
          width: { size: 16, type: WidthType.PERCENTAGE },
          shading: { fill: 'F8FAFC' },
          borders: identityCellBorders,
          margins: idMargins,
          children: [new Paragraph({ children: [new TextRun({ text: rLabel, bold: true, size: 17 })] })],
        }),
        new TableCell({
          width: { size: 32, type: WidthType.PERCENTAGE },
          borders: identityCellBorders,
          margins: idMargins,
          children: [new Paragraph({ children: [new TextRun({ text: `: ${rVal}`, size: 17 })] })],
        }),
      ],
    });

  children.push(
    new Table({
      width: { size: 100, type: WidthType.PERCENTAGE },
      rows: [
        makeIdentityRow('Nama Sekolah', identity.schoolName, 'Semester', identity.semesterLabel),
        makeIdentityRow('Nama Guru', guruDisplay, 'Tahun Ajaran', identity.yearName),
        makeIdentityRow('Kelas / Fase', identity.className, 'Dokumen / Mapel', kategoriOrMapel),
      ],
    }),
    new Paragraph({ spacing: { after: 160 }, children: [new TextRun({ text: '' })] })
  );

  const dataCellMargins = { top: 75, bottom: 75, left: 100, right: 100 };

  for (const sec of payload.sections) {
    children.push(
      new Paragraph({
        heading: HeadingLevel.HEADING_2,
        keepNext: true,
        spacing: { before: 200, after: 90 },
        children: [new TextRun({ text: sec.heading, bold: true, size: 22, color: '0B355E' })],
      })
    );

    if (sec.paragraphs) {
      for (const p of sec.paragraphs) {
        children.push(
          new Paragraph({
            spacing: { after: 90 },
            children: [new TextRun({ text: p, size: 20 })],
          })
        );
      }
    }

    if (sec.table && sec.table.rows.length > 0) {
      const headerRow = new TableRow({
        tableHeader: true,
        cantSplit: true,
        children: sec.table.columns.map(
          (col) =>
            new TableCell({
              shading: { fill: '0B4A8B' },
              borders: identityCellBorders,
              margins: dataCellMargins,
              children: [
                new Paragraph({
                  children: [new TextRun({ text: col, bold: true, color: 'FFFFFF', size: 18 })],
                }),
              ],
            })
        ),
      });

      const bodyRows = sec.table.rows.map(
        (r, rIdx) =>
          new TableRow({
            cantSplit: true,
            children: r.map(
              (cell) =>
                new TableCell({
                  shading: rIdx % 2 === 1 ? { fill: 'F8FAFC' } : undefined,
                  borders: identityCellBorders,
                  margins: dataCellMargins,
                  children: [new Paragraph({ children: [new TextRun({ text: cell, size: 18 })] })],
                })
            ),
          })
      );

      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [headerRow, ...bodyRows],
        })
      );
    }
  }

  if (opts.includeSignatureBlock) {
    const pSigBytes = opts.includeUploadedSignatures ? dataUrlToUint8Array(opts.principalSignatureDataUrl) : null;
    const stampBytes = opts.includeUploadedSignatures ? dataUrlToUint8Array(opts.schoolStampDataUrl) : null;
    const tSigBytes = opts.includeUploadedSignatures ? dataUrlToUint8Array(opts.teacherSignatureDataUrl) : null;

    const leftRuns: Array<TextRun | ImageRun> = [];
    if (pSigBytes) {
      leftRuns.push(
        new ImageRun({
          data: pSigBytes,
          transformation: { width: 110, height: 50 },
          type: detectImageType(opts.principalSignatureDataUrl),
        })
      );
    }
    if (stampBytes) {
      if (pSigBytes) leftRuns.push(new TextRun({ text: '  ' }));
      leftRuns.push(
        new ImageRun({
          data: stampBytes,
          transformation: { width: 58, height: 58 },
          type: detectImageType(opts.schoolStampDataUrl),
        })
      );
    }

    const rightRuns: Array<TextRun | ImageRun> = [];
    if (tSigBytes) {
      rightRuns.push(
        new ImageRun({
          data: tSigBytes,
          transformation: { width: 110, height: 50 },
          type: detectImageType(opts.teacherSignatureDataUrl),
        })
      );
    }

    const noBorder = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
    const noBorders = { top: noBorder, bottom: noBorder, left: noBorder, right: noBorder };

    children.push(
      new Paragraph({ spacing: { before: 320 }, children: [new TextRun({ text: '' })] }),
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        borders: {
          top: noBorder,
          bottom: noBorder,
          left: noBorder,
          right: noBorder,
          insideHorizontal: noBorder,
          insideVertical: noBorder,
        },
        rows: [
          new TableRow({
            cantSplit: true,
            children: [
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: noBorders,
                children: [
                  new Paragraph({ children: [new TextRun({ text: 'Mengetahui,', size: 20 })] }),
                  new Paragraph({ children: [new TextRun({ text: 'Kepala Sekolah,', size: 20 })] }),
                  leftRuns.length > 0
                    ? new Paragraph({ spacing: { before: 120, after: 120 }, children: leftRuns })
                    : new Paragraph({ spacing: { before: 560 }, children: [new TextRun({ text: '' })] }),
                  new Paragraph({ children: [new TextRun({ text: school.principalName, bold: true, size: 20 })] }),
                  new Paragraph({ children: [new TextRun({ text: `NIP. ${school.principalNip || '-'}`, size: 18 })] }),
                ],
              }),
              new TableCell({
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: noBorders,
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({
                        text: `${school.regency}, ${formatDateId(new Date().toISOString())}`,
                        size: 20,
                      }),
                    ],
                  }),
                  new Paragraph({ children: [new TextRun({ text: `${identity.teacherRoleLabel},`, size: 20 })] }),
                  rightRuns.length > 0
                    ? new Paragraph({ spacing: { before: 120, after: 120 }, children: rightRuns })
                    : new Paragraph({ spacing: { before: 560 }, children: [new TextRun({ text: '' })] }),
                  new Paragraph({ children: [new TextRun({ text: identity.teacherName, bold: true, size: 20 })] }),
                  ...(identity.teacherNipClean
                    ? [
                        new Paragraph({
                          children: [new TextRun({ text: `NIP. ${identity.teacherNipClean}`, size: 18 })],
                        }),
                      ]
                    : []),
                ],
              }),
            ],
          }),
        ],
      })
    );
  }

  const pageOrientation =
    opts.orientation === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT;

  const sections = [];
  if (coverSectionChildren.length > 0) {
    sections.push({
      properties: {
        page: {
          size: {
            width: mmToTwip(pageWidthMm),
            height: mmToTwip(pageHeightMm),
            orientation: pageOrientation,
          },
          margin: { top: 0, right: 0, bottom: 0, left: 0 },
        },
      },
      children: coverSectionChildren,
    });
  }

  sections.push({
    properties: {
      ...(coverSectionChildren.length > 0 ? { type: SectionType.NEXT_PAGE } : {}),
      page: {
        size: {
          width: mmToTwip(pageWidthMm),
          height: mmToTwip(pageHeightMm),
          orientation: pageOrientation,
        },
        margin: {
          top: marginTwip,
          right: marginTwip,
          bottom: marginTwip,
          left: marginTwip,
        },
      },
    },
    footers: opts.includePageNumbers
      ? {
          default: new Footer({
            children: [
              new Paragraph({
                alignment: AlignmentType.RIGHT,
                children: [
                  new TextRun({
                    text: `ARSAKALA · ${identity.schoolName} · ${identity.className}   |   Halaman `,
                    size: 16,
                    color: '64748B',
                  }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 16, color: '64748B' }),
                  new TextRun({ text: ' dari ', size: 16, color: '64748B' }),
                  new TextRun({ children: [PageNumber.TOTAL_PAGES], size: 16, color: '64748B' }),
                ],
              }),
            ],
          }),
        }
      : undefined,
    children,
  });

  const doc = new Document({ sections });
  const blob = await Packer.toBlob(doc);
  const filename = `${buildExportFilename({
    yearName: payload.yearName,
    docKind: payload.docKind,
    subjectName: payload.subjectName,
    version: payload.version,
  })}.docx`;
  triggerDownload(blob, filename);
  return filename;
}

export function exportToXlsx(payload: ExportPayload): string {
  const wb = XLSX.utils.book_new();
  if (payload.flatRows && payload.flatRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(payload.flatRows);
    XLSX.utils.book_append_sheet(wb, ws, payload.docKind.slice(0, 30) || 'Data');
  } else {
    payload.sections.forEach((sec, idx) => {
      if (sec.table) {
        const aoa = [sec.table.columns, ...sec.table.rows];
        const ws = XLSX.utils.aoa_to_sheet(aoa);
        XLSX.utils.book_append_sheet(wb, ws, `Bagian_${idx + 1}`);
      }
    });
  }
  const filename = `${buildExportFilename({
    yearName: payload.yearName,
    docKind: payload.docKind,
    subjectName: payload.subjectName,
    version: payload.version,
  })}.xlsx`;
  XLSX.writeFile(wb, filename);
  return filename;
}

export function exportToCsv(payload: ExportPayload): string {
  const tableSec = payload.sections.find((s) => s.table);
  let csv = '';
  if (payload.flatRows && payload.flatRows.length > 0) {
    const ws = XLSX.utils.json_to_sheet(payload.flatRows);
    csv = XLSX.utils.sheet_to_csv(ws);
  } else if (tableSec?.table) {
    const ws = XLSX.utils.aoa_to_sheet([tableSec.table.columns, ...tableSec.table.rows]);
    csv = XLSX.utils.sheet_to_csv(ws);
  }
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const filename = `${buildExportFilename({
    yearName: payload.yearName,
    docKind: payload.docKind,
    subjectName: payload.subjectName,
    version: payload.version,
  })}.csv`;
  triggerDownload(blob, filename);
  return filename;
}

export async function parseSpreadsheetFile(file: File): Promise<Record<string, string>[]> {
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet) return [];
  const ws = wb.Sheets[firstSheet];
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });
  return raw.map((row) => {
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(row)) {
      out[k.trim()] = String(v ?? '').trim();
    }
    return out;
  });
}

export function downloadStudentImportTemplate(): void {
  const wb = XLSX.utils.book_new();
  const sample = [
    {
      'ID Internal': 'V-A-01',
      'Nama Lengkap': 'Contoh Nama Murid',
      'JK (L/P)': 'L',
      NIS: '2026501',
      NISN: '',
      'Tanggal Lahir': '2015-08-10',
      'Tahun Masuk': '2022',
      'Nama Orang Tua/Wali': 'Ibu/Bapak Wali Murid',
      Hubungan: 'Ibu',
      'No HP': '0812-0000-0001',
      Catatan: '',
    },
  ];
  const ws = XLSX.utils.json_to_sheet(sample);
  XLSX.utils.book_append_sheet(wb, ws, 'Template_Murid_V');
  XLSX.writeFile(wb, 'Template_Impor_Murid_KelasV.xlsx');
}
