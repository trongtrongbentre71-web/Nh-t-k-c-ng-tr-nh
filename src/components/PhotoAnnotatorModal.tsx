import React, { useEffect, useRef, useState } from 'react';
import { Calendar, Check, Eraser, PenTool, RotateCcw, X } from 'lucide-react';
import type { MediaAsset } from '../types/construction';

interface PhotoAnnotatorModalProps {
  media: MediaAsset;
  onClose: () => void;
  onSaveAnnotated: (mediaId: string, dataUrl: string) => Promise<void>;
}

export const PhotoAnnotatorModal: React.FC<PhotoAnnotatorModalProps> = ({
  media,
  onClose,
  onSaveAnnotated,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [stampEnabled, setStampEnabled] = useState(true);
  const [stampNote, setStampNote] = useState(
    `${media.workDate} · ${media.categoryName || 'Hiện trường'} · ${media.zone || ''}`.replace(/ · $/, ''),
  );
  const [drawColor, setDrawColor] = useState('#DC2626');
  const [isDrawing, setIsDrawing] = useState(false);
  const [strokes, setStrokes] = useState<Array<{ color: string; points: Array<{ x: number; y: number }> }>>([]);
  const [imgLoaded, setImgLoaded] = useState<HTMLImageElement | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => setImgLoaded(img);
    img.onerror = () => setError('Không thể nạp ảnh gốc vào khung khoanh vùng.');
    img.src = media.originalUrl;
  }, [media.originalUrl]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !imgLoaded) return;
    const maxW = 920;
    const scale = Math.min(maxW / imgLoaded.naturalWidth, 1);
    const w = Math.round(imgLoaded.naturalWidth * scale);
    const h = Math.round(imgLoaded.naturalHeight * scale);
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(imgLoaded, 0, 0, w, h);

    // Draw strokes
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = Math.max(3, Math.round(w / 180));
    for (const s of strokes) {
      if (s.points.length < 2) continue;
      ctx.strokeStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      ctx.stroke();
    }

    // Draw non-destructive date & site stamp on copy
    if (stampEnabled && stampNote.trim()) {
      const barH = Math.max(36, Math.round(h * 0.08));
      ctx.fillStyle = 'rgba(15, 41, 74, 0.84)';
      ctx.fillRect(0, h - barH, w, barH);
      ctx.fillStyle = '#FFFFFF';
      const fontSize = Math.max(13, Math.round(barH * 0.42));
      ctx.font = `600 ${fontSize}px "Be Vietnam Pro", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(stampNote.trim(), 14, h - barH / 2);
    }
  }, [imgLoaded, strokes, stampEnabled, stampNote]);

  const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getCanvasPoint(e);
    setIsDrawing(true);
    setStrokes((prev) => [...prev, { color: drawColor, points: [pt] }]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const pt = getCanvasPoint(e);
    setStrokes((prev) => {
      if (prev.length === 0) return prev;
      const copy = [...prev];
      const last = copy[copy.length - 1];
      copy[copy.length - 1] = { ...last, points: [...last.points, pt] };
      return copy;
    });
  };

  const handlePointerUp = () => {
    setIsDrawing(false);
  };

  const handleSave = async () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    setSaving(true);
    setError('');
    try {
      const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
      await onSaveAnnotated(media.id, dataUrl);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Lưu bản sao chú thích thất bại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Khoanh vùng và đóng dấu ngày giờ trên bản sao ảnh"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-4xl w-full max-h-[92vh] flex flex-col overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Khoanh vùng & Đóng dấu trên bản sao
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tệp gốc ({media.originalFileName}) luôn được giữ nguyên vẹn. Mọi nét vẽ và dấu ngày chỉ áp dụng trên bản sao.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng khung chú thích ảnh"
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 overflow-y-auto space-y-4 flex-1 bg-slate-50">
          <div className="flex flex-wrap items-center gap-3 bg-white border border-slate-200 rounded-xl p-3">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <PenTool className="w-4 h-4 text-[#0F294A]" />
              <span>Màu nét vẽ:</span>
              {['#DC2626', '#D97706', '#16A34A', '#2563EB'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setDrawColor(c)}
                  aria-label={`Chọn màu ${c}`}
                  className={`w-7 h-7 rounded-full border-2 ${drawColor === c ? 'border-slate-900 scale-110' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <button
              type="button"
              onClick={() => setStrokes((prev) => prev.slice(0, -1))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Hoàn tác
            </button>
            <button
              type="button"
              onClick={() => setStrokes([])}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50"
            >
              <Eraser className="w-3.5 h-3.5" />
              Xóa nét
            </button>

            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 ml-auto cursor-pointer">
              <input
                type="checkbox"
                checked={stampEnabled}
                onChange={(e) => setStampEnabled(e.target.checked)}
                className="rounded border-slate-300"
              />
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Đóng dấu ngày & vị trí
            </label>
          </div>

          {stampEnabled && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">
                Nội dung dấu chân ảnh (ngày thi công / hạng mục / vị trí)
              </label>
              <input
                type="text"
                value={stampNote}
                onChange={(e) => setStampNote(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0F294A]"
              />
            </div>
          )}

          {error && (
            <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
              {error}
            </p>
          )}

          <div className="bg-slate-900 rounded-xl overflow-hidden flex items-center justify-center p-2">
            <canvas
              ref={canvasRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerCancel={handlePointerUp}
              className="max-w-full max-h-[52vh] touch-none cursor-crosshair rounded"
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-3 px-5 py-3.5 border-t border-slate-200 bg-white">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Hủy
          </button>
          <button
            type="button"
            disabled={saving || !imgLoaded}
            onClick={handleSave}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0F294A] rounded-lg hover:bg-[#163B68] disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            {saving ? 'Đang lưu bản sao...' : 'Lưu bản sao chú thích'}
          </button>
        </div>
      </div>
    </div>
  );
};
