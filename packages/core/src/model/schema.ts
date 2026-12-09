import { z } from 'zod';

export const EASING_NAMES = ['linear', 'smooth', 'glide', 'dramatic'] as const;
export const easingSchema = z.enum(EASING_NAMES);
export type EasingName = z.infer<typeof easingSchema>;

export const FONT_FAMILIES = ['sans', 'serif', 'mono'] as const;
export const fontFamilySchema = z.enum(FONT_FAMILIES);
export type FontFamily = z.infer<typeof fontFamilySchema>;

export const FONT_WEIGHTS = [300, 400, 500, 600, 700, 800] as const;
export const fontWeightSchema = z.union([
  z.literal(300),
  z.literal(400),
  z.literal(500),
  z.literal(600),
  z.literal(700),
  z.literal(800),
]);
export type FontWeight = z.infer<typeof fontWeightSchema>;

export const TEXT_ALIGNS = ['left', 'center', 'right'] as const;
export const textAlignSchema = z.enum(TEXT_ALIGNS);
export type TextAlign = z.infer<typeof textAlignSchema>;

export const TEXT_VERTICAL_ALIGNS = ['top', 'middle', 'bottom'] as const;
export const textVerticalAlignSchema = z.enum(TEXT_VERTICAL_ALIGNS);
export type TextVerticalAlign = z.infer<typeof textVerticalAlignSchema>;

export const SHAPE_KINDS = [
  'rect',
  'ellipse',
  'diamond',
  'pill',
  'hexagon',
  'cylinder',
  'note',
  'cloud',
  'document',
  'actor',
  'arrow',
] as const;
export const shapeKindSchema = z.enum(SHAPE_KINDS);
export type ShapeKind = z.infer<typeof shapeKindSchema>;

export const ARROW_DIRECTIONS = ['right', 'left', 'up', 'down'] as const;
export const arrowDirectionSchema = z.enum(ARROW_DIRECTIONS);
export type ArrowDirection = z.infer<typeof arrowDirectionSchema>;

export const IMAGE_FITS = ['cover', 'contain'] as const;
export const imageFitSchema = z.enum(IMAGE_FITS);
export type ImageFit = z.infer<typeof imageFitSchema>;

export const FRAME_MODES = ['page', 'camera'] as const;
export const frameModeSchema = z.enum(FRAME_MODES);
export type FrameMode = z.infer<typeof frameModeSchema>;

export const TEXT_LIST_STYLES = ['none', 'bullet', 'number'] as const;
export const textListStyleSchema = z.enum(TEXT_LIST_STYLES);
export type TextListStyle = z.infer<typeof textListStyleSchema>;

export const MINDMAP_DIRECTIONS = ['both', 'right'] as const;
export const mindmapDirectionSchema = z.enum(MINDMAP_DIRECTIONS);
export type MindmapDirection = z.infer<typeof mindmapDirectionSchema>;

export const colorSchema = z.string().min(1).max(120);
export const idSchema = z.string().min(1).max(100);

export const textStyleSchema = z.object({
  fontFamily: fontFamilySchema,
  fontSize: z.number().min(6).max(600),
  fontWeight: fontWeightSchema,
  lineHeight: z.number().min(0.6).max(3),
  letterSpacing: z.number().min(-20).max(80),
  color: colorSchema,
  align: textAlignSchema,
  verticalAlign: textVerticalAlignSchema,
  italic: z.boolean(),
  padding: z.number().min(0).max(200).default(0),
  listStyle: textListStyleSchema.default('none'),
  autoHeight: z.boolean().default(false),
});
export type TextStyle = z.infer<typeof textStyleSchema>;

export const shapeStyleSchema = z.object({
  fill: colorSchema,
  stroke: colorSchema,
  strokeWidth: z.number().min(0).max(40),
  radius: z.number().min(0).max(400),
});
export type ShapeStyle = z.infer<typeof shapeStyleSchema>;

export const shapeLabelStyleSchema = z.object({
  color: colorSchema.default('#1b1712'),
  fontSize: z.number().min(6).max(300).default(28),
  fontWeight: fontWeightSchema.default(600),
  align: textAlignSchema.default('center'),
  padding: z.number().min(0).max(200).default(24),
});
export type ShapeLabelStyle = z.infer<typeof shapeLabelStyleSchema>;

export const imageStyleSchema = z.object({
  radius: z.number().min(0).max(400),
  borderColor: colorSchema,
  borderWidth: z.number().min(0).max(40),
});
export type ImageStyle = z.infer<typeof imageStyleSchema>;

const objectBaseShape = {
  id: idSchema,
  name: z.string().min(1).max(120),
  frameId: idSchema.nullable(),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1).max(100_000),
  height: z.number().min(1).max(100_000),
  opacity: z.number().min(0).max(1),
  locked: z.boolean().default(false),
  hidden: z.boolean().default(false),
};

export const textObjectSchema = z.object({
  ...objectBaseShape,
  type: z.literal('text'),
  text: z.string().max(20_000),
  style: textStyleSchema,
});
export type TextObject = z.infer<typeof textObjectSchema>;

export const shapeObjectSchema = z.object({
  ...objectBaseShape,
  type: z.literal('shape'),
  shape: shapeKindSchema,
  direction: arrowDirectionSchema.default('right'),
  label: z.string().max(2_000).default(''),
  labelStyle: shapeLabelStyleSchema.default({
    color: '#1b1712',
    fontSize: 28,
    fontWeight: 600,
    align: 'center',
    padding: 24,
  }),
  style: shapeStyleSchema,
});
export type ShapeObject = z.infer<typeof shapeObjectSchema>;

export const imageObjectSchema = z.object({
  ...objectBaseShape,
  type: z.literal('image'),
  src: z.string().max(8_000_000),
  alt: z.string().max(500),
  fit: imageFitSchema,
  focusX: z.number().min(0).max(1).default(0.5),
  focusY: z.number().min(0).max(1).default(0.5),
  style: imageStyleSchema,
});
export type ImageObject = z.infer<typeof imageObjectSchema>;

export const mindmapNodeSchema = z.object({
  id: idSchema,
  parentId: idSchema.nullable(),
  text: z.string().max(4_000).default(''),
  note: z.string().max(4_000).default(''),
  color: colorSchema.default('#ff6b45'),
  collapsed: z.boolean().default(false),
});
export type MindmapNode = z.infer<typeof mindmapNodeSchema>;

/**
 * A mind map stores its own tree. Node ids only need to be unique inside one
 * map; the object id remains the identity used by selection and the camera path.
 */
export const mindmapDataSchema = z
  .object({
    rootId: idSchema,
    direction: mindmapDirectionSchema.default('both'),
    nodes: z.array(mindmapNodeSchema).min(1).max(1_000),
  })
  .superRefine((map, context) => {
    const ids = new Set<string>();
    for (const node of map.nodes) {
      if (ids.has(node.id)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `脑图节点 id 重复：${node.id}`,
          path: ['nodes'],
        });
      }
      ids.add(node.id);
    }

    if (!ids.has(map.rootId)) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: '脑图根节点不存在',
        path: ['rootId'],
      });
      return;
    }

    for (const node of map.nodes) {
      if (node.id === map.rootId && node.parentId !== null) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: '脑图根节点不能有父节点',
          path: ['nodes'],
        });
      }
      if (node.parentId !== null && !ids.has(node.parentId)) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: `脑图节点父级不存在：${node.parentId}`,
          path: ['nodes'],
        });
      }
      if (node.parentId === node.id) {
        context.addIssue({
          code: z.ZodIssueCode.custom,
          message: '脑图节点不能把自己作为父级',
          path: ['nodes'],
        });
      }
    }

    const byId = new Map(map.nodes.map((node) => [node.id, node]));
    for (const node of map.nodes) {
      const seen = new Set<string>([node.id]);
      let cursor = node.parentId;
      while (cursor !== null) {
        if (seen.has(cursor)) {
          context.addIssue({
            code: z.ZodIssueCode.custom,
            message: '脑图节点存在循环父子关系',
            path: ['nodes'],
          });
          break;
        }
        seen.add(cursor);
        cursor = byId.get(cursor)?.parentId ?? null;
      }
    }
  });
export type MindmapData = z.infer<typeof mindmapDataSchema>;

export const mindmapObjectSchema = z.object({
  ...objectBaseShape,
  type: z.literal('mindmap'),
  map: mindmapDataSchema,
});
export type MindmapObject = z.infer<typeof mindmapObjectSchema>;

export const sceneObjectSchema = z.discriminatedUnion('type', [
  textObjectSchema,
  shapeObjectSchema,
  imageObjectSchema,
  mindmapObjectSchema,
]);
export type SceneObject = z.infer<typeof sceneObjectSchema>;

export const frameSchema = z.object({
  id: idSchema,
  name: z.string().min(1).max(120),
  mode: frameModeSchema.default('page'),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1).max(100_000),
  height: z.number().min(1).max(100_000),
  background: colorSchema,
  borderColor: colorSchema,
  borderWidth: z.number().min(0).max(40),
  radius: z.number().min(0).max(400),
  shadow: z.boolean(),
  clipContent: z.boolean().default(false),
});
export type Frame = z.infer<typeof frameSchema>;

export const transitionSchema = z.object({
  duration: z.number().min(0).max(10_000),
  easing: easingSchema,
  dip: z.number().min(0).max(1.5),
});
export type Transition = z.infer<typeof transitionSchema>;

export const pathTargetSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('frame'),
    frameId: idSchema,
  }),
  z.object({
    type: z.literal('object'),
    objectId: idSchema,
  }),
  z.object({
    type: z.literal('rect'),
    x: z.number(),
    y: z.number(),
    width: z.number().min(1).max(100_000),
    height: z.number().min(1).max(100_000),
  }),
]);
export type PathTarget = z.infer<typeof pathTargetSchema>;

export const pathStepSchema = z.object({
  id: idSchema,
  target: pathTargetSchema,
  duration: z.number().min(0).max(10_000),
  easing: easingSchema,
  dip: z.number().min(0).max(1.5),
  /** Fraction of the viewport left empty around the target when this stop is framed. */
  padding: z.number().min(0).max(0.45).default(0.06),
  /** Speaker notes; never rendered on the audience stage. */
  notes: z.string().max(4_000).default(''),
});
export type PathStep = z.infer<typeof pathStepSchema>;

export const projectSettingsSchema = z.object({
  accent: colorSchema,
  defaultTransition: transitionSchema,
  showGrid: z.boolean(),
});
export type ProjectSettings = z.infer<typeof projectSettingsSchema>;

export const canvasSchema = z.object({
  background: colorSchema,
});
export type CanvasSettings = z.infer<typeof canvasSchema>;

export const projectSchema = z.object({
  version: z.literal(2),
  id: idSchema,
  title: z.string().max(160),
  createdAt: z.string(),
  updatedAt: z.string(),
  canvas: canvasSchema,
  frames: z.array(frameSchema).max(1_000),
  objects: z.array(sceneObjectSchema).max(10_000),
  path: z.array(pathStepSchema).max(1_000),
  settings: projectSettingsSchema,
});
export type Project = z.infer<typeof projectSchema>;
