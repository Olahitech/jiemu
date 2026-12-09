import { clamp } from '../geometry';
import { createId } from '../ids';
import type {
  MindmapData,
  MindmapDirection,
  MindmapNode,
  MindmapObject,
} from './schema';

export const MINDMAP_DIRECTION_LABELS: Record<MindmapDirection, string> = {
  both: '双向展开',
  right: '向右展开',
};

export const MINDMAP_BRANCH_COLORS = [
  '#ff6b45',
  '#3f7f6b',
  '#5b6bb5',
  '#b05a7a',
  '#b07a2c',
  '#4f7a9c',
  '#7a5ca8',
  '#67733f',
] as const;

/** Breathing room between the outermost node and the object bounding box. */
export const MINDMAP_CANVAS_PADDING = 28;
/** Horizontal distance between a parent and its child column. */
export const MINDMAP_GAP_X = 88;
/** Vertical distance between sibling subtrees. */
export const MINDMAP_GAP_Y = 18;

const ROOT_MAX_WIDTH = 300;
const CHILD_MAX_WIDTH = 224;
const ROOT_MIN_WIDTH = 148;
const CHILD_MIN_WIDTH = 92;
const MAX_WRAPPED_LINES = 6;

export type MindmapSide = 'root' | 'left' | 'right';

export interface MindmapLayoutNode {
  id: string;
  parentId: string | null;
  text: string;
  note: string;
  color: string;
  collapsed: boolean;
  depth: number;
  side: MindmapSide;
  isRoot: boolean;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Descendants hidden by this node's collapsed state. */
  hiddenDescendants: number;
}

export interface MindmapLayout {
  nodes: MindmapLayoutNode[];
  nodeById: Map<string, MindmapLayoutNode>;
  root: MindmapLayoutNode;
  /** Object-space width, including canvas padding. */
  width: number;
  /** Object-space height, including canvas padding. */
  height: number;
}

interface NodeSize {
  width: number;
  height: number;
}

function isWideChar(char: string): boolean {
  return /[\u1100-\u11ff\u2e80-\ua4cf\ua960-\ua97f\uac00-\ud7af\uf900-\ufaff\ufe10-\ufe6f\uff00-\uffef]/u.test(
    char,
  );
}

function charWidth(char: string, fontSize: number): number {
  if (char === ' ') return fontSize * 0.32;
  if (char === '\t') return fontSize * 1.2;
  if (isWideChar(char)) return fontSize;
  if (/[MW@#%&]/.test(char)) return fontSize * 0.82;
  if (/[ilI.,'`:;!|]/.test(char)) return fontSize * 0.3;
  return fontSize * 0.56;
}

function textWidth(text: string, fontSize: number): number {
  let width = 0;
  for (const char of Array.from(text)) width += charWidth(char, fontSize);
  return width;
}

function wrapText(text: string, fontSize: number, maxWidth: number): string[] {
  const explicitLines = text.split('\n');
  const lines: string[] = [];

  for (const explicit of explicitLines) {
    if (explicit.length === 0) {
      lines.push('');
      continue;
    }

    let current = '';
    let currentWidth = 0;
    for (const char of Array.from(explicit)) {
      const width = charWidth(char, fontSize);
      if (current.length > 0 && currentWidth + width > maxWidth) {
        lines.push(current);
        current = char;
        currentWidth = width;
      } else {
        current += char;
        currentWidth += width;
      }
    }
    lines.push(current);
  }

  return lines.length > 0 ? lines : [''];
}

function measureNode(node: MindmapNode, isRoot: boolean): NodeSize {
  const fontSize = isRoot ? 17 : 13;
  const paddingX = isRoot ? 18 : 13;
  const paddingY = isRoot ? 14 : 10;
  const maxWidth = isRoot ? ROOT_MAX_WIDTH : CHILD_MAX_WIDTH;
  const minWidth = isRoot ? ROOT_MIN_WIDTH : CHILD_MIN_WIDTH;
  const content = node.text.trim() || '未命名主题';
  const naturalWidth = Math.max(
    ...content.split('\n').map((line) => textWidth(line, fontSize)),
    minWidth - paddingX * 2,
  );
  const width = Math.round(clamp(naturalWidth + paddingX * 2, minWidth, maxWidth));
  const contentWidth = Math.max(24, width - paddingX * 2);
  const lines = wrapText(content, fontSize, contentWidth);
  const visibleLines = Math.min(MAX_WRAPPED_LINES, Math.max(1, lines.length));
  const lineHeight = fontSize * 1.38;
  const height = Math.round(
    Math.max(isRoot ? 48 : 38, visibleLines * lineHeight + paddingY * 2),
  );

  return { width, height };
}

function childrenMap(map: MindmapData): Map<string | null, MindmapNode[]> {
  const result = new Map<string | null, MindmapNode[]>();
  for (const node of map.nodes) {
    const bucket = result.get(node.parentId);
    if (bucket) bucket.push(node);
    else result.set(node.parentId, [node]);
  }
  return result;
}

function countDescendants(map: MindmapData, nodeId: string): number {
  const children = childrenMap(map);
  let count = 0;
  const stack = [...(children.get(nodeId) ?? [])];
  while (stack.length > 0) {
    const node = stack.pop()!;
    count += 1;
    stack.push(...(children.get(node.id) ?? []));
  }
  return count;
}

export function getMindmapNode(map: MindmapData, nodeId: string): MindmapNode | undefined {
  return map.nodes.find((node) => node.id === nodeId);
}

export function getMindmapChildren(map: MindmapData, parentId: string): MindmapNode[] {
  return map.nodes.filter((node) => node.parentId === parentId);
}

/** Root → node path, including both ends. */
export function getMindmapNodeTrail(map: MindmapData, nodeId: string): MindmapNode[] {
  const byId = new Map(map.nodes.map((node) => [node.id, node]));
  const trail: MindmapNode[] = [];
  const seen = new Set<string>();
  let cursor = byId.get(nodeId);
  while (cursor) {
    if (seen.has(cursor.id)) break;
    seen.add(cursor.id);
    trail.push(cursor);
    cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
  }
  return trail.reverse();
}

export function getMindmapDescendantIds(map: MindmapData, nodeId: string): string[] {
  const children = childrenMap(map);
  const ids: string[] = [];
  const stack = [...(children.get(nodeId) ?? [])];
  while (stack.length > 0) {
    const node = stack.pop()!;
    ids.push(node.id);
    stack.push(...(children.get(node.id) ?? []));
  }
  return ids;
}

export function isMindmapDescendant(
  map: MindmapData,
  ancestorId: string,
  nodeId: string,
): boolean {
  return getMindmapDescendantIds(map, ancestorId).includes(nodeId);
}

/**
 * Visible nodes in pre-order. Descendants of collapsed nodes are omitted from
 * both layout and rendering, but remain in the document.
 */
export function getVisibleMindmapNodes(map: MindmapData): MindmapNode[] {
  const children = childrenMap(map);
  const byId = new Map(map.nodes.map((node) => [node.id, node]));
  const visible: MindmapNode[] = [];
  const visited = new Set<string>();

  const walk = (nodeId: string) => {
    if (visited.has(nodeId)) return;
    const node = byId.get(nodeId);
    if (!node) return;
    visited.add(nodeId);
    visible.push(node);
    if (node.collapsed) return;
    for (const child of children.get(node.id) ?? []) walk(child.id);
  };

  walk(map.rootId);
  return visible;
}

/**
 * Pure layout used by the canvas, presenter, previews and the full editor.
 * All coordinates are object-local; the object's `x`/`y` remain world-space.
 */
export function layoutMindmap(map: MindmapData): MindmapLayout {
  const byId = new Map(map.nodes.map((node) => [node.id, node]));
  const root = byId.get(map.rootId) ?? map.nodes[0]!;
  const children = childrenMap(map);
  const sizes = new Map<string, NodeSize>();
  for (const node of map.nodes) {
    sizes.set(node.id, measureNode(node, node.id === root.id));
  }

  const heightMemo = new Map<string, number>();
  const subtreeHeight = (nodeId: string): number => {
    const memo = heightMemo.get(nodeId);
    if (memo !== undefined) return memo;
    const node = byId.get(nodeId);
    if (!node) return 0;
    const own = sizes.get(nodeId)?.height ?? 38;
    const visibleChildren = node.collapsed ? [] : (children.get(nodeId) ?? []);
    if (visibleChildren.length === 0) {
      heightMemo.set(nodeId, own);
      return own;
    }
    const childrenHeight =
      visibleChildren.reduce((sum, child) => sum + subtreeHeight(child.id), 0) +
      MINDMAP_GAP_Y * (visibleChildren.length - 1);
    const total = Math.max(own, childrenHeight);
    heightMemo.set(nodeId, total);
    return total;
  };

  const rootChildren = root.collapsed ? [] : (children.get(root.id) ?? []);
  const sideByNode = new Map<string, MindmapSide>([[root.id, 'root']]);
  const rightRoots: MindmapNode[] = [];
  const leftRoots: MindmapNode[] = [];

  if (map.direction === 'right') {
    for (const child of rootChildren) {
      rightRoots.push(child);
      sideByNode.set(child.id, 'right');
    }
  } else {
    rootChildren.forEach((child, index) => {
      if (index % 2 === 0) {
        rightRoots.push(child);
        sideByNode.set(child.id, 'right');
      } else {
        leftRoots.push(child);
        sideByNode.set(child.id, 'left');
      }
    });
  }

  const positionById = new Map<string, { x: number; y: number }>();
  const rootSize = sizes.get(root.id)!;
  const placed: MindmapLayoutNode[] = [];

  const place = (
    nodeId: string,
    side: Exclude<MindmapSide, 'root'>,
    nearX: number,
    startY: number,
    blockHeight: number,
    depth: number,
  ) => {
    const node = byId.get(nodeId);
    const size = sizes.get(nodeId);
    if (!node || !size) return;

    const x = side === 'right' ? nearX : nearX - size.width;
    const y = startY + (blockHeight - size.height) / 2;
    positionById.set(node.id, { x, y });

    const visibleChildren = node.collapsed ? [] : (children.get(node.id) ?? []);
    for (const child of visibleChildren) sideByNode.set(child.id, side);

    placed.push({
      ...node,
      depth,
      side,
      isRoot: false,
      x,
      y,
      width: size.width,
      height: size.height,
      hiddenDescendants: node.collapsed ? countDescendants(map, node.id) : 0,
    });

    if (visibleChildren.length === 0) return;

    const childHeights = visibleChildren.map((child) => subtreeHeight(child.id));
    const totalHeight =
      childHeights.reduce((sum, height) => sum + height, 0) +
      MINDMAP_GAP_Y * (visibleChildren.length - 1);
    let cursorY = startY + (blockHeight - totalHeight) / 2;
    const childNearX = side === 'right' ? x + size.width + MINDMAP_GAP_X : x - MINDMAP_GAP_X;

    visibleChildren.forEach((child, index) => {
      const childHeight = childHeights[index] ?? 0;
      place(child.id, side, childNearX, cursorY, childHeight, depth + 1);
      cursorY += childHeight + MINDMAP_GAP_Y;
    });
  };

  // Root center is the origin while placing branches. Each side is centered
  // independently, which keeps the root visually between both wings.
  const placeSide = (roots: MindmapNode[], side: Exclude<MindmapSide, 'root'>, nearX: number) => {
    const heights = roots.map((node) => subtreeHeight(node.id));
    const totalHeight =
      heights.reduce((sum, height) => sum + height, 0) +
      MINDMAP_GAP_Y * Math.max(0, roots.length - 1);
    let cursorY = -totalHeight / 2;
    roots.forEach((node, index) => {
      const height = heights[index] ?? 0;
      place(node.id, side, nearX, cursorY, height, 1);
      cursorY += height + MINDMAP_GAP_Y;
    });
  };

  placeSide(rightRoots, 'right', rootSize.width + MINDMAP_GAP_X);
  placeSide(leftRoots, 'left', -MINDMAP_GAP_X);

  const rootPosition = { x: 0, y: -rootSize.height / 2 };
  positionById.set(root.id, rootPosition);
  placed.push({
    ...root,
    depth: 0,
    side: 'root',
    isRoot: true,
    x: rootPosition.x,
    y: rootPosition.y,
    width: rootSize.width,
    height: rootSize.height,
    hiddenDescendants: root.collapsed ? countDescendants(map, root.id) : 0,
  });

  const minX = Math.min(...placed.map((node) => node.x));
  const minY = Math.min(...placed.map((node) => node.y));
  const maxX = Math.max(...placed.map((node) => node.x + node.width));
  const maxY = Math.max(...placed.map((node) => node.y + node.height));
  const offsetX = MINDMAP_CANVAS_PADDING - minX;
  const offsetY = MINDMAP_CANVAS_PADDING - minY;

  const nodes = placed
    .map((node) => ({
      ...node,
      x: Math.round(node.x + offsetX),
      y: Math.round(node.y + offsetY),
    }))
    .sort((a, b) => {
      if (a.depth !== b.depth) return a.depth - b.depth;
      if (a.side === b.side) return a.y - b.y;
      if (a.isRoot) return -1;
      if (b.isRoot) return 1;
      return a.side === 'left' ? -1 : 1;
    });

  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  return {
    nodes,
    nodeById,
    root: nodeById.get(root.id)!,
    width: Math.ceil(maxX - minX + MINDMAP_CANVAS_PADDING * 2),
    height: Math.ceil(maxY - minY + MINDMAP_CANVAS_PADDING * 2),
  };
}

/**
 * Recompute object geometry from the map while keeping the root node's world
 * center fixed. This is what makes inline editing feel stable even when a
 * branch changes size or wraps onto another line.
 */
export function reflowMindmapObject(
  object: MindmapObject,
  map: MindmapData = object.map,
): MindmapObject {
  const previous = layoutMindmap(object.map);
  const next = layoutMindmap(map);
  const rootCenterX = object.x + previous.root.x + previous.root.width / 2;
  const rootCenterY = object.y + previous.root.y + previous.root.height / 2;

  return {
    ...object,
    map,
    x: Math.round(rootCenterX - next.root.x - next.root.width / 2),
    y: Math.round(rootCenterY - next.root.y - next.root.height / 2),
    width: next.width,
    height: next.height,
  };
}

export interface MindmapNodeChange {
  map: MindmapData;
  node: MindmapNode;
}

export function addMindmapChild(
  map: MindmapData,
  parentId: string,
  text = '新主题',
): MindmapNodeChange | null {
  const parent = getMindmapNode(map, parentId);
  if (!parent || map.nodes.length >= 1_000) return null;

  const node: MindmapNode = {
    id: createId('mm'),
    parentId,
    text,
    note: '',
    color: parent.color,
    collapsed: false,
  };

  return {
    map: {
      ...map,
      nodes: [
        ...map.nodes.map((item) =>
          item.id === parentId ? { ...item, collapsed: false } : item,
        ),
        node,
      ],
    },
    node,
  };
}

export function addMindmapSibling(
  map: MindmapData,
  nodeId: string,
  text = '新主题',
): MindmapNodeChange | null {
  const node = getMindmapNode(map, nodeId);
  if (!node || node.parentId === null) return null;
  return addMindmapChild(map, node.parentId, text);
}

export function patchMindmapNode(
  map: MindmapData,
  nodeId: string,
  patch: Partial<Pick<MindmapNode, 'text' | 'note' | 'color' | 'collapsed'>>,
): MindmapData {
  let changed = false;
  const nodes = map.nodes.map((node) => {
    if (node.id !== nodeId) return node;
    changed = true;
    return { ...node, ...patch };
  });
  return changed ? { ...map, nodes } : map;
}

/**
 * Remove a node and its whole subtree. The root cannot be deleted; callers
 * should delete the whole mindmap object instead.
 */
export function deleteMindmapNode(map: MindmapData, nodeId: string): MindmapData {
  if (nodeId === map.rootId || !getMindmapNode(map, nodeId)) return map;
  const removed = new Set([nodeId, ...getMindmapDescendantIds(map, nodeId)]);
  return { ...map, nodes: map.nodes.filter((node) => !removed.has(node.id)) };
}

export function moveMindmapNode(
  map: MindmapData,
  nodeId: string,
  newParentId: string,
): MindmapData {
  const node = getMindmapNode(map, nodeId);
  const parent = getMindmapNode(map, newParentId);
  if (!node || !parent || nodeId === map.rootId) return map;
  if (node.parentId === newParentId) return map;
  if (nodeId === newParentId || isMindmapDescendant(map, nodeId, newParentId)) return map;

  return {
    ...map,
    nodes: map.nodes.map((item) => {
      if (item.id === nodeId) return { ...item, parentId: newParentId };
      if (item.id === newParentId) return { ...item, collapsed: false };
      return item;
    }),
  };
}

/** Apply a branch color to a node and everything beneath it. */
export function colorMindmapBranch(
  map: MindmapData,
  nodeId: string,
  color: string,
): MindmapData {
  if (!getMindmapNode(map, nodeId)) return map;
  const ids = new Set([nodeId, ...getMindmapDescendantIds(map, nodeId)]);
  return {
    ...map,
    nodes: map.nodes.map((node) => (ids.has(node.id) ? { ...node, color } : node)),
  };
}

export function setMindmapDirection(
  map: MindmapData,
  direction: MindmapDirection,
): MindmapData {
  return map.direction === direction ? map : { ...map, direction };
}
