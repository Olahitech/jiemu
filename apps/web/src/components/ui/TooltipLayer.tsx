import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/cn';

type TooltipSide = 'top' | 'bottom' | 'left' | 'right';

interface TooltipAnchor {
  text: string;
  side: TooltipSide;
  rect: DOMRect;
}

interface TooltipPosition {
  top: number;
  left: number;
  side: TooltipSide;
}

function readSide(value: string | null): TooltipSide {
  return value === 'top' || value === 'left' || value === 'right' ? value : 'bottom';
}

/**
 * Renders every `[data-tooltip]` hint in a body-level fixed layer, so hints
 * never get clipped by cards, panels or any other overflow container.
 */
export function TooltipLayer() {
  const [anchor, setAnchor] = useState<TooltipAnchor | null>(null);
  const [position, setPosition] = useState<TooltipPosition | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const anchorRef = useRef<TooltipAnchor | null>(null);

  useEffect(() => {
    anchorRef.current = anchor;
  }, [anchor]);

  useEffect(() => {
    let timer = 0;

    const targetFrom = (node: EventTarget | null): HTMLElement | null => {
      return node instanceof Element ? node.closest<HTMLElement>('[data-tooltip]') : null;
    };

    const hide = () => {
      window.clearTimeout(timer);
      setAnchor(null);
    };

    const show = (target: HTMLElement, immediate: boolean) => {
      if (target.matches(':disabled') || target.getAttribute('aria-expanded') === 'true') return;
      const text = target.getAttribute('data-tooltip');
      if (!text) return;

      window.clearTimeout(timer);
      const reveal = () => {
        setAnchor({
          text,
          side: readSide(target.getAttribute('data-tooltip-side')),
          rect: target.getBoundingClientRect(),
        });
      };
      if (immediate) reveal();
      else timer = window.setTimeout(reveal, 120);
    };

    const onPointerOver = (event: PointerEvent) => {
      const target = targetFrom(event.target);
      if (!target) return;
      if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
      show(target, false);
    };

    const onPointerOut = (event: PointerEvent) => {
      const target = targetFrom(event.target);
      if (!target) return;
      if (event.relatedTarget instanceof Node && target.contains(event.relatedTarget)) return;
      hide();
    };

    const onFocusIn = (event: FocusEvent) => {
      const target = targetFrom(event.target);
      if (target) show(target, true);
    };

    const onFocusOut = (event: FocusEvent) => {
      if (targetFrom(event.target)) hide();
    };

    const onPointerDown = () => hide();
    const onScroll = () => {
      // A scroll before the hint is visible must not cancel the reveal: the
      // trigger rect is measured when it appears. Only hide a visible hint,
      // otherwise its fixed position would drift away from the trigger.
      if (anchorRef.current) hide();
    };

    document.addEventListener('pointerover', onPointerOver);
    document.addEventListener('pointerout', onPointerOut);
    document.addEventListener('focusin', onFocusIn);
    document.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('pointerover', onPointerOver);
      document.removeEventListener('pointerout', onPointerOut);
      document.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  useEffect(() => {
    if (!anchor) setPosition(null);
  }, [anchor]);

  useLayoutEffect(() => {
    const node = tooltipRef.current;
    if (!anchor || !node) return;

    const margin = 8;
    const gap = 8;
    const width = node.offsetWidth;
    const height = node.offsetHeight;
    const rect = anchor.rect;

    let side = anchor.side;
    let top = 0;
    let left = 0;

    if (side === 'bottom' && rect.bottom + gap + height > window.innerHeight - margin) {
      side = 'top';
    } else if (side === 'top' && rect.top - gap - height < margin) {
      side = 'bottom';
    } else if (side === 'right' && rect.right + gap + width > window.innerWidth - margin) {
      side = 'left';
    } else if (side === 'left' && rect.left - gap - width < margin) {
      side = 'right';
    }

    if (side === 'bottom') {
      top = rect.bottom + gap;
      left = rect.left + rect.width / 2 - width / 2;
    } else if (side === 'top') {
      top = rect.top - gap - height;
      left = rect.left + rect.width / 2 - width / 2;
    } else if (side === 'right') {
      top = rect.top + rect.height / 2 - height / 2;
      left = rect.right + gap;
    } else {
      top = rect.top + rect.height / 2 - height / 2;
      left = rect.left - gap - width;
    }

    left = Math.min(Math.max(margin, left), Math.max(margin, window.innerWidth - width - margin));
    top = Math.min(Math.max(margin, top), Math.max(margin, window.innerHeight - height - margin));

    setPosition({ top, left, side });
  }, [anchor]);

  if (!anchor) return null;

  return createPortal(
    <div
      ref={tooltipRef}
      className={cn('overlay-tooltip', position && `overlay-tooltip--${position.side}`)}
      style={
        position
          ? { top: position.top, left: position.left }
          : { top: 0, left: 0, visibility: 'hidden' }
      }
      role="tooltip"
    >
      {anchor.text}
    </div>,
    document.body,
  );
}
