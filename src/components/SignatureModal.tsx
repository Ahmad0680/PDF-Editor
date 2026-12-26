import React, { useEffect, useRef, useState } from 'react';
import { Trash2, X } from 'lucide-react';
import { containsBengali } from '../utils/pdfOps';

const SAVED_SIGS_KEY = 'folio_saved_signatures_v1';

interface SignatureModalProps {
  open: boolean;
  onClose: () => void;
  onPlace: (dataUrl: string, aspectRatio: number) => void;
}

function loadSavedSignatures(): string[] {
  try {
    const raw = localStorage.getItem(SAVED_SIGS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((s) => typeof s === 'string').slice(0, 6) : [];
  } catch {
    return [];
  }
}

export const SignatureModal: React.FC<SignatureModalProps> = ({ open, onClose, onPlace }) => {
  const [tab, setTab] = useState<'draw' | 'type'>('draw');
  const [inkColor, setInkColor] = useState('#111318');
  const [typedName, setTypedName] = useState('');
  const [hasStroke, setHasStroke] = useState(false);
  const [saved, setSaved] = useState<string[]>([]);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const drawingRef = useRef(false);

  useEffect(() => {
    if (open) {
      setSaved(loadSavedSignatures());
      setHasStroke(false);
      setTypedName('');
      const canvas = canvasRef.current;
      if (canvas) {
        const ctx = canvas.getContext('2d');
        ctx?.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
  }, [open]);

  if (!open) return null;

  const getPos = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current!;
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };

  const handleDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    drawingRef.current = true;
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x, pos.y);
    setHasStroke(true);
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const ctx = canvasRef.current?.getContext('2d');
    if (!ctx) return;
    const pos = getPos(e);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();
  };

  const handleUp = () => {
    drawingRef.current = false;
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height);
    setHasStroke(false);
  };

  const persistSignature = (url: string) => {
    try {
      const next = [url, ...saved.filter((s) => s !== url)].slice(0, 6);
      setSaved(next);
      localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next));
    } catch {
      // ignore quota errors
    }
  };

  const deleteSaved = (url: string) => {
    const next = saved.filter((s) => s !== url);
    setSaved(next);
    try {
      localStorage.setItem(SAVED_SIGS_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const handleConfirm = () => {
    if (tab === 'draw') {
      const canvas = canvasRef.current;
      if (!canvas || !hasStroke) return;
      const url = canvas.toDataURL('image/png');
      persistSignature(url);
      onPlace(url, canvas.width / canvas.height);
      onClose();
      return;
    }

    if (!typedName.trim()) return;
    const off = document.createElement('canvas');
    off.width = 560;
    off.height = 180;
    const ctx = off.getContext('2d');
    if (!ctx) return;
    const isBn = containsBengali(typedName);
    ctx.fillStyle = inkColor;
    ctx.font = isBn
      ? '600 62px "Noto Sans Bengali", sans-serif'
      : 'italic 600 68px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(typedName.trim(), off.width / 2, off.height / 2);
    const url = off.toDataURL('image/png');
    persistSignature(url);
    onPlace(url, off.width / off.height);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Signature"
      className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white dark:bg-[#111520] rounded-2xl border border-[#E2E4E9] dark:border-[#1E2536] shadow-xl overflow-hidden">
        <div className="px-5 h-13 border-b border-[#ECEEF2] dark:border-[#1E2536] flex items-center justify-between">
          <h2 className="text-base font-semibold text-[#111318] dark:text-[#F1F5F9]">Signature</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="h-8 w-8 rounded-lg flex items-center justify-center text-[#6B7280] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center p-0.5 bg-[#F3F4F6] dark:bg-[#181E2E] rounded-lg">
              <button
                type="button"
                onClick={() => setTab('draw')}
                className={`px-3 h-7 text-xs font-medium rounded-md cursor-pointer ${
                  tab === 'draw'
                    ? 'bg-white dark:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9] shadow-xs'
                    : 'text-[#4B5563] dark:text-[#94A3B8]'
                }`}
              >
                Draw
              </button>
              <button
                type="button"
                onClick={() => setTab('type')}
                className={`px-3 h-7 text-xs font-medium rounded-md cursor-pointer ${
                  tab === 'type'
                    ? 'bg-white dark:bg-[#242C40] text-[#111318] dark:text-[#F1F5F9] shadow-xs'
                    : 'text-[#4B5563] dark:text-[#94A3B8]'
                }`}
              >
                Type
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              {['#111318', '#1D4ED8', '#DC2626'].map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setInkColor(hex)}
                  aria-label={`Ink ${hex}`}
                  className={`w-5.5 h-5.5 rounded-full border cursor-pointer ${
                    inkColor === hex
                      ? 'ring-2 ring-[#2563EB] ring-offset-1 dark:ring-offset-[#111520] border-[#94A3B8]'
                      : 'border-[#CBD0DA] dark:border-[#334155]'
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          {tab === 'draw' ? (
            <div className="relative rounded-xl border border-[#CBD0DA] bg-white overflow-hidden">
              <canvas
                ref={canvasRef}
                width={560}
                height={180}
                onPointerDown={handleDown}
                onPointerMove={handleMove}
                onPointerUp={handleUp}
                onPointerCancel={handleUp}
                className="w-full h-40 touch-none cursor-crosshair block"
              />
              {hasStroke && (
                <button
                  type="button"
                  onClick={clearCanvas}
                  className="absolute top-2 right-2 px-2 py-1 text-xs font-medium bg-white border border-[#E2E4E9] rounded-md text-[#4B5563] hover:text-[#111318] cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-xl border border-[#CBD0DA] bg-white p-4 flex items-center justify-center h-40">
              <input
                type="text"
                value={typedName}
                onChange={(e) => setTypedName(e.target.value)}
                placeholder="Your name"
                autoFocus
                className={`w-full text-center bg-transparent outline-none text-4xl ${
                  containsBengali(typedName) ? 'font-semibold' : 'font-serif italic'
                }`}
                style={{
                  color: inkColor,
                  fontFamily: containsBengali(typedName) ? '"Noto Sans Bengali", sans-serif' : undefined,
                }}
              />
            </div>
          )}

          {saved.length > 0 && (
            <div className="flex flex-col gap-2">
              <span className="text-xs font-medium text-[#6B7280] dark:text-[#94A3B8]">Saved</span>
              <div className="grid grid-cols-3 gap-2">
                {saved.map((url, idx) => (
                  <div
                    key={idx}
                    className="group relative h-12 rounded-lg border border-[#E2E4E9] dark:border-[#242C40] bg-white overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onPlace(url, 560 / 180);
                        onClose();
                      }}
                      className="w-full h-full p-1 cursor-pointer hover:bg-[#EFF6FF]"
                      aria-label={`Use saved signature ${idx + 1}`}
                    >
                      <img src={url} alt={`Saved signature ${idx + 1}`} className="w-full h-full object-contain" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSaved(url)}
                      aria-label={`Delete saved signature ${idx + 1}`}
                      className="absolute top-0.5 right-0.5 p-0.5 rounded bg-white/90 text-[#DC2626] opacity-0 group-hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="px-4 h-9 rounded-lg text-sm font-medium text-[#4B5563] dark:text-[#94A3B8] hover:bg-[#F3F4F6] dark:hover:bg-[#1E2536] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleConfirm}
              disabled={tab === 'draw' ? !hasStroke : !typedName.trim()}
              className="px-4 h-9 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-medium disabled:opacity-40 cursor-pointer"
            >
              Insert
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
