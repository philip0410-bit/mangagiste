import React, { useEffect, useRef, useState } from 'react';
import { X, ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Info } from 'lucide-react';
import { pushBackHandler } from '../utils/backHandlers';

interface ImageViewerProps {
  images: string[];
  startIndex?: number;
  title?: string;
  captions?: string[];
  onClose: () => void;
  onOpenDetails?: () => void;
}

const MIN_SCALE = 1;
const MAX_SCALE = 6;

/**
 * Visionneuse plein écran : pincer pour zoomer, double-tap pour zoom rapide,
 * glisser pour déplacer l'image zoomée, glisser (sans zoom) pour passer à
 * l'image suivante. Molette + clavier sur PC.
 */
export const ImageViewer: React.FC<ImageViewerProps> = ({
  images,
  startIndex = 0,
  title,
  captions,
  onClose,
  onOpenDetails,
}) => {
  const [index, setIndex] = useState(Math.min(startIndex, Math.max(0, images.length - 1)));
  const [view, setView] = useState({ scale: 1, x: 0, y: 0 });
  const viewRef = useRef(view);
  viewRef.current = view;
  const stageRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const gesture = useRef<{
    startDist: number;
    startScale: number;
    startX: number;
    startY: number;
    startView: { scale: number; x: number; y: number };
    moved: boolean;
  } | null>(null);
  const lastTap = useRef(0);

  useEffect(() => pushBackHandler(onClose), [onClose]);

  const count = images.length;
  const go = (delta: number) => {
    if (count <= 1) return;
    setView({ scale: 1, x: 0, y: 0 });
    setIndex((i) => (i + delta + count) % count);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === '+' || e.key === '=') zoomBy(1.4);
      else if (e.key === '-') zoomBy(1 / 1.4);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count]);

  const clamp = (v: { scale: number; x: number; y: number }) => {
    const scale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale));
    const el = stageRef.current;
    if (!el || scale === 1) return { scale, x: 0, y: 0 };
    const maxX = (el.clientWidth * (scale - 1)) / 2;
    const maxY = (el.clientHeight * (scale - 1)) / 2;
    return {
      scale,
      x: Math.min(maxX, Math.max(-maxX, v.x)),
      y: Math.min(maxY, Math.max(-maxY, v.y)),
    };
  };

  const zoomBy = (factor: number, cx?: number, cy?: number) => {
    const el = stageRef.current;
    const v = viewRef.current;
    const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, v.scale * factor));
    if (!el) return setView(clamp({ ...v, scale: newScale }));
    const rect = el.getBoundingClientRect();
    // point de zoom relatif au centre de la zone
    const px = (cx ?? rect.left + rect.width / 2) - rect.left - rect.width / 2;
    const py = (cy ?? rect.top + rect.height / 2) - rect.top - rect.height / 2;
    const k = newScale / v.scale;
    setView(clamp({ scale: newScale, x: px - (px - v.x) * k, y: py - (py - v.y) * k }));
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    if (pts.length === 2) {
      gesture.current = {
        startDist: Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1,
        startScale: viewRef.current.scale,
        startX: (pts[0].x + pts[1].x) / 2,
        startY: (pts[0].y + pts[1].y) / 2,
        startView: { ...viewRef.current },
        moved: true,
      };
    } else if (pts.length === 1) {
      gesture.current = {
        startDist: 0,
        startScale: viewRef.current.scale,
        startX: e.clientX,
        startY: e.clientY,
        startView: { ...viewRef.current },
        moved: false,
      };
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const pts = [...pointers.current.values()];
    const g = gesture.current;
    if (pts.length >= 2) {
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y) || 1;
      const el = stageRef.current;
      const rect = el?.getBoundingClientRect();
      const newScale = Math.min(MAX_SCALE, Math.max(MIN_SCALE, g.startScale * (dist / g.startDist)));
      const cx = (pts[0].x + pts[1].x) / 2;
      const cy = (pts[0].y + pts[1].y) / 2;
      const px = rect ? g.startX - rect.left - rect.width / 2 : 0;
      const py = rect ? g.startY - rect.top - rect.height / 2 : 0;
      const k = newScale / g.startView.scale;
      setView(
        clamp({
          scale: newScale,
          x: px - (px - g.startView.x) * k + (cx - g.startX),
          y: py - (py - g.startView.y) * k + (cy - g.startY),
        })
      );
    } else if (pts.length === 1) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      if (Math.abs(dx) + Math.abs(dy) > 6) g.moved = true;
      if (g.startView.scale > 1) {
        setView(clamp({ scale: g.startView.scale, x: g.startView.x + dx, y: g.startView.y + dy }));
      }
    }
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const g = gesture.current;
    const wasSingle = pointers.current.size === 1;
    pointers.current.delete(e.pointerId);
    if (!g) return;

    if (wasSingle) {
      const dx = e.clientX - g.startX;
      const dy = e.clientY - g.startY;
      // balayage horizontal sans zoom = image suivante / précédente
      if (g.startView.scale === 1 && g.moved && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        go(dx < 0 ? 1 : -1);
      } else if (!g.moved) {
        // double tap / double clic = zoom rapide
        const now = Date.now();
        if (now - lastTap.current < 300) {
          if (viewRef.current.scale > 1) setView({ scale: 1, x: 0, y: 0 });
          else zoomBy(2.5, e.clientX, e.clientY);
          lastTap.current = 0;
        } else {
          lastTap.current = now;
        }
      }
    }
    if (pointers.current.size === 0) gesture.current = null;
    else {
      // un doigt reste : repart sur un déplacement simple
      const rest = [...pointers.current.values()][0];
      gesture.current = {
        startDist: 0,
        startScale: viewRef.current.scale,
        startX: rest.x,
        startY: rest.y,
        startView: { ...viewRef.current },
        moved: true,
      };
    }
  };

  const onWheel = (e: React.WheelEvent) => {
    zoomBy(e.deltaY < 0 ? 1.2 : 1 / 1.2, e.clientX, e.clientY);
  };

  const current = images[index];
  const caption = captions?.[index];

  return (
    <div className="fixed inset-0 z-[80] bg-black flex flex-col select-none">
      <div className="flex items-center justify-between gap-2 px-3 py-3 bg-gradient-to-b from-black/80 to-transparent absolute top-0 inset-x-0 z-10">
        <button
          onClick={onClose}
          className="w-10 h-10 rounded-full bg-white/10 flex items-center justify-center text-white shrink-0"
          aria-label="Fermer"
        >
          <X size={20} />
        </button>
        <div className="min-w-0 text-center flex-1">
          {title && <p className="text-white text-sm font-semibold truncate">{title}</p>}
          {count > 1 && <p className="text-white/60 text-xs">{index + 1} / {count}</p>}
        </div>
        <div className="flex gap-2 shrink-0">
          <button
            onClick={() => zoomBy(1 / 1.4)}
            className="w-10 h-10 rounded-full bg-white/10 hidden sm:flex items-center justify-center text-white"
            aria-label="Dézoomer"
          >
            <ZoomOut size={18} />
          </button>
          <button
            onClick={() => zoomBy(1.4)}
            className="w-10 h-10 rounded-full bg-white/10 hidden sm:flex items-center justify-center text-white"
            aria-label="Zoomer"
          >
            <ZoomIn size={18} />
          </button>
          {onOpenDetails && (
            <button
              onClick={onOpenDetails}
              className="w-10 h-10 rounded-full bg-primary flex items-center justify-center text-white"
              aria-label="Fiche"
            >
              <Info size={18} />
            </button>
          )}
        </div>
      </div>

      <div
        ref={stageRef}
        className="flex-1 overflow-hidden relative"
        style={{ touchAction: 'none' }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onWheel={onWheel}
      >
        {current && (
          <img
            src={current}
            alt={title || ''}
            draggable={false}
            className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            style={{
              transform: `translate(${view.x}px, ${view.y}px) scale(${view.scale})`,
              transition: gesture.current ? 'none' : 'transform 0.15s ease-out',
            }}
          />
        )}
        {count > 1 && (
          <>
            <button
              onClick={(e) => { e.stopPropagation(); go(-1); }}
              onPointerDown={(e) => e.stopPropagation()}
              className="hidden sm:flex absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 items-center justify-center text-white"
              aria-label="Précédent"
            >
              <ChevronLeft size={22} />
            </button>
            <button
              onClick={(e) => { e.stopPropagation(); go(1); }}
              onPointerDown={(e) => e.stopPropagation()}
              className="hidden sm:flex absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-white/10 items-center justify-center text-white"
              aria-label="Suivant"
            >
              <ChevronRight size={22} />
            </button>
          </>
        )}
      </div>

      {caption && (
        <div className="absolute bottom-0 inset-x-0 px-4 py-4 bg-gradient-to-t from-black/80 to-transparent text-center">
          <p className="text-white text-sm font-medium">{caption}</p>
        </div>
      )}
    </div>
  );
};
