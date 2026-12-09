import { useEffect, useRef, type CSSProperties, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent, type ReactNode } from 'react';
import type { SceneObject, TextObject } from '@jiemu/core';
import { cn } from '@/lib/cn';
import { MindmapDiagram } from './MindmapDiagram';
import { ShapeGlyph, ShapeLabel } from './ShapeGlyph';

interface SceneObjectVisualProps {
  object: SceneObject;
  editing?: boolean;
  selectAllOnEdit?: boolean;
  /** 1-based path station badge; omit or 0 to hide. */
  pathIndex?: number;
  onTextCommit?: (text: string) => void;
  onTextKeyDown?: (event: KeyboardEvent<HTMLDivElement>) => void;
  onPointerDown?: (event: PointerEvent<HTMLDivElement>) => void;
  onDoubleClick?: (event: MouseEvent<HTMLDivElement>) => void;
  className?: string;
}

const fontFamilies: Record<string, string> = {
  sans: 'var(--font-sans)',
  serif: 'var(--font-serif)',
  mono: 'var(--font-mono)',
};

function textBodyFor(object: TextObject, editing: boolean): ReactNode {
  if (editing || object.style.listStyle === 'none') return object.text;

  return object.text.split('\n').map((line, index) => (
    <span className="scene-text__line" key={index}>
      <span className="scene-text__marker" aria-hidden="true">
        {object.style.listStyle === 'bullet' ? '•' : `${index + 1}.`}
      </span>
      <span className="scene-text__line-text">{line || '\u00a0'}</span>
    </span>
  ));
}

export function SceneObjectVisual({
  object,
  editing = false,
  selectAllOnEdit = false,
  pathIndex,
  onTextCommit,
  onTextKeyDown,
  onPointerDown,
  onDoubleClick,
  className,
}: SceneObjectVisualProps) {
  const textRef = useRef<HTMLDivElement>(null);
  const text = object.type === 'text' ? object.text : '';

  useEffect(() => {
    if (!editing || object.type !== 'text') return;
    const element = textRef.current;
    if (!element) return;

    element.textContent = text;
    element.focus();
    const range = document.createRange();
    range.selectNodeContents(element);
    if (!selectAllOnEdit) range.collapse(false);
    const selection = window.getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
  }, [editing, object.type, selectAllOnEdit, text]);

  const rootStyle: CSSProperties = {
    left: object.x,
    top: object.y,
    width: object.width,
    height: object.height,
    opacity: object.opacity,
  };

  return (
    <div
      className={cn(
        'scene-object',
        `scene-object--${object.type}`,
        editing && 'is-editing',
        className,
      )}
      style={rootStyle}
      data-object-id={object.id}
      data-object-type={object.type}
      onPointerDown={onPointerDown}
      onDoubleClick={onDoubleClick}
    >
      {pathIndex !== undefined && pathIndex >= 0 ? (
        <span className="scene-object__path-badge" aria-label={`路径第 ${pathIndex + 1} 站`}>
          {pathIndex + 1}
        </span>
      ) : null}
      {object.type === 'text' ? (
        <div
          className="scene-text"
          style={{
            alignItems:
              object.style.verticalAlign === 'middle'
                ? 'center'
                : object.style.verticalAlign === 'bottom'
                  ? 'flex-end'
                  : 'flex-start',
            padding: object.style.padding,
            boxSizing: 'border-box',
          }}
        >
          <div
            ref={textRef}
            className={cn('scene-text__content', editing && 'is-editing')}
            contentEditable={editing}
            suppressContentEditableWarning
            spellCheck={false}
            style={{
              fontFamily: fontFamilies[object.style.fontFamily] ?? fontFamilies.sans,
              fontSize: object.style.fontSize,
              fontWeight: object.style.fontWeight,
              lineHeight: object.style.lineHeight,
              letterSpacing: object.style.letterSpacing,
              color: object.style.color,
              textAlign: object.style.align,
              fontStyle: object.style.italic ? 'italic' : 'normal',
            }}
            onBlur={(event: FocusEvent<HTMLDivElement>) => {
              if (!editing) return;
              onTextCommit?.(event.currentTarget.innerText);
            }}
            onKeyDown={(event) => {
              if (event.key === 'Escape' || (event.key === 'Enter' && (event.metaKey || event.ctrlKey))) {
                event.preventDefault();
                event.currentTarget.blur();
                return;
              }
              onTextKeyDown?.(event);
            }}
          >
            {textBodyFor(object, editing)}
          </div>
        </div>
      ) : null}

      {object.type === 'shape' ? (
        <>
          <ShapeGlyph
            shape={object.shape}
            width={object.width}
            height={object.height}
            radius={object.style.radius}
            direction={object.direction}
            fill={object.style.fill}
            stroke={object.style.stroke}
            strokeWidth={object.style.strokeWidth}
          />
          <ShapeLabel object={object} />
        </>
      ) : null}

      {object.type === 'mindmap' ? <MindmapDiagram object={object} /> : null}

      {object.type === 'image' ? (
        <div
          className="scene-image"
          style={{
            borderRadius: object.style.radius,
            borderColor: object.style.borderColor,
            borderWidth: object.style.borderWidth,
            borderStyle: object.style.borderWidth > 0 ? 'solid' : 'none',
          }}
        >
          {object.src ? (
            <img
              src={object.src}
              alt={object.alt}
              draggable={false}
              style={{
                objectFit: object.fit,
                objectPosition: `${object.focusX * 100}% ${object.focusY * 100}%`,
              }}
            />
          ) : (
            <span className="scene-image__empty">图片</span>
          )}
        </div>
      ) : null}
    </div>
  );
}
