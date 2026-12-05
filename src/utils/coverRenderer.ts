export interface CoverMetadata {
  schoolName: string;
  bookLabel?: string;
  title: string;
  subjectName?: string;
  teacherName: string;
  teacherRoleLabel: string;
  teacherNip?: string;
  className: string;
  semesterLabel: string;
  yearName: string;
}

/**
 * Strips any NUPTK number or "NUPTK" label from a combined NIP/NUPTK string
 * for clean print & export output.
 */
export function formatTeacherNipOnly(raw?: string | null): string {
  if (!raw) return '';
  const cleaned = raw.trim();
  if (!cleaned || cleaned === '-') return '';

  // Remove explicit "NUPTK..." segments first
  const withoutKeyword = cleaned
    .replace(/\/?\s*NUPTK\s*[:.]?\s*[0-9\s-]+/gi, '')
    .replace(/^NIP\s*[:.]?\s*/i, '')
    .trim();

  // If still delimited by slash or pipe (e.g. "19920519 202321 1 005 / 3851770671130272"), keep only the first (NIP) segment
  const parts = withoutKeyword
    .split(/[/|]/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length === 0) return '';
  const candidate = parts[0].replace(/^NIP\s*[:.]?\s*/i, '').trim();
  const digits = candidate.replace(/\D/g, '');

  // Standard Indonesian NUPTK is 16 digits; NIP is 18 digits (or old 9-digit).
  // If raw had only a 16-digit number (NUPTK without NIP), suppress it completely on printouts.
  if (digits.length === 16) return '';
  if (!candidate || candidate === '-') return '';
  return candidate;
}

export function splitCoverTitle(title: string): { mainTitle: string; parenthetical: string } {
  const clean = title.trim();
  const match = clean.match(/^(.*?)\s*(\([^)]+\))\s*(?:[—–-]\s*(.*))?$/);
  if (match) {
    const mainPart = [match[1]?.trim(), match[3]?.trim()].filter(Boolean).join(' — ');
    return {
      mainTitle: (mainPart || clean).toUpperCase(),
      parenthetical: match[2].trim().toUpperCase(),
    };
  }
  return {
    mainTitle: clean.toUpperCase(),
    parenthetical: '',
  };
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];
  for (let i = 1; i < words.length; i++) {
    const next = `${current} ${words[i]}`;
    if (ctx.measureText(next).width <= maxWidth) {
      current = next;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

function drawPolygon(
  ctx: CanvasRenderingContext2D,
  points: Array<[number, number]>,
  fill: string
) {
  if (points.length === 0) return;
  ctx.save();
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i][0], points[i][1]);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawMinimalAcademicEmblem(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  scale: number
) {
  ctx.save();
  ctx.translate(cx, topY);
  ctx.scale(scale, scale);

  // Open book wings (orange left page, navy right page — clean & flat like sample)
  ctx.fillStyle = '#f7941d';
  ctx.beginPath();
  ctx.moveTo(-2, 26);
  ctx.quadraticCurveTo(-18, 22, -32, 11);
  ctx.lineTo(-30, 17);
  ctx.quadraticCurveTo(-16, 28, -2, 30);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-2, 20);
  ctx.quadraticCurveTo(-16, 17, -27, 8);
  ctx.lineTo(-25, 13);
  ctx.quadraticCurveTo(-14, 21, -2, 23);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#0b4a8b';
  ctx.beginPath();
  ctx.moveTo(2, 26);
  ctx.quadraticCurveTo(18, 22, 32, 11);
  ctx.lineTo(30, 17);
  ctx.quadraticCurveTo(16, 28, 2, 30);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(2, 20);
  ctx.quadraticCurveTo(16, 17, 27, 8);
  ctx.lineTo(25, 13);
  ctx.quadraticCurveTo(14, 21, 2, 23);
  ctx.closePath();
  ctx.fill();

  // Graduation cap centered above book
  ctx.fillStyle = '#0b355e';
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(22, -1);
  ctx.lineTo(0, 8);
  ctx.lineTo(-22, -1);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-11, 5);
  ctx.lineTo(11, 5);
  ctx.lineTo(10, 13);
  ctx.quadraticCurveTo(0, 17, -10, 13);
  ctx.closePath();
  ctx.fill();

  // Tassel
  ctx.strokeStyle = '#f7941d';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(18, 1);
  ctx.lineTo(18, 12);
  ctx.stroke();
  ctx.fillStyle = '#f7941d';
  ctx.beginPath();
  ctx.arc(18, 14, 2.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawBooksAndClockIllustration(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  scale: number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scale, scale);

  // Soft grounding shadow
  const shadowGrad = ctx.createRadialGradient(0, 62, 10, 0, 62, 195);
  shadowGrad.addColorStop(0, 'rgba(15, 23, 42, 0.14)');
  shadowGrad.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(0, 62, 190, 22, 0, 0, Math.PI * 2);
  ctx.fill();

  // Classic alarm clock on the right
  ctx.save();
  ctx.translate(82, 0);

  // Clock legs
  ctx.strokeStyle = '#475569';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, 36);
  ctx.lineTo(-36, 52);
  ctx.moveTo(26, 36);
  ctx.lineTo(36, 52);
  ctx.stroke();

  // Top bells
  ctx.fillStyle = '#c2410c';
  ctx.beginPath();
  ctx.arc(-34, -40, 14, Math.PI * 0.75, Math.PI * 1.85);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(34, -40, 14, Math.PI * 1.15, Math.PI * 2.25);
  ctx.fill();

  // Handle arch
  ctx.strokeStyle = '#64748b';
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, -44, 16, Math.PI, 0);
  ctx.stroke();

  // Clock outer metallic orange bezel
  const bezelGrad = ctx.createLinearGradient(-48, -48, 48, 48);
  bezelGrad.addColorStop(0, '#fb923c');
  bezelGrad.addColorStop(0.55, '#ea580c');
  bezelGrad.addColorStop(1, '#9a3412');
  ctx.fillStyle = bezelGrad;
  ctx.beginPath();
  ctx.arc(0, 0, 48, 0, Math.PI * 2);
  ctx.fill();

  // Inner dial
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(0, 0, 38, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Hour ticks
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const ang = (i * Math.PI) / 6;
    const r1 = i % 3 === 0 ? 29 : 32;
    const r2 = 35;
    ctx.beginPath();
    ctx.moveTo(Math.cos(ang) * r1, Math.sin(ang) * r1);
    ctx.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2);
    ctx.stroke();
  }

  // Clock hands (10:15 style like sample)
  ctx.strokeStyle = '#0b355e';
  ctx.lineCap = 'round';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(-4, -22);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-2, 0);
  ctx.lineTo(24, 0);
  ctx.stroke();

  ctx.fillStyle = '#f7941d';
  ctx.beginPath();
  ctx.arc(0, 0, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Bottom orange hardcover book
  ctx.save();
  ctx.translate(-34, 34);
  // Book cover base
  ctx.fillStyle = '#d96b0b';
  ctx.beginPath();
  ctx.roundRect(-102, 12, 198, 12, 4);
  ctx.fill();

  // White page block
  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.roundRect(-96, -12, 188, 26, 3);
  ctx.fill();

  // Subtle horizontal page lines
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  for (let py = -6; py <= 8; py += 5) {
    ctx.beginPath();
    ctx.moveTo(-90, py);
    ctx.lineTo(86, py);
    ctx.stroke();
  }

  // Top orange cover
  const bookGrad1 = ctx.createLinearGradient(-105, -24, 96, -10);
  bookGrad1.addColorStop(0, '#fb923c');
  bookGrad1.addColorStop(1, '#ea580c');
  ctx.fillStyle = bookGrad1;
  ctx.beginPath();
  ctx.roundRect(-104, -24, 200, 14, 4);
  ctx.fill();

  // White spine band accent
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(38, -24, 18, 14);
  ctx.fillRect(38, 12, 18, 12);
  ctx.restore();

  // Top orange hardcover book (slightly offset like sample)
  ctx.save();
  ctx.translate(-42, -6);
  ctx.fillStyle = '#c25708';
  ctx.beginPath();
  ctx.roundRect(-98, 12, 192, 11, 4);
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.roundRect(-92, -11, 182, 24, 3);
  ctx.fill();

  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  for (let py = -5; py <= 8; py += 4.5) {
    ctx.beginPath();
    ctx.moveTo(-86, py);
    ctx.lineTo(84, py);
    ctx.stroke();
  }

  const bookGrad2 = ctx.createLinearGradient(-102, -23, 94, -8);
  bookGrad2.addColorStop(0, '#fdba74');
  bookGrad2.addColorStop(0.45, '#f7941d');
  bookGrad2.addColorStop(1, '#ea580c');
  ctx.fillStyle = bookGrad2;
  ctx.beginPath();
  ctx.roundRect(-100, -23, 194, 14, 4);
  ctx.fill();

  // White spine accent strip
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(30, -23, 16, 14);
  ctx.fillRect(30, 12, 16, 11);
  ctx.restore();

  ctx.restore();
}

export function renderCoverPngDataUrl(
  meta: CoverMetadata,
  opts: { paperSize: 'A4' | 'F4'; orientation: 'portrait' | 'landscape' }
): { dataUrl: string; bytes: Uint8Array; widthPx: number; heightPx: number } {
  const baseW = opts.paperSize === 'F4' ? 215 : 210;
  const baseH = opts.paperSize === 'F4' ? 330 : 297;
  const pageWmm = opts.orientation === 'landscape' ? baseH : baseW;
  const pageHmm = opts.orientation === 'landscape' ? baseW : baseH;

  const pxPerMm = 5.5;
  const widthPx = Math.round(pageWmm * pxPerMm);
  const heightPx = Math.round(pageHmm * pxPerMm);

  if (typeof document === 'undefined') {
    return { dataUrl: '', bytes: new Uint8Array(), widthPx, heightPx };
  }

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { dataUrl: '', bytes: new Uint8Array(), widthPx, heightPx };
  }

  const isLandscape = widthPx > heightPx;
  const minDim = Math.min(widthPx, heightPx);

  // Clean pure white canvas
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);

  // 1. Top-Left Geometric Corner Triangles (matching uploaded sample)
  drawPolygon(
    ctx,
    [
      [0, heightPx * 0.22],
      [widthPx * 0.095, heightPx * 0.08],
      [widthPx * 0.055, heightPx * 0.32],
    ],
    '#e5ded6'
  );
  drawPolygon(
    ctx,
    [
      [0, 0],
      [widthPx * 0.06, 0],
      [widthPx * 0.095, heightPx * 0.085],
      [0, heightPx * 0.23],
    ],
    '#f7941d'
  );
  drawPolygon(
    ctx,
    [
      [widthPx * 0.058, 0],
      [widthPx * 0.155, 0],
      [widthPx * 0.095, heightPx * 0.085],
    ],
    '#0b4a8b'
  );
  drawPolygon(
    ctx,
    [
      [0, heightPx * 0.225],
      [widthPx * 0.056, heightPx * 0.325],
      [0, heightPx * 0.348],
    ],
    '#0b4a8b'
  );

  // 2. Top-Right Geometric Accent
  drawPolygon(
    ctx,
    [
      [widthPx * 0.84, 0],
      [widthPx * 0.905, 0],
      [widthPx * 0.902, heightPx * 0.018],
    ],
    '#e5ded6'
  );
  drawPolygon(
    ctx,
    [
      [widthPx * 0.902, 0],
      [widthPx * 0.93, 0],
      [widthPx * 0.902, heightPx * 0.018],
    ],
    '#f7941d'
  );
  drawPolygon(
    ctx,
    [
      [widthPx * 0.902, heightPx * 0.018],
      [widthPx * 0.93, 0],
      [widthPx, 0],
      [widthPx, heightPx * 0.17],
    ],
    '#0b4a8b'
  );

  // 3. Bottom-Right Geometric Corner Triangles
  drawPolygon(
    ctx,
    [
      [widthPx * 0.938, heightPx * 0.555],
      [widthPx, heightPx * 0.535],
      [widthPx, heightPx * 0.655],
    ],
    '#0b4a8b'
  );
  drawPolygon(
    ctx,
    [
      [widthPx * 0.938, heightPx * 0.555],
      [widthPx, heightPx * 0.655],
      [widthPx * 0.892, heightPx * 0.825],
    ],
    '#e5ded6'
  );
  drawPolygon(
    ctx,
    [
      [widthPx, heightPx * 0.655],
      [widthPx, heightPx],
      [widthPx * 0.895, heightPx],
      [widthPx * 0.892, heightPx * 0.825],
    ],
    '#f7941d'
  );
  drawPolygon(
    ctx,
    [
      [widthPx * 0.892, heightPx * 0.825],
      [widthPx * 0.902, heightPx],
      [widthPx * 0.778, heightPx],
    ],
    '#0b4a8b'
  );

  // 4. Top-Center Minimalist Emblem & School Name (NO SD/Pemda Logo)
  const emblemY = isLandscape ? heightPx * 0.055 : heightPx * 0.065;
  drawMinimalAcademicEmblem(ctx, widthPx / 2, emblemY, minDim / 950);

  ctx.fillStyle = '#0b355e';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.font = `700 ${Math.round(minDim * 0.022)}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(
    meta.schoolName.toUpperCase(),
    widthPx / 2,
    emblemY + (minDim / 950) * 42
  );

  // 5. Center Title, Subject & Academic Identity Strip
  const { mainTitle, parenthetical } = splitCoverTitle(meta.title);
  let cursorY = isLandscape ? heightPx * 0.21 : heightPx * 0.215;

  if (meta.bookLabel) {
    ctx.fillStyle = '#b45309';
    ctx.font = `700 ${Math.round(minDim * 0.0175)}px "Plus Jakarta Sans", Arial, sans-serif`;
    ctx.fillText(meta.bookLabel.toUpperCase(), widthPx / 2, cursorY);
    cursorY += minDim * 0.036;
  }

  const titleFontSize = Math.round(minDim * (mainTitle.length > 34 ? 0.044 : 0.055));
  ctx.fillStyle = '#0b355e';
  ctx.font = `800 ${titleFontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  const titleLines = wrapTextLines(ctx, mainTitle, widthPx * 0.68).slice(0, 3);
  for (const line of titleLines) {
    ctx.fillText(line, widthPx / 2, cursorY);
    cursorY += titleFontSize * 1.15;
  }

  if (parenthetical) {
    ctx.fillText(parenthetical, widthPx / 2, cursorY);
    cursorY += titleFontSize * 1.25;
  } else {
    cursorY += minDim * 0.012;
  }

  if (meta.subjectName) {
    const subFontSize = Math.round(minDim * 0.023);
    ctx.fillStyle = '#0b355e';
    ctx.font = `700 ${subFontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
    ctx.fillText(meta.subjectName.toUpperCase(), widthPx / 2, cursorY + minDim * 0.008);
    cursorY += subFontSize * 1.65;
  }

  // Class, Semester & Academic Year cleanly presented under subject
  const scopeFontSize = Math.round(minDim * 0.018);
  ctx.fillStyle = '#334155';
  ctx.font = `600 ${scopeFontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(
    `${meta.className}  ·  ${meta.semesterLabel}  ·  Tahun Ajaran ${meta.yearName}`,
    widthPx / 2,
    cursorY + minDim * 0.004
  );

  // 6. Center Clean Books & Clock Illustration
  const illusY = isLandscape
    ? Math.max(cursorY + minDim * 0.16, heightPx * 0.61)
    : Math.max(cursorY + minDim * 0.18, heightPx * 0.56);
  const illusScale = (minDim / 950) * (isLandscape ? 1.18 : 1.08);
  drawBooksAndClockIllustration(ctx, widthPx / 2, illusY, illusScale);

  // 7. Bottom-Left Orange Circle + 3 Vertical Navy Accent Lines + Author & Document Identity
  const circleX = widthPx * 0.088;
  const circleY = isLandscape ? heightPx * 0.685 : heightPx * 0.755;
  const circleR = minDim * 0.044;

  ctx.fillStyle = '#f7941d';
  ctx.beginPath();
  ctx.arc(circleX, circleY, circleR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0b355e';
  ctx.lineWidth = Math.max(2.2, minDim * 0.0032);
  ctx.beginPath();
  ctx.moveTo(circleX - circleR * 0.48, circleY - circleR * 0.42);
  ctx.lineTo(circleX - circleR * 0.48, circleY + circleR * 1.55);
  ctx.moveTo(circleX, circleY + circleR * 0.08);
  ctx.lineTo(circleX, circleY + circleR * 1.55);
  ctx.moveTo(circleX + circleR * 0.62, circleY + circleR * 0.72);
  ctx.lineTo(circleX + circleR * 0.62, circleY + circleR * 1.55);
  ctx.stroke();

  const textLeftX = widthPx * 0.065;
  let infoY = circleY + circleR * 1.85;
  const smallSize = Math.round(minDim * 0.017);
  const boldAuthorSize = Math.round(minDim * 0.0225);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0b355e';
  ctx.font = `500 ${smallSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText('Disusun oleh:', textLeftX, infoY);
  infoY += smallSize * 1.38;

  ctx.font = `700 ${boldAuthorSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(meta.teacherName, textLeftX, infoY);
  infoY += boldAuthorSize * 1.28;

  ctx.font = `700 ${Math.round(minDim * 0.0195)}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.fillText(meta.teacherRoleLabel, textLeftX, infoY);
  infoY += boldAuthorSize * 1.25;

  const cleanNip = formatTeacherNipOnly(meta.teacherNip);
  ctx.fillStyle = '#334155';
  ctx.font = `500 ${Math.round(minDim * 0.0155)}px "Plus Jakarta Sans", Arial, sans-serif`;
  if (cleanNip) {
    ctx.fillText(`NIP. ${cleanNip}`, textLeftX, infoY);
    infoY += smallSize * 1.22;
  }
  ctx.fillText(
    `${meta.className} · ${meta.semesterLabel} · TA ${meta.yearName}`,
    textLeftX,
    infoY
  );
  infoY += smallSize * 1.18;
  ctx.fillText(meta.schoolName, textLeftX, infoY);

  const dataUrl = canvas.toDataURL('image/png');
  const base64 = dataUrl.split(',')[1] || '';
  const bin = atob(base64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return { dataUrl, bytes, widthPx, heightPx };
}
