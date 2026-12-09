import type { ArrowDirection, ShapeKind } from '@jiemu/core';

export interface ShapePart {
  d: string;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
}

export interface ShapePartsInput {
  shape: ShapeKind;
  width: number;
  height: number;
  radius: number;
  direction: ArrowDirection;
  fill: string;
  stroke: string;
  strokeWidth: number;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

function num(value: number): string {
  return String(round(value));
}

function point(x: number, y: number): string {
  return `${num(x)},${num(y)}`;
}

function polygon(points: Array<[number, number]>): string {
  return `M ${points.map(([x, y]) => point(x, y)).join(' L ')} Z`;
}

function roundedRectPath(width: number, height: number, radius: number): string {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  if (r === 0) return `M 0,0 H ${round(width)} V ${round(height)} H 0 Z`;

  return [
    `M ${point(r, 0)}`,
    `H ${num(width - r)}`,
    `A ${point(r, r)} 0 0 1 ${point(width, r)}`,
    `V ${num(height - r)}`,
    `A ${point(r, r)} 0 0 1 ${point(width - r, height)}`,
    `H ${num(r)}`,
    `A ${point(r, r)} 0 0 1 ${point(0, height - r)}`,
    `V ${num(r)}`,
    `A ${point(r, r)} 0 0 1 ${point(r, 0)}`,
    'Z',
  ].join(' ');
}

function ellipsePath(cx: number, cy: number, rx: number, ry: number): string {
  return [
    `M ${point(cx - rx, cy)}`,
    `A ${point(rx, ry)} 0 0 1 ${point(cx + rx, cy)}`,
    `A ${point(rx, ry)} 0 0 1 ${point(cx - rx, cy)}`,
    'Z',
  ].join(' ');
}

function arrowPath(width: number, height: number, direction: ArrowDirection): string {
  const head = 0.38;
  const shaft = 0.36;

  if (direction === 'right' || direction === 'left') {
    const half = height / 2;
    const shaftHalf = (height * shaft) / 2;
    const headWidth = Math.min(width * head, width * 0.9);
    const tipX = direction === 'right' ? width : 0;
    const baseX = direction === 'right' ? width - headWidth : headWidth;
    const tailX = direction === 'right' ? 0 : width;
    return polygon([
      [tailX, half - shaftHalf],
      [baseX, half - shaftHalf],
      [baseX, 0],
      [tipX, half],
      [baseX, height],
      [baseX, half + shaftHalf],
      [tailX, half + shaftHalf],
    ]);
  }

  const half = width / 2;
  const shaftHalf = (width * shaft) / 2;
  const headHeight = Math.min(height * head, height * 0.9);
  const tipY = direction === 'up' ? 0 : height;
  const baseY = direction === 'up' ? headHeight : height - headHeight;
  const tailY = direction === 'up' ? height : 0;
  return polygon([
    [half - shaftHalf, tailY],
    [half - shaftHalf, baseY],
    [0, baseY],
    [half, tipY],
    [width, baseY],
    [half + shaftHalf, baseY],
    [half + shaftHalf, tailY],
  ]);
}

function actorParts(input: ShapePartsInput): ShapePart[] {
  const { width, height, stroke } = input;
  const lineWidth = Math.max(1, input.strokeWidth);
  const radius = Math.min(width * 0.17, height * 0.12);
  const headCx = width / 2;
  const headCy = radius + Math.min(8, height * 0.03);
  const bodyTop = headCy + radius;
  const bodyBottom = height * 0.64;
  const armY = height * 0.43;
  const legY = height * 0.82;
  const armInset = width * 0.18;
  const legInset = width * 0.26;

  return [
    {
      d: ellipsePath(headCx, headCy, radius, radius),
      fill: 'none',
      stroke,
      strokeWidth: lineWidth,
    },
    {
      d: `M ${point(headCx, bodyTop)} V ${num(bodyBottom)}`,
      fill: 'none',
      stroke,
      strokeWidth: lineWidth,
    },
    {
      d: `M ${point(armInset, armY)} H ${num(width - armInset)}`,
      fill: 'none',
      stroke,
      strokeWidth: lineWidth,
    },
    {
      d: `M ${point(headCx, bodyBottom)} L ${point(legInset, legY)}`,
      fill: 'none',
      stroke,
      strokeWidth: lineWidth,
    },
    {
      d: `M ${point(headCx, bodyBottom)} L ${point(width - legInset, legY)}`,
      fill: 'none',
      stroke,
      strokeWidth: lineWidth,
    },
  ];
}

/**
 * Build filled/stroked SVG paths for a diagram shape in local coordinates.
 * The same geometry feeds the editor canvas, previews and the shape library.
 */
export function buildShapeParts(input: ShapePartsInput): ShapePart[] {
  const { shape, width, height } = input;
  const stroke = input.strokeWidth > 0 ? input.stroke : 'none';
  const strokeWidth = input.strokeWidth;
  const outline = (d: string): ShapePart => ({
    d,
    fill: input.fill,
    stroke,
    strokeWidth,
  });

  switch (shape) {
    case 'ellipse':
      return [outline(ellipsePath(width / 2, height / 2, width / 2, height / 2))];

    case 'pill':
      return [outline(roundedRectPath(width, height, Math.min(width, height) / 2))];

    case 'diamond':
      return [
        outline(
          polygon([
            [width / 2, 0],
            [width, height / 2],
            [width / 2, height],
            [0, height / 2],
          ]),
        ),
      ];

    case 'hexagon': {
      const inset = Math.min(width * 0.26, width / 2);
      return [
        outline(
          polygon([
            [inset, 0],
            [width - inset, 0],
            [width, height / 2],
            [width - inset, height],
            [inset, height],
            [0, height / 2],
          ]),
        ),
      ];
    }

    case 'cylinder': {
      const ry = Math.max(6, Math.min(height * 0.16, 56, height / 2));
      const body = [
        `M 0,${num(ry)}`,
        `A ${point(width / 2, ry)} 0 0 1 ${point(width, ry)}`,
        `V ${num(height - ry)}`,
        `A ${point(width / 2, ry)} 0 0 1 ${point(0, height - ry)}`,
        'Z',
      ].join(' ');
      const rim = ellipsePath(width / 2, ry, width / 2, ry);
      return [outline(body), outline(rim)];
    }

    case 'note': {
      const fold = Math.min(width, height) * 0.22;
      const outlinePath = `M 0,0 H ${num(width - fold)} L ${point(width, fold)} V ${num(height)} H 0 Z`;
      return [
        outline(outlinePath),
        {
          d: `M ${point(width - fold, 0)} V ${num(fold)} H ${num(width)}`,
          fill: 'none',
          stroke,
          strokeWidth: Math.max(1, strokeWidth),
        },
      ];
    }

    case 'cloud': {
      const x = (value: number) => width * value;
      const y = (value: number) => height * value;
      const d = [
        `M ${point(x(0.22), y(0.92))}`,
        `C ${point(x(0.06), y(0.94))} ${point(x(0.02), y(0.74))} ${point(x(0.13), y(0.62))}`,
        `C ${point(x(0.03), y(0.44))} ${point(x(0.17), y(0.26))} ${point(x(0.33), y(0.35))}`,
        `C ${point(x(0.38), y(0.1))} ${point(x(0.7), y(0.06))} ${point(x(0.77), y(0.32))}`,
        `C ${point(x(0.95), y(0.28))} ${point(x(1.02), y(0.55))} ${point(x(0.87), y(0.68))}`,
        `C ${point(x(0.97), y(0.86))} ${point(x(0.8), y(0.99))} ${point(x(0.66), y(0.9))}`,
        'Z',
      ].join(' ');
      return [outline(d)];
    }

    case 'document': {
      const wave = Math.min(height * 0.08, 24);
      const d = [
        'M 0,0',
        `H ${num(width)}`,
        `V ${num(height - wave)}`,
        `Q ${point(width * 0.75, height + wave)} ${point(width * 0.5, height - wave)}`,
        `T 0,${num(height - wave)}`,
        'Z',
      ].join(' ');
      return [outline(d)];
    }

    case 'actor':
      return actorParts(input);

    case 'arrow':
      return [outline(arrowPath(width, height, input.direction))];

    case 'rect':
    default:
      return [outline(roundedRectPath(width, height, input.radius))];
  }
}
