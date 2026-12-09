import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';

export type MenuItem =
  | {
      type?: 'item';
      label: string;
      onSelect: () => void;
      icon?: ReactNode;
      danger?: boolean;
      disabled?: boolean;
      shortcut?: string;
    }
  | { type: 'separator' };

interface MenuProps {
  label: string;
  items: MenuItem[];
  icon?: ReactNode;
  align?: 'start' | 'end';
  variant?: 'ghost' | 'icon' | 'soft';
  className?: string;
}

interface MenuPosition {
  top: number;
  left: number;
}

/**
 * Menu panels live in a body-level portal with fixed positioning: overflow
 * containers can no longer clip them, and they flip above the trigger when
 * there is not enough space below.
 */
export function Menu({ label, items, icon, align = 'end', variant = 'ghost', className }: MenuProps) {
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<MenuPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const menuId = useId();

  const updatePosition = useCallback(() => {
    const trigger = triggerRef.current;
    const panel = panelRef.current;
    if (!trigger || !panel) return;

    const margin = 8;
    const gap = 6;
    const rect = trigger.getBoundingClientRect();
    const width = panel.offsetWidth;
    const height = panel.offsetHeight;

    let left = align === 'end' ? rect.right - width : rect.left;
    left = Math.min(Math.max(margin, left), Math.max(margin, window.innerWidth - width - margin));

    let top = rect.bottom + gap;
    if (top + height > window.innerHeight - margin) {
      const above = rect.top - gap - height;
      top = above >= margin ? above : Math.max(margin, window.innerHeight - height - margin);
    }

    setPosition({ top, left });
  }, [align]);

  const focusItem = useCallback((edge: 'first' | 'last' | 'next' | 'previous') => {
    const enabled = itemRefs.current.filter(
      (item): item is HTMLButtonElement => item !== null && !item.disabled,
    );
    if (enabled.length === 0) return;

    if (edge === 'first') {
      enabled[0]?.focus({ preventScroll: true });
      return;
    }
    if (edge === 'last') {
      enabled.at(-1)?.focus({ preventScroll: true });
      return;
    }

    const current = enabled.indexOf(document.activeElement as HTMLButtonElement);
    const delta = edge === 'next' ? 1 : -1;
    const next = current === -1 ? 0 : (current + delta + enabled.length) % enabled.length;
    enabled[next]?.focus({ preventScroll: true });
  }, []);

  const close = useCallback((restoreFocus = false) => {
    setOpen(false);
    setPosition(null);
    if (restoreFocus) {
      window.requestAnimationFrame(() => triggerRef.current?.focus({ preventScroll: true }));
    }
  }, []);

  useEffect(() => {
    if (!open) return;

    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (triggerRef.current?.contains(target) || panelRef.current?.contains(target)) return;
      close();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(true);
    };

    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, close]);

  useLayoutEffect(() => {
    if (!open) return;
    updatePosition();
    focusItem('first');
  }, [open, updatePosition, focusItem]);

  useEffect(() => {
    if (!open) return;
    const onViewportChange = () => updatePosition();
    window.addEventListener('resize', onViewportChange);
    window.addEventListener('scroll', onViewportChange, true);
    return () => {
      window.removeEventListener('resize', onViewportChange);
      window.removeEventListener('scroll', onViewportChange, true);
    };
  }, [open, updatePosition]);

  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      setOpen(true);
    }
  };

  const onPanelKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      focusItem('next');
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      focusItem('previous');
    } else if (event.key === 'Home') {
      event.preventDefault();
      focusItem('first');
    } else if (event.key === 'End') {
      event.preventDefault();
      focusItem('last');
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close(true);
    } else if (event.key === 'Tab') {
      close();
    }
  };

  return (
    <div className={cn('menu', className)}>
      <button
        ref={triggerRef}
        type="button"
        className={cn(
          'menu__trigger',
          variant === 'icon' && 'icon-btn icon-btn--sm',
          variant === 'ghost' && 'menu__trigger--ghost',
          variant === 'soft' && 'menu__trigger--soft',
        )}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        onClick={() => setOpen((value) => !value)}
        onKeyDown={onTriggerKeyDown}
      >
        {variant === 'icon' ? <MoreHorizontal size={17} /> : icon}
        {variant !== 'icon' ? <span>{label}</span> : null}
        {variant !== 'icon' ? <ChevronDown size={14} aria-hidden="true" /> : null}
      </button>

      {open
        ? createPortal(
            <div
              ref={panelRef}
              id={menuId}
              className={cn('menu__panel', `menu__panel--${align}`)}
              role="menu"
              aria-label={label}
              style={
                position
                  ? { top: position.top, left: position.left }
                  : { top: 0, left: 0, visibility: 'hidden' }
              }
              onKeyDown={onPanelKeyDown}
            >
              {items.map((item, index) =>
                item.type === 'separator' ? (
                  <div key={`separator-${index}`} className="menu__separator" role="separator" />
                ) : (
                  <button
                    key={`${item.label}-${index}`}
                    ref={(node) => {
                      itemRefs.current[index] = node;
                    }}
                    type="button"
                    role="menuitem"
                    tabIndex={-1}
                    className={cn('menu__item', item.danger && 'is-danger')}
                    disabled={item.disabled}
                    onClick={() => {
                      item.onSelect();
                      close(true);
                    }}
                  >
                    {item.icon ? <span className="menu__item-icon">{item.icon}</span> : null}
                    <span className="menu__item-label">{item.label}</span>
                    {item.shortcut ? (
                      <span className="menu__item-shortcut">{item.shortcut}</span>
                    ) : null}
                  </button>
                ),
              )}
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
