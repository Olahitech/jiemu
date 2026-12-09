import type { ArrowDirection, ShapeKind, ShapeObject } from '@jiemu/core';
import { cn } from '@/lib/cn';
import { buildShapeParts } from './shapeGeometry';

interface ShapeGlyphProps {
  shape: ShapeKind;
  width: number;
  height: number;
  radius?: number;
  direction?: ArrowDirection;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  className?: string;
}

export function ShapeGlyph({
  shape,
  width,
  height,
  radius = 0,
  direction = 'right',
  fill = 'currentColor',
  stroke = 'none',
  strokeWidth = 0,
  className,
}: ShapeGlyphProps) {
  const parts = buildShapeParts({
    shape,
    width,
    height,
    radius,
    direction,
    fill,
    stroke,
    strokeWidth,
  });

  return (
    <svg
      className={cn('scene-shape', className)}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      aria-hidden="true"
      focusable="false"
    >
      {parts.map((part, index) => (
        <path
          key={index}
          d={part.d}
          fill={part.fill ?? 'none'}
          stroke={part.stroke ?? 'none'}
          strokeWidth={part.strokeWidth ?? 0}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      ))}
    </svg>
  );
}

interface ShapeLabelProps {
  object: ShapeObject;
  className?: string;
}

export function ShapeLabel({ object, className }: ShapeLabelProps) {
  if (!object.label.trim()) return null;

  const { labelStyle } = object;
  const justified =
    labelStyle.align === 'left'
      ? 'flex-start'
      : labelStyle.align === 'right'
        ? 'flex-end'
        : 'center';

  return (
    <div
      className={cn(
        'scene-shape-label',
        object.shape === 'actor' && 'scene-shape-label--actor',
        className,
      )}
      style={{
        color: labelStyle.color,
        fontSize: labelStyle.fontSize,
        fontWeight: labelStyle.fontWeight,
        padding: labelStyle.padding,
        justifyContent: justified,
        textAlign: labelStyle.align,
      }}
    >
      <span className="scene-shape-label__text">{object.label}</span>
    </div>
  );
}
