import React, { useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenTool, X } from 'lucide-react';

interface SignaturePadModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  onApply: (pngDataUrl: string) => void;
}

export function SignaturePadModal({ open, title, subtitle, onClose, onApply }: SignaturePadModalProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawingRef = useRef(false);
  const lastPointRef = useRef<{ x: number; y: number } | null>(null);
  const [inkColor, setInkColor] = useState<'#0f172a' | '#1e3a8a'>('#0f172a');
  const [strokeWidth, setStrokeWidth] = useState<number>(2.8);
  const [hasStroke, setHasStroke] = useState(false);

  useEffect(() => {
    if (!open) return;
    setHasStroke(false);
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }, [open]);

  if (!open) return null;

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drawingRef.current = true;
    const pt = getPoint(e);
    lastPointRef.current = pt;
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) {
      ctx.fillStyle = inkColor;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, strokeWidth / 2, 0, Math.PI * 2);
      ctx.fill();
      setHasStroke(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const last = lastPointRef.current;
    if (!canvas || !ctx || !last) return;
    const pt = getPoint(e);
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = strokeWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(last.x, last.y);
    ctx.quadraticCurveTo(last.x, last.y, (last.x + pt.x) / 2, (last.y + pt.y) / 2);
    ctx.lineTo(pt.x, pt.y);
    ctx.stroke();
    lastPointRef.current = pt;
    setHasStroke(true);
  };

  const handlePointerUp = () => {
    drawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleClear = () => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasStroke(false);
  };

  const handleApply = () => {
    const src = canvasRef.current;
    if (!src || !hasStroke) return;
    // Trim transparent margins tightly so signature fits PDF/DOCX cleanly
    const ctx = src.getContext('2d');
    if (!ctx) return;
    const { width, height } = src;
    const imgData = ctx.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const alpha = imgData[(y * width + x) * 4 + 3];
        if (alpha > 8) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX <= minX || maxY <= minY) return;
    const pad = 12;
    const sx = Math.max(0, minX - pad);
    const sy = Math.max(0, minY - pad);
    const sw = Math.min(width - sx, maxX - minX + 1 + pad * 2);
    const sh = Math.min(height - sy, maxY - minY + 1 + pad * 2);

    const out = document.createElement('canvas');
    out.width = 420;
    out.height = Math.max(120, Math.round((sh / sw) * 420));
    const octx = out.getContext('2d');
    if (!octx) return;
    octx.clearRect(0, 0, out.width, out.height);
    octx.drawImage(src, sx, sy, sw, sh, 0, 0, out.width, out.height);
    onApply(out.toDataURL('image/png'));
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="sigpad-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-start justify-between gap-3 border-b border-slate-100 pb-3 dark:border-slate-800">
          <div>
            <h3 id="sigpad-title" className="flex items-center gap-2 text-sm font-bold text-slate-900 dark:text-slate-50">
              <PenTool className="h-4 w-4 text-brand" /> {title}
            </h3>
            {subtitle && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Tutup pad tanda tangan"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mb-3 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-600 dark:text-slate-400">Tinta:</span>
            <button
              type="button"
              onClick={() => setInkColor('#0f172a')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                inkColor === '#0f172a'
                  ? 'border-slate-900 bg-slate-900 text-white'
                  : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Hitam Resmi
            </button>
            <button
              type="button"
              onClick={() => setInkColor('#1e3a8a')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-medium ${
                inkColor === '#1e3a8a'
                  ? 'border-blue-900 bg-blue-900 text-white'
                  : 'border-slate-300 text-slate-700 dark:border-slate-700 dark:text-slate-300'
              }`}
            >
              Biru Pena
            </button>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-600 dark:text-slate-400">Ketebalan:</span>
            <select
              value={strokeWidth}
              onChange={(e) => setStrokeWidth(Number(e.target.value))}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs dark:border-slate-700 dark:bg-slate-950"
            >
              <option value={2}>Tipis</option>
              <option value={2.8}>Sedang</option>
              <option value={4}>Tebal</option>
            </select>
          </div>
        </div>

        <div className="relative overflow-hidden rounded-xl border-2 border-dashed border-slate-300 bg-white dark:border-slate-700">
          <canvas
            ref={canvasRef}
            width={680}
            height={260}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            className="h-52 w-full cursor-crosshair touch-none bg-white"
          />
          {!hasStroke && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-xs text-slate-400">
              Goreskan tanda tangan di area putih ini menggunakan mouse, touchpad, atau layar sentuh
            </div>
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleClear}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <Eraser className="h-3.5 w-3.5" /> Bersihkan Kanvas
          </button>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={!hasStroke}
              onClick={handleApply}
              className="btn-brand inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold disabled:opacity-50"
            >
              <Check className="h-3.5 w-3.5" /> Terapkan Tanda Tangan
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function drawCurvedText(
  ctx: CanvasRenderingContext2D,
  text: string,
  cx: number,
  cy: number,
  radius: number,
  startAngle: number,
  stepAngle: number,
  clockwise: boolean
) {
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const angle = clockwise ? startAngle + i * stepAngle : startAngle - i * stepAngle;
    ctx.save();
    ctx.rotate(angle);
    ctx.translate(0, clockwise ? -radius : radius);
    ctx.fillText(ch, 0, 0);
    ctx.restore();
  }
  ctx.restore();
}

export function generateOfficialStampPngDataUrl(schoolName = 'SD NEGERI PONCOL 3', regencyName = 'MAGETAN'): string {
  const size = 320;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const cx = size / 2;
  const cy = size / 2;
  const ink = '#1e3a8a';

  ctx.clearRect(0, 0, size, size);
  ctx.strokeStyle = ink;
  ctx.fillStyle = ink;

  // Outer double rings
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 144, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 136, 0, Math.PI * 2);
  ctx.stroke();

  // Inner circle
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, 86, 0, Math.PI * 2);
  ctx.stroke();

  // Horizontal separator lines inside inner circle
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - 78, cy - 22);
  ctx.lineTo(cx + 78, cy - 22);
  ctx.moveTo(cx - 78, cy + 22);
  ctx.lineTo(cx + 78, cy + 22);
  ctx.stroke();

  // Curved top & bottom ring labels
  const cleanRegency = regencyName.replace(/^Kab\.\s*/i, '').trim().toUpperCase() || 'MAGETAN';
  const topText = `PEMERINTAH KABUPATEN ${cleanRegency}`;
  ctx.font = 'bold 15px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const topSpan = Math.min(Math.PI * 1.15, topText.length * 0.13);
  drawCurvedText(
    ctx,
    topText,
    cx,
    cy,
    112,
    -topSpan / 2,
    topText.length > 1 ? topSpan / (topText.length - 1) : 0,
    true
  );

  const bottomText = schoolName.toUpperCase().slice(0, 24);
  const bottomSpan = Math.min(Math.PI * 0.95, bottomText.length * 0.14);
  ctx.font = 'bold 16px "Plus Jakarta Sans", Arial, sans-serif';
  drawCurvedText(
    ctx,
    bottomText,
    cx,
    cy,
    112,
    bottomSpan / 2,
    bottomText.length > 1 ? bottomSpan / (bottomText.length - 1) : 0,
    false
  );

  // Side stars
  ctx.font = 'bold 18px Arial, sans-serif';
  ctx.fillText('★', cx - 112, cy + 2);
  ctx.fillText('★', cx + 112, cy + 2);

  // Center text
  ctx.font = 'bold 13px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('DINAS PENDIDIKAN', cx, cy - 42);

  ctx.font = 'bold 21px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText('SDN PONCOL 3', cx, cy + 1);

  ctx.font = 'bold 12px "Plus Jakarta Sans", Arial, sans-serif';
  ctx.fillText(`KEC. PONCOL · ${cleanRegency}`, cx, cy + 43);

  return canvas.toDataURL('image/png');
}
