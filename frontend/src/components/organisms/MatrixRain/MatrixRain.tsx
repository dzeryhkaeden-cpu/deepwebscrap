import { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { useReducedMotion } from '@/hooks';

export interface MatrixRainProps {
  /** Anime la pluie de glyphes ; sinon le canvas reste vide. */
  active?: boolean;
  /** Colonnes par 100 px de largeur. */
  density?: number;
  fontSize?: number;
  /** Intervalle entre deux pas d'animation (ms). */
  speed?: number;
  /** Opacité globale du calque. */
  opacity?: number;
  glyphs?: string;
  className?: string;
}

const DEFAULT_GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノ01';

function rgbTriplet(value: string, fallback: string, alpha = 1): string {
  const parts = value.trim().split(/[\s,]+/).filter(Boolean);
  const channels = parts.length >= 3 ? parts.slice(0, 3) : fallback.split(' ');
  return `rgba(${channels.join(', ')}, ${alpha})`;
}

/**
 * Pluie de glyphes « matrix » purement décorative (`aria-hidden`) : aucun
 * texte porteur d'information, animation coupée si `prefers-reduced-motion`.
 * Le canvas est ignoré par les technologies d'assistance et ne capte aucun
 * événement (pointer-events-none).
 */
export function MatrixRain({
  active = true,
  density = 0.8,
  fontSize = 14,
  speed = 55,
  opacity = 0.28,
  glyphs = DEFAULT_GLYPHS,
  className,
}: MatrixRainProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const reduced = useReducedMotion();
  const animated = active && !reduced;

  useEffect(() => {
    if (!animated) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const context = canvas.getContext('2d');
    if (!context) return;

    const styles = getComputedStyle(document.documentElement);
    const glyphColor = rgbTriplet(
      styles.getPropertyValue('--dws-matrix-rgb'),
      '57 255 20',
    );
    const fadeColor = rgbTriplet(
      styles.getPropertyValue('--dws-bg-rgb'),
      '6 10 8',
      0.14,
    );
    const fontFamily =
      styles.getPropertyValue('--dws-font-mono').trim() || 'monospace';

    let width = 0;
    let height = 0;
    let drops: number[] = [];
    let frame = 0;
    let last = 0;

    const resize = (): void => {
      const rect = canvas.getBoundingClientRect();
      width = rect.width || canvas.clientWidth || 0;
      height = rect.height || canvas.clientHeight || 0;
      const ratio = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      context.setTransform(ratio, 0, 0, ratio, 0, 0);

      const columns = Math.max(1, Math.floor((width / 100) * density * 10));
      drops = Array.from({ length: columns }, () => Math.random() * -(height / fontSize));
    };

    const draw = (time: number): void => {
      frame = window.requestAnimationFrame(draw);
      if (time - last < speed) return;
      last = time;

      context.fillStyle = fadeColor;
      context.fillRect(0, 0, width, height);
      context.font = `${fontSize}px ${fontFamily}`;
      context.fillStyle = glyphColor;

      const columnWidth = fontSize * 1.1;
      drops = drops.map((drop, index) => {
        const glyph = glyphs[Math.floor(Math.random() * glyphs.length)] ?? '0';
        context.fillText(glyph, index * columnWidth, drop * fontSize);
        if (drop * fontSize > height && Math.random() > 0.975) return 0;
        return drop + 1;
      });
    };

    resize();
    frame = window.requestAnimationFrame(draw);

    window.addEventListener('resize', resize);
    return () => {
      window.cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [animated, density, fontSize, glyphs, speed]);

  return (
    <div
      aria-hidden="true"
      data-animated={animated ? '' : undefined}
      className={cn('pointer-events-none relative overflow-hidden', className)}
    >
      <canvas
        ref={canvasRef}
        className="block size-full"
        style={{ opacity: animated ? opacity : 0 }}
      />
    </div>
  );
}
