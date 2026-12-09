import type { Rect } from '../geometry';
import { createId, nowIso } from '../ids';
import { MINDMAP_BRANCH_COLORS, reflowMindmapObject } from './mindmap';
import type {
  ArrowDirection,
  Frame,
  FrameMode,
  ImageFit,
  ImageObject,
  ImageStyle,
  MindmapData,
  MindmapDirection,
  MindmapObject,
  PathStep,
  PathTarget,
  Project,
  ProjectSettings,
  SceneObject,
  ShapeKind,
  ShapeLabelStyle,
  ShapeObject,
  ShapeStyle,
  TextObject,
  TextStyle,
  Transition,
} from './schema';

export const DEFAULT_ACCENT = '#ff6b45';
export const DEFAULT_CANVAS_BACKGROUND = '#ece5d8';
export const DEFAULT_FRAME_BACKGROUND = '#fffdf8';
export const DEFAULT_FRAME_BORDER = '#e3dacb';
export const DEFAULT_TEXT_COLOR = '#1b1712';
export const DEFAULT_MUTED_COLOR = '#6b6357';

export const DEFAULT_TRANSITION: Transition = {
  duration: 1000,
  easing: 'smooth',
  dip: 0.2,
};

export const DEFAULT_PATH_PADDING = 0.06;
/** Object stops get more breathing room so their context stays visible. */
export const DEFAULT_OBJECT_PATH_PADDING = 0.14;
export const DEFAULT_RECT_PATH_PADDING = 0.1;

export const DEFAULT_TEXT_STYLE: TextStyle = {
  fontFamily: 'sans',
  fontSize: 48,
  fontWeight: 600,
  lineHeight: 1.2,
  letterSpacing: 0,
  color: DEFAULT_TEXT_COLOR,
  align: 'left',
  verticalAlign: 'top',
  italic: false,
  padding: 0,
  listStyle: 'none',
  autoHeight: false,
};

export const DEFAULT_SHAPE_STYLE: ShapeStyle = {
  fill: DEFAULT_ACCENT,
  stroke: 'transparent',
  strokeWidth: 0,
  radius: 18,
};

export const DEFAULT_SHAPE_LABEL_STYLE: ShapeLabelStyle = {
  color: DEFAULT_TEXT_COLOR,
  fontSize: 28,
  fontWeight: 600,
  align: 'center',
  padding: 24,
};

export const SHAPE_KIND_LABELS: Record<ShapeKind, string> = {
  rect: '矩形',
  ellipse: '椭圆',
  diamond: '菱形',
  pill: '胶囊',
  hexagon: '六边形',
  cylinder: '数据库',
  note: '便签',
  cloud: '云',
  document: '文档',
  actor: '角色',
  arrow: '箭头',
};

export const ARROW_DIRECTION_LABELS: Record<ArrowDirection, string> = {
  right: '向右',
  left: '向左',
  up: '向上',
  down: '向下',
};

export const FRAME_MODE_LABELS: Record<FrameMode, string> = {
  page: '页面框架',
  camera: '注意力取景框',
};

export interface ShapePreset {
  style: Partial<ShapeStyle>;
  label: string;
  labelStyle: Partial<ShapeLabelStyle>;
  width: number;
  height: number;
  direction: ArrowDirection;
}

export const SHAPE_PRESETS: Record<ShapeKind, ShapePreset> = {
  rect: {
    style: {},
    label: '',
    labelStyle: {},
    width: 260,
    height: 180,
    direction: 'right',
  },
  ellipse: {
    style: {},
    label: '',
    labelStyle: {},
    width: 260,
    height: 180,
    direction: 'right',
  },
  diamond: {
    style: { fill: '#fff3d4', stroke: '#c47a2c', strokeWidth: 2, radius: 18 },
    label: '条件？',
    labelStyle: { fontSize: 24 },
    width: 300,
    height: 200,
    direction: 'right',
  },
  pill: {
    style: { fill: '#1b1712', stroke: 'transparent', strokeWidth: 0, radius: 200 },
    label: '开始 / 结束',
    labelStyle: { color: '#fffdf8', fontSize: 24 },
    width: 300,
    height: 110,
    direction: 'right',
  },
  hexagon: {
    style: { fill: '#e9f0ff', stroke: '#3f619c', strokeWidth: 2, radius: 18 },
    label: '组件',
    labelStyle: { fontSize: 24 },
    width: 300,
    height: 180,
    direction: 'right',
  },
  cylinder: {
    style: { fill: '#e8f4ec', stroke: '#2f6b4f', strokeWidth: 2, radius: 18 },
    label: '数据库',
    labelStyle: { fontSize: 24 },
    width: 240,
    height: 220,
    direction: 'right',
  },
  note: {
    style: { fill: '#fff2b4', stroke: '#b98d1d', strokeWidth: 1.5, radius: 4 },
    label: '备注',
    labelStyle: { fontSize: 24 },
    width: 260,
    height: 200,
    direction: 'right',
  },
  cloud: {
    style: { fill: '#e8f6ff', stroke: '#4377a8', strokeWidth: 2, radius: 18 },
    label: '服务',
    labelStyle: { fontSize: 24 },
    width: 300,
    height: 200,
    direction: 'right',
  },
  document: {
    style: { fill: '#fffdf8', stroke: '#6b6357', strokeWidth: 1.5, radius: 0 },
    label: '文档',
    labelStyle: { fontSize: 24 },
    width: 260,
    height: 220,
    direction: 'right',
  },
  actor: {
    style: { fill: 'transparent', stroke: DEFAULT_TEXT_COLOR, strokeWidth: 3, radius: 0 },
    label: '角色',
    labelStyle: { fontSize: 22, padding: 8 },
    width: 180,
    height: 260,
    direction: 'right',
  },
  arrow: {
    style: { fill: DEFAULT_ACCENT, stroke: 'transparent', strokeWidth: 0, radius: 0 },
    label: '',
    labelStyle: {},
    width: 320,
    height: 100,
    direction: 'right',
  },
};

export const DEFAULT_IMAGE_STYLE: ImageStyle = {
  radius: 18,
  borderColor: 'transparent',
  borderWidth: 0,
};

export interface CreateFrameInput {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  mode?: FrameMode;
  background?: string;
  borderColor?: string;
  borderWidth?: number;
  radius?: number;
  shadow?: boolean;
  clipContent?: boolean;
}

export function createFrame(input: CreateFrameInput = {}): Frame {
  const mode = input.mode ?? 'page';
  const camera = mode === 'camera';
  return {
    id: createId('frame'),
    name: input.name ?? (camera ? '新取景框' : '新框架'),
    mode,
    x: input.x ?? 0,
    y: input.y ?? 0,
    width: input.width ?? (camera ? 960 : 1440),
    height: input.height ?? (camera ? 540 : 810),
    background: input.background ?? (camera ? 'transparent' : DEFAULT_FRAME_BACKGROUND),
    borderColor: input.borderColor ?? DEFAULT_FRAME_BORDER,
    borderWidth: input.borderWidth ?? (camera ? 1.5 : 1),
    radius: input.radius ?? (camera ? 12 : 24),
    shadow: input.shadow ?? !camera,
    clipContent: input.clipContent ?? false,
  };
}

interface ObjectBaseInput {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  frameId?: string | null;
  name?: string;
  opacity?: number;
  locked?: boolean;
  hidden?: boolean;
}

export interface CreateTextObjectInput extends ObjectBaseInput {
  text?: string;
  style?: Partial<TextStyle>;
}

export function createTextObject(input: CreateTextObjectInput = {}): TextObject {
  return {
    id: createId('obj'),
    type: 'text',
    name: input.name ?? '文本',
    frameId: input.frameId ?? null,
    x: input.x ?? 0,
    y: input.y ?? 0,
    width: input.width ?? 560,
    height: input.height ?? 120,
    opacity: input.opacity ?? 1,
    locked: input.locked ?? false,
    hidden: input.hidden ?? false,
    text: input.text ?? '输入文本',
    style: { ...DEFAULT_TEXT_STYLE, ...input.style },
  };
}

export interface CreateShapeObjectInput extends ObjectBaseInput {
  shape?: ShapeKind;
  direction?: ArrowDirection;
  label?: string;
  labelStyle?: Partial<ShapeLabelStyle>;
  style?: Partial<ShapeStyle>;
}

export function createShapeObject(input: CreateShapeObjectInput = {}): ShapeObject {
  const shape = input.shape ?? 'rect';
  const preset = SHAPE_PRESETS[shape];

  return {
    id: createId('obj'),
    type: 'shape',
    name: input.name ?? SHAPE_KIND_LABELS[shape],
    frameId: input.frameId ?? null,
    x: input.x ?? 0,
    y: input.y ?? 0,
    width: input.width ?? preset.width,
    height: input.height ?? preset.height,
    opacity: input.opacity ?? 1,
    locked: input.locked ?? false,
    hidden: input.hidden ?? false,
    shape,
    direction: input.direction ?? preset.direction,
    label: input.label ?? preset.label,
    labelStyle: {
      ...DEFAULT_SHAPE_LABEL_STYLE,
      ...preset.labelStyle,
      ...input.labelStyle,
    },
    style: { ...DEFAULT_SHAPE_STYLE, ...preset.style, ...input.style },
  };
}

export interface CreateImageObjectInput extends ObjectBaseInput {
  src: string;
  alt?: string;
  fit?: ImageFit;
  focusX?: number;
  focusY?: number;
  style?: Partial<ImageStyle>;
}

export function createImageObject(input: CreateImageObjectInput): ImageObject {
  return {
    id: createId('obj'),
    type: 'image',
    name: input.name ?? '图片',
    frameId: input.frameId ?? null,
    x: input.x ?? 0,
    y: input.y ?? 0,
    width: input.width ?? 640,
    height: input.height ?? 400,
    opacity: input.opacity ?? 1,
    locked: input.locked ?? false,
    hidden: input.hidden ?? false,
    src: input.src,
    alt: input.alt ?? '',
    fit: input.fit ?? 'cover',
    focusX: input.focusX ?? 0.5,
    focusY: input.focusY ?? 0.5,
    style: { ...DEFAULT_IMAGE_STYLE, ...input.style },
  };
}

export interface CreateMindmapDataInput {
  direction?: MindmapDirection;
  rootText?: string;
  branchTexts?: string[];
  rootColor?: string;
}

/** Build a small, valid tree. Children pick up distinct branch colors. */
export function createMindmapData(input: CreateMindmapDataInput = {}): MindmapData {
  const rootId = createId('mm');
  const rootColor = input.rootColor ?? DEFAULT_ACCENT;
  const rootText = input.rootText?.trim() || '核心主题';
  const branchTexts = input.branchTexts ?? ['分支 1', '分支 2', '分支 3'];
  const nodes: MindmapData['nodes'] = [
    {
      id: rootId,
      parentId: null,
      text: rootText,
      note: '',
      color: rootColor,
      collapsed: false,
    },
  ];

  branchTexts.slice(0, 200).forEach((text, index) => {
    nodes.push({
      id: createId('mm'),
      parentId: rootId,
      text: text.trim() || `分支 ${index + 1}`,
      note: '',
      color: MINDMAP_BRANCH_COLORS[(index + 1) % MINDMAP_BRANCH_COLORS.length]!,
      collapsed: false,
    });
  });

  return {
    rootId,
    direction: input.direction ?? 'both',
    nodes,
  };
}

export interface CreateMindmapObjectInput extends ObjectBaseInput {
  direction?: MindmapDirection;
  rootText?: string;
  branchTexts?: string[];
  rootColor?: string;
  map?: MindmapData;
}

export function createMindmapObject(input: CreateMindmapObjectInput = {}): MindmapObject {
  const map =
    input.map ??
    createMindmapData({
      direction: input.direction,
      rootText: input.rootText,
      branchTexts: input.branchTexts,
      rootColor: input.rootColor,
    });
  const object: MindmapObject = {
    id: createId('obj'),
    type: 'mindmap',
    name: input.name ?? '脑图',
    frameId: input.frameId ?? null,
    x: input.x ?? 0,
    y: input.y ?? 0,
    width: 1,
    height: 1,
    opacity: input.opacity ?? 1,
    locked: input.locked ?? false,
    hidden: input.hidden ?? false,
    map,
  };

  return reflowMindmapObject({ ...object, map });
}

/**
 * Turn selected plain text into a mind map. The first non-empty line becomes
 * the root and every following line becomes a branch, which makes pasted
 * outlines useful immediately.
 */
export function createMindmapFromText(
  text: string,
  input: Omit<CreateMindmapObjectInput, 'rootText' | 'branchTexts'> = {},
): MindmapObject {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 200);

  return createMindmapObject({
    ...input,
    rootText: lines[0] ?? '核心主题',
    branchTexts: lines.length > 1 ? lines.slice(1) : ['分支 1', '分支 2', '分支 3'],
  });
}

export function frameTarget(frameId: string): PathTarget {
  return { type: 'frame', frameId };
}

export function objectTarget(objectId: string): PathTarget {
  return { type: 'object', objectId };
}

export function rectTarget(rect: Rect): PathTarget {
  return { type: 'rect', x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

/**
 * Create a path step. A plain string is treated as a legacy frame id so
 * callers can migrate gradually without losing readability.
 */
export function createPathStep(
  target: PathTarget | string,
  overrides: Partial<Omit<PathStep, 'id' | 'target'>> = {},
): PathStep {
  const resolved: PathTarget = typeof target === 'string' ? frameTarget(target) : target;
  return {
    id: createId('step'),
    target: resolved,
    duration: overrides.duration ?? DEFAULT_TRANSITION.duration,
    easing: overrides.easing ?? DEFAULT_TRANSITION.easing,
    dip: overrides.dip ?? DEFAULT_TRANSITION.dip,
    padding:
      overrides.padding ??
      (resolved.type === 'object'
        ? DEFAULT_OBJECT_PATH_PADDING
        : resolved.type === 'rect'
          ? DEFAULT_RECT_PATH_PADDING
          : DEFAULT_PATH_PADDING),
    notes: overrides.notes ?? '',
  };
}

export function createDefaultSettings(accent = DEFAULT_ACCENT): ProjectSettings {
  return {
    accent,
    defaultTransition: { ...DEFAULT_TRANSITION },
    showGrid: true,
  };
}

export interface CreateProjectInput {
  title?: string;
  id?: string;
  withStarterFrame?: boolean;
  canvasBackground?: string;
  accent?: string;
}

/**
 * A blank project that is immediately presentable: one 16:9 frame, a title,
 * a subtitle and a path step. This removes the cold-start problem for new users.
 */
export function createProject(input: CreateProjectInput = {}): Project {
  const timestamp = nowIso();
  const id = input.id ?? createId('doc');
  const accent = input.accent ?? DEFAULT_ACCENT;
  const settings = createDefaultSettings(accent);
  const withStarterFrame = input.withStarterFrame ?? true;

  if (!withStarterFrame) {
    return {
      version: 2,
      id,
      title: input.title ?? '未命名演示',
      createdAt: timestamp,
      updatedAt: timestamp,
      canvas: { background: input.canvasBackground ?? DEFAULT_CANVAS_BACKGROUND },
      frames: [],
      objects: [],
      path: [],
      settings,
    };
  }

  const frame = createFrame({ name: '第 1 页' });
  const title = createTextObject({
    name: '标题',
    frameId: frame.id,
    x: 120,
    y: 210,
    width: 1000,
    height: 190,
    text: '输入标题',
    style: {
      fontFamily: 'serif',
      fontSize: 88,
      fontWeight: 700,
      lineHeight: 1.1,
      letterSpacing: -1.5,
      color: DEFAULT_TEXT_COLOR,
    },
  });
  const subtitle = createTextObject({
    name: '副标题',
    frameId: frame.id,
    x: 124,
    y: 430,
    width: 760,
    height: 120,
    text: '在这里展开你的故事。\n按 T 添加文本，按 F 添加框架。',
    style: {
      fontSize: 26,
      fontWeight: 400,
      lineHeight: 1.6,
      color: DEFAULT_MUTED_COLOR,
    },
  });
  const accentShape = createShapeObject({
    name: '强调圆',
    frameId: frame.id,
    x: 1080,
    y: 430,
    width: 220,
    height: 220,
    shape: 'ellipse',
    opacity: 0.95,
    style: { fill: accent, radius: 110 },
  });
  const accentMark = createTextObject({
    name: '标记',
    frameId: frame.id,
    x: 1080,
    y: 480,
    width: 220,
    height: 110,
    text: '→',
    style: {
      fontFamily: 'sans',
      fontSize: 76,
      fontWeight: 500,
      color: '#fff8ef',
      align: 'center',
      verticalAlign: 'middle',
      lineHeight: 1,
    },
  });

  return {
    version: 2,
    id,
    title: input.title ?? '未命名演示',
    createdAt: timestamp,
    updatedAt: timestamp,
    canvas: { background: input.canvasBackground ?? DEFAULT_CANVAS_BACKGROUND },
    frames: [frame],
    objects: [accentShape, title, subtitle, accentMark],
    path: [createPathStep(frame.id)],
    settings,
  };
}

function style(
  overrides: Partial<TextStyle>,
): Partial<TextStyle> {
  return overrides;
}

/**
 * A finished, multi-frame demo used by the home screen and "open example".
 * It intentionally exercises deep zoom, dark frames, shapes, typography and
 * per-step transition settings.
 */
export function createSampleProject(title = '解幕 · 产品发布'): Project {
  const timestamp = nowIso();
  const accent = DEFAULT_ACCENT;

  const f1 = createFrame({
    name: '开场',
    x: 0,
    y: 0,
    width: 1600,
    height: 900,
    background: '#fbf6ec',
    borderColor: '#e7ddcc',
  });
  const f2 = createFrame({
    name: '问题',
    x: 2050,
    y: -180,
    width: 1200,
    height: 760,
    background: '#16120e',
    borderColor: '#2b241d',
  });
  const f3 = createFrame({
    name: '画布',
    x: 3600,
    y: 100,
    width: 1500,
    height: 900,
    background: '#fbf6ec',
    borderColor: '#e7ddcc',
  });
  const f4 = createFrame({
    name: '路径',
    x: 420,
    y: 1250,
    width: 1400,
    height: 860,
    background: '#f7efe1',
    borderColor: '#e5d8c5',
  });
  const f5 = createFrame({
    name: '结尾',
    x: 2200,
    y: 1480,
    width: 1600,
    height: 900,
    background: '#17120e',
    borderColor: '#2d251d',
  });

  const objects: SceneObject[] = [];

  const text = (
    frameId: string,
    name: string,
    content: string,
    x: number,
    y: number,
    width: number,
    height: number,
    overrides: Partial<TextStyle> = {},
  ) => {
    const object = createTextObject({
      frameId,
      name,
      text: content,
      x,
      y,
      width,
      height,
      style: style(overrides),
    });
    objects.push(object);
    return object;
  };

  const shape = (
    frameId: string,
    name: string,
    x: number,
    y: number,
    width: number,
    height: number,
    shapeKind: ShapeKind,
    overrides: Partial<ShapeStyle> = {},
    opacity = 1,
  ) => {
    const object = createShapeObject({
      frameId,
      name,
      x,
      y,
      width,
      height,
      shape: shapeKind,
      opacity,
      style: overrides,
    });
    objects.push(object);
    return object;
  };

  // Frame 1 — opening
  text(f1.id, '眉题', 'JIEMU / PRESENTATION STUDIO', 112, 92, 720, 30, {
    fontSize: 17,
    fontWeight: 600,
    letterSpacing: 4.4,
    color: accent,
  });
  text(f1.id, '主标题', '让每一次表达，\n都有纵深。', 104, 148, 1180, 310, {
    fontFamily: 'serif',
    fontSize: 108,
    fontWeight: 700,
    lineHeight: 1.07,
    letterSpacing: -2,
    color: '#19140f',
  });
  text(
    f1.id,
    '副标题',
    '不是一页页翻过，而是让观众跟随镜头，\n在想法之间穿行。',
    112,
    492,
    820,
    110,
    {
      fontSize: 27,
      fontWeight: 400,
      lineHeight: 1.65,
      color: '#61594c',
    },
  );
  shape(f1.id, '强调圆', 1210, 470, 250, 250, 'ellipse', {
    fill: accent,
    stroke: 'transparent',
    strokeWidth: 0,
  }, 0.95);
  text(f1.id, '无限符号', '∞', 1210, 496, 250, 190, {
    fontFamily: 'serif',
    fontSize: 150,
    fontWeight: 400,
    color: '#fff7ec',
    align: 'center',
    verticalAlign: 'middle',
    lineHeight: 1,
  });
  shape(f1.id, '强调短线', 112, 658, 160, 4, 'rect', {
    fill: accent,
    stroke: 'transparent',
    strokeWidth: 0,
    radius: 2,
  });
  text(f1.id, '底部提示', '方向键 · 开始漫游', 112, 790, 500, 28, {
    fontSize: 14,
    fontWeight: 500,
    letterSpacing: 3,
    color: '#8c8273',
  });
  shape(f1.id, '轨道环 A', 1120, 150, 110, 110, 'ellipse', {
    fill: '#fbf6ec',
    stroke: '#d9cdbb',
    strokeWidth: 1.5,
  });
  shape(f1.id, '轨道环 B', 1370, 260, 44, 44, 'ellipse', {
    fill: '#fbf6ec',
    stroke: '#d9cdbb',
    strokeWidth: 1.5,
  });

  // Frame 2 — problem
  text(f2.id, '眉题', 'THE PROBLEM', 90, 80, 500, 26, {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: 5,
    color: '#ff8a62',
  });
  text(f2.id, '关键数字', '83%', 80, 130, 700, 260, {
    fontFamily: 'serif',
    fontSize: 200,
    fontWeight: 700,
    lineHeight: 0.95,
    letterSpacing: -6,
    color: '#fbf6ec',
  });
  text(f2.id, '说明', '的观众，只记得住\n上一页和下一页。', 86, 410, 720, 150, {
    fontSize: 38,
    fontWeight: 500,
    lineHeight: 1.5,
    color: '#fbf6ec',
  });
  text(f2.id, '注释', '信息被切碎，注意力被翻页打断。', 86, 610, 640, 32, {
    fontSize: 17,
    fontWeight: 400,
    color: '#a39584',
  });
  shape(f2.id, '描边环', 820, 200, 260, 260, 'ellipse', {
    fill: '#16120e',
    stroke: accent,
    strokeWidth: 2,
  });
  shape(f2.id, '细环', 890, 270, 260, 260, 'ellipse', {
    fill: '#16120e',
    stroke: '#fbf6ec',
    strokeWidth: 1,
  }, 0.22);
  text(f2.id, '箭头', '→', 900, 320, 220, 100, {
    fontFamily: 'sans',
    fontSize: 64,
    fontWeight: 400,
    color: accent,
    align: 'center',
    verticalAlign: 'middle',
  });

  // Frame 3 — canvas
  text(f3.id, '眉题', 'THE CANVAS', 100, 80, 500, 30, {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: 5,
    color: accent,
  });
  text(f3.id, '主标题', '不是页面，\n是一张画布。', 96, 126, 1000, 210, {
    fontFamily: 'serif',
    fontSize: 76,
    fontWeight: 700,
    lineHeight: 1.15,
    letterSpacing: -1.5,
    color: '#19140f',
  });
  text(
    f3.id,
    '副标题',
    '把论点、证据、故事铺在同一张无限画布上，\n再用镜头把它们串起来。',
    100,
    364,
    820,
    86,
    {
      fontSize: 23,
      fontWeight: 400,
      lineHeight: 1.6,
      color: '#655c4f',
    },
  );

  const cards = [
    {
      x: 100,
      no: '01',
      title: '铺开',
      body: '内容不再被 16:9 裁切，\n细节可以留在原处。',
    },
    {
      x: 520,
      no: '02',
      title: '连线',
      body: '用空间关系组织论据，\n让结构被看见。',
    },
    {
      x: 940,
      no: '03',
      title: '取景',
      body: '用镜头控制节奏，\n每一站都有呼吸。',
    },
  ];

  for (const card of cards) {
    shape(f3.id, `卡片 ${card.no}`, card.x, 500, 396, 250, 'rect', {
      fill: '#f2eadc',
      stroke: '#e0d4c1',
      strokeWidth: 1,
      radius: 22,
    });
    text(f3.id, `序号 ${card.no}`, `${card.no} / ${card.title}`, card.x + 28, 530, 300, 40, {
      fontSize: 22,
      fontWeight: 600,
      color: '#2a241c',
    });
    text(f3.id, `说明 ${card.no}`, card.body, card.x + 28, 584, 330, 80, {
      fontSize: 17,
      fontWeight: 400,
      lineHeight: 1.65,
      color: '#7a7062',
    });
  }
  shape(f3.id, '强调竖条', 1370, 126, 8, 170, 'rect', {
    fill: accent,
    stroke: 'transparent',
    strokeWidth: 0,
    radius: 4,
  });
  text(
    f3.id,
    '底注',
    '在这张画布上，框架只是取景框，内容可以自由生长。',
    100,
    804,
    1100,
    30,
    {
      fontSize: 15,
      fontWeight: 400,
      color: '#8c8273',
    },
  );

  // Frame 4 — journey
  text(f4.id, '眉题', 'THE JOURNEY', 100, 80, 500, 30, {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: 5,
    color: accent,
  });
  text(f4.id, '主标题', '镜头，就是叙事。', 96, 126, 900, 100, {
    fontFamily: 'serif',
    fontSize: 64,
    fontWeight: 700,
    lineHeight: 1.1,
    letterSpacing: -1,
    color: '#19140f',
  });
  text(
    f4.id,
    '副标题',
    '把框架按顺序加入路径，每一站都有自己的\n速度、节奏和呼吸。',
    100,
    250,
    740,
    86,
    {
      fontSize: 23,
      fontWeight: 400,
      lineHeight: 1.6,
      color: '#655c4f',
    },
  );
  shape(f4.id, '路径线', 170, 520, 960, 3, 'rect', {
    fill: '#c9b9a1',
    stroke: 'transparent',
    strokeWidth: 0,
  });

  const stops = [
    { x: 120, no: '1', label: '开场', fill: '#1c1712', color: '#fbf6ec' },
    { x: 520, no: '2', label: '冲突', fill: accent, color: '#fff8ef' },
    { x: 920, no: '3', label: '解决', fill: '#1c1712', color: '#fbf6ec' },
  ];
  for (const stop of stops) {
    shape(f4.id, `站点 ${stop.no}`, stop.x, 462, 120, 120, 'ellipse', {
      fill: stop.fill,
      stroke: 'transparent',
      strokeWidth: 0,
      radius: 60,
    });
    text(f4.id, `站点数字 ${stop.no}`, stop.no, stop.x, 478, 120, 80, {
      fontFamily: 'serif',
      fontSize: 38,
      fontWeight: 600,
      color: stop.color,
      align: 'center',
      verticalAlign: 'middle',
    });
    text(f4.id, `站点名称 ${stop.no}`, stop.label, stop.x - 20, 606, 160, 36, {
      fontSize: 18,
      fontWeight: 500,
      letterSpacing: 1,
      color: '#5e5548',
      align: 'center',
    });
  }

  shape(f4.id, '引用卡片', 1080, 360, 260, 300, 'rect', {
    fill: '#1c1712',
    stroke: 'transparent',
    strokeWidth: 0,
    radius: 22,
  });
  text(f4.id, '引用', '每一次\n转场，\n都是一次\n取景。', 1110, 396, 200, 180, {
    fontFamily: 'serif',
    fontSize: 26,
    fontWeight: 500,
    lineHeight: 1.35,
    color: '#fbf6ec',
  });
  text(f4.id, '引用落款', '— 镜头笔记', 1110, 600, 200, 24, {
    fontSize: 14,
    fontWeight: 400,
    letterSpacing: 1,
    color: accent,
  });

  // Frame 5 — closing
  text(f5.id, '眉题', 'YOUR TURN', 110, 100, 500, 28, {
    fontSize: 16,
    fontWeight: 600,
    letterSpacing: 5,
    color: accent,
  });
  text(f5.id, '主标题', '把想法，\n放进展开的画布。', 104, 160, 1240, 250, {
    fontFamily: 'serif',
    fontSize: 88,
    fontWeight: 700,
    lineHeight: 1.1,
    letterSpacing: -2,
    color: '#fbf6ec',
  });
  text(
    f5.id,
    '副标题',
    '从一张空白画布开始，\n下一次表达，不必从第 1 页开始。',
    110,
    480,
    820,
    100,
    {
      fontSize: 26,
      fontWeight: 400,
      lineHeight: 1.6,
      color: '#c8bbaa',
    },
  );
  shape(f5.id, '行动按钮', 110, 640, 340, 80, 'rect', {
    fill: accent,
    stroke: 'transparent',
    strokeWidth: 0,
    radius: 40,
  });
  text(f5.id, '行动按钮文字', '开始创作 →', 110, 660, 340, 40, {
    fontSize: 22,
    fontWeight: 600,
    color: '#fff8ef',
    align: 'center',
    verticalAlign: 'middle',
  });
  shape(f5.id, '轨道环', 1140, 220, 320, 320, 'ellipse', {
    fill: '#17120e',
    stroke: accent,
    strokeWidth: 1.5,
  });
  shape(f5.id, '内环', 1220, 300, 160, 160, 'ellipse', {
    fill: '#17120e',
    stroke: '#fbf6ec',
    strokeWidth: 1,
  }, 0.25);
  shape(f5.id, '光点', 1290, 370, 20, 20, 'ellipse', {
    fill: accent,
    stroke: 'transparent',
    strokeWidth: 0,
  });
  text(f5.id, '页脚', 'JIEMU STUDIO · 2026', 110, 790, 500, 26, {
    fontSize: 14,
    fontWeight: 500,
    letterSpacing: 4,
    color: '#8f8373',
  });

  const frames = [f1, f2, f3, f4, f5];
  const frameById = new Map(frames.map((frame) => [frame.id, frame]));

  // Object helpers above receive frame-local coordinates. Lift every object
  // into world space so each frame's content sits inside its own frame.
  const placedObjects = objects.map((object) => {
    const frame = object.frameId ? frameById.get(object.frameId) : undefined;
    if (!frame) return object;
    return { ...object, x: object.x + frame.x, y: object.y + frame.y };
  });

  return {
    version: 2,
    id: createId('doc'),
    title,
    createdAt: timestamp,
    updatedAt: timestamp,
    canvas: { background: '#eae2d4' },
    frames,
    objects: placedObjects,
    path: [
      createPathStep(f1.id, { duration: 900, easing: 'smooth', dip: 0.1 }),
      createPathStep(f2.id, { duration: 1200, easing: 'smooth', dip: 0.26 }),
      createPathStep(f3.id, { duration: 1100, easing: 'glide', dip: 0.2 }),
      createPathStep(f4.id, { duration: 1200, easing: 'dramatic', dip: 0.18 }),
      createPathStep(f5.id, { duration: 1400, easing: 'smooth', dip: 0.28 }),
    ],
    settings: {
      accent,
      defaultTransition: { duration: 1100, easing: 'smooth', dip: 0.22 },
      showGrid: true,
    },
  };
}

/**
 * Clone a project with fresh document/frame/object/step ids. Used by
 * "duplicate" and by JSON import so imports never overwrite local work.
 */
export function duplicateProject(project: Project, title?: string): Project {
  const timestamp = nowIso();
  const frameIdMap = new Map<string, string>();

  const frames = project.frames.map((frame) => {
    const id = createId('frame');
    frameIdMap.set(frame.id, id);
    return { ...frame, id };
  });

  const objectIdMap = new Map<string, string>();
  const objects = project.objects.map((object) => {
    const id = createId('obj');
    objectIdMap.set(object.id, id);
    const mappedFrameId = object.frameId ? (frameIdMap.get(object.frameId) ?? null) : null;
    return { ...object, id, frameId: mappedFrameId };
  });

  const path = project.path
    .map((step) => {
      if (step.target.type === 'frame') {
        const mappedFrameId = frameIdMap.get(step.target.frameId);
        return mappedFrameId
          ? { ...step, id: createId('step'), target: frameTarget(mappedFrameId) }
          : null;
      }
      if (step.target.type === 'object') {
        const mappedObjectId = objectIdMap.get(step.target.objectId);
        return mappedObjectId
          ? { ...step, id: createId('step'), target: objectTarget(mappedObjectId) }
          : null;
      }
      return { ...step, id: createId('step') };
    })
    .filter((step): step is PathStep => step !== null);

  return {
    ...project,
    id: createId('doc'),
    title: title ?? `${project.title} 副本`,
    createdAt: timestamp,
    updatedAt: timestamp,
    frames,
    objects,
    path,
  };
}
