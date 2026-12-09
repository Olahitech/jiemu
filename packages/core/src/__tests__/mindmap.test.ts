import { describe, expect, it } from 'vitest';
import {
  createMindmapData,
  createMindmapFromText,
  createMindmapObject,
  createProject,
} from '../model/factories';
import {
  addMindmapChild,
  addMindmapSibling,
  colorMindmapBranch,
  deleteMindmapNode,
  getMindmapNodeTrail,
  getVisibleMindmapNodes,
  layoutMindmap,
  moveMindmapNode,
  patchMindmapNode,
  reflowMindmapObject,
  setMindmapDirection,
} from '../model/mindmap';
import { addObject, updateMindmapObject } from '../model/operations';
import {
  normalizeProject,
  parseProjectJson,
  ProjectValidationError,
} from '../model/validate';
import type { MindmapObject, Project } from '../model/schema';

function childTexts(map: ReturnType<typeof createMindmapData>): string[] {
  const root = map.nodes.find((node) => node.id === map.rootId)!;
  return map.nodes.filter((node) => node.parentId === root.id).map((node) => node.text);
}

function rootCenter(object: MindmapObject) {
  const layout = layoutMindmap(object.map);
  return {
    x: object.x + layout.root.x + layout.root.width / 2,
    y: object.y + layout.root.y + layout.root.height / 2,
  };
}

describe('mind map data', () => {
  it('creates a valid root with colored branches', () => {
    const map = createMindmapData({ rootText: '产品路线', branchTexts: ['发现', '设计'] });
    expect(map.direction).toBe('both');
    expect(childTexts(map)).toEqual(['发现', '设计']);
    const root = map.nodes.find((node) => node.id === map.rootId)!;
    expect(root.parentId).toBeNull();
    const children = map.nodes.filter((node) => node.parentId === root.id);
    expect(new Set(children.map((node) => node.color)).size).toBe(2);
    expect(children.every((node) => node.color !== root.color)).toBe(true);
  });

  it('builds a map from an outline', () => {
    const object = createMindmapFromText('季度目标\n增长\n留存\n\n品牌');
    const root = object.map.nodes.find((node) => node.id === object.map.rootId)!;
    expect(root.text).toBe('季度目标');
    expect(childTexts(object.map)).toEqual(['增长', '留存', '品牌']);
    expect(object.width).toBeGreaterThan(0);
    expect(object.height).toBeGreaterThan(0);
  });

  it('adds children and siblings without mutating the source map', () => {
    const map = createMindmapData({ branchTexts: ['A'] });
    const branch = map.nodes.find((node) => node.parentId === map.rootId)!;
    const child = addMindmapChild(map, branch.id, 'A1')!;
    expect(child.map.nodes).toHaveLength(map.nodes.length + 1);
    expect(map.nodes).toHaveLength(2);
    expect(child.node.parentId).toBe(branch.id);

    const sibling = addMindmapSibling(child.map, child.node.id, 'A2')!;
    expect(sibling.node.parentId).toBe(branch.id);
    expect(getMindmapNodeTrail(sibling.map, sibling.node.id).map((node) => node.text)).toEqual([
      '核心主题',
      'A',
      'A2',
    ]);
  });

  it('refuses to delete the root but removes whole branches', () => {
    const map = createMindmapData({ branchTexts: ['A', 'B'] });
    const branch = map.nodes.find((node) => node.parentId === map.rootId)!;
    const childChange = addMindmapChild(map, branch.id)!;
    const grandchild = addMindmapChild(childChange.map, childChange.node.id)!.node;
    expect(deleteMindmapNode(map, map.rootId)).toBe(map);
    const trimmed = deleteMindmapNode(map, branch.id);
    expect(trimmed.nodes.some((node) => node.id === branch.id)).toBe(false);
    expect(trimmed.nodes.some((node) => node.id === grandchild.id)).toBe(false);
    expect(trimmed.nodes).toHaveLength(2);
  });

  it('moves nodes and rejects cycles or root moves', () => {
    const map = createMindmapData({ branchTexts: ['A', 'B'] });
    const [a, b] = map.nodes.filter((node) => node.parentId === map.rootId);
    const aChild = addMindmapChild(map, a!.id)!.node;
    const moved = moveMindmapNode(map, b!.id, a!.id);
    expect(moved.nodes.find((node) => node.id === b!.id)!.parentId).toBe(a!.id);

    const cycle = moveMindmapNode(moved, a!.id, aChild.id);
    expect(cycle).toBe(moved);
    const rootMove = moveMindmapNode(moved, moved.rootId, b!.id);
    expect(rootMove).toBe(moved);
  });

  it('colors a branch and everything beneath it', () => {
    const map = createMindmapData({ branchTexts: ['A', 'B'] });
    const branch = map.nodes.find((node) => node.parentId === map.rootId)!;
    const childChange = addMindmapChild(map, branch.id)!;
    const next = colorMindmapBranch(childChange.map, branch.id, '#123456');
    expect(next.nodes.find((node) => node.id === branch.id)!.color).toBe('#123456');
    expect(next.nodes.find((node) => node.id === childChange.node.id)!.color).toBe('#123456');
    expect(next.nodes.find((node) => node.id === map.rootId)!.color).not.toBe('#123456');
  });

  it('switches layout direction', () => {
    const map = setMindmapDirection(createMindmapData(), 'right');
    expect(map.direction).toBe('right');
    expect(setMindmapDirection(map, 'right')).toBe(map);
  });
});

describe('mind map layout', () => {
  it('lays a right map out in one column flow', () => {
    const map = createMindmapData({ direction: 'right', branchTexts: ['A', 'B'] });
    const layout = layoutMindmap(map);
    const root = layout.root;
    expect(layout.nodes.every((node) => node.side === 'root' || node.side === 'right')).toBe(true);
    for (const node of layout.nodes) {
      expect(node.x).toBeGreaterThanOrEqual(0);
      expect(node.y).toBeGreaterThanOrEqual(0);
      expect(node.x + node.width).toBeLessThanOrEqual(layout.width);
      expect(node.y + node.height).toBeLessThanOrEqual(layout.height);
      if (!node.isRoot) expect(node.x).toBeGreaterThan(root.x + root.width);
    }
  });

  it('alternates sides in both direction', () => {
    const map = createMindmapData({ branchTexts: ['A', 'B', 'C'] });
    const layout = layoutMindmap(map);
    const sides = layout.nodes
      .filter((node) => node.depth === 1)
      .sort((a, b) => a.text.localeCompare(b.text))
      .map((node) => node.side);
    expect(sides).toEqual(['right', 'left', 'right']);
  });

  it('collapses descendants without deleting them', () => {
    const map = createMindmapData({ branchTexts: ['A', 'B'] });
    const branch = map.nodes.find((node) => node.parentId === map.rootId)!;
    const withChild = addMindmapChild(map, branch.id, 'A1')!.map;
    const collapsed = patchMindmapNode(withChild, branch.id, { collapsed: true });
    const layout = layoutMindmap(collapsed);
    expect(layout.nodes.some((node) => node.text === 'A1')).toBe(false);
    expect(getVisibleMindmapNodes(collapsed).some((node) => node.text === 'A1')).toBe(false);
    expect(layout.nodeById.get(branch.id)!.hiddenDescendants).toBe(1);
    expect(collapsed.nodes).toHaveLength(withChild.nodes.length);
  });

  it('wraps long text into a taller node', () => {
    const map = createMindmapData({ rootText: '短' });
    const longMap = patchMindmapNode(
      map,
      map.rootId,
      { text: '这是一段很长的根主题文字，用来验证自动换行以后节点高度会增加，而宽度保持在允许的范围内。' },
    );
    const shortNode = layoutMindmap(map).root;
    const longNode = layoutMindmap(longMap).root;
    expect(longNode.height).toBeGreaterThan(shortNode.height);
    expect(longNode.width).toBeLessThanOrEqual(300);
  });
});

describe('mind map object geometry', () => {
  it('anchors the root while the tree grows', () => {
    const object = createMindmapObject({ x: 120, y: 240, branchTexts: ['A', 'B'] });
    const before = rootCenter(object);
    const project = addObject(createProject(), object);
    const branch = object.map.nodes.find((node) => node.parentId === object.map.rootId)!;
    const grown = addMindmapChild(object.map, branch.id, 'A1')!;
    const next = updateMindmapObject(project, object.id, { map: grown.map });
    const updated = next.objects.find((item) => item.id === object.id) as MindmapObject;
    const after = rootCenter(updated);
    expect(Math.abs(after.x - before.x)).toBeLessThanOrEqual(1);
    expect(Math.abs(after.y - before.y)).toBeLessThanOrEqual(1);
    expect(updated.width).toBe(layoutMindmap(updated.map).width);
    expect(updated.height).toBe(layoutMindmap(updated.map).height);
  });

  it('keeps object geometry stable when reflowing an unchanged map', () => {
    const object = createMindmapObject({ x: -40, y: 30 });
    const reflowed = reflowMindmapObject(object);
    expect(reflowed.x).toBe(object.x);
    expect(reflowed.y).toBe(object.y);
    expect(reflowed.width).toBe(object.width);
    expect(reflowed.height).toBe(object.height);
  });

  it('normalizes imported map geometry and path targets', () => {
    const object = createMindmapObject({ x: 10, y: 20 });
    const broken = { ...object, width: 1, height: 1 };
    const project = normalizeProject(
      addObject(createProject(), broken as MindmapObject),
    );
    const imported = project.objects.find((item) => item.id === object.id) as MindmapObject;
    expect(imported.width).toBe(layoutMindmap(imported.map).width);
    expect(imported.height).toBe(layoutMindmap(imported.map).height);

    const projectWithPath: Project = {
      ...project,
      path: [
        {
          ...project.path[0]!,
          id: 'step-mm',
          target: { type: 'object', objectId: object.id },
        },
      ],
    };
    const parsed = parseProjectJson(JSON.stringify(projectWithPath));
    expect(parsed.version).toBe(2);
    expect(parsed.path[0]!.target).toEqual({ type: 'object', objectId: object.id });
  });

  it('rejects invalid trees on import', () => {
    const object = createMindmapObject();
    const project = addObject(createProject(), object);
    const broken = JSON.parse(JSON.stringify(project)) as {
      objects: Array<{ type: string; map?: { nodes: Array<{ id: string; parentId: string | null }> } }>;
    };
    const map = broken.objects.find((item) => item.type === 'mindmap')!.map!;
    map.nodes[1]!.parentId = map.nodes[1]!.id;
    expect(() => parseProjectJson(JSON.stringify(broken))).toThrow(ProjectValidationError);
  });
});
