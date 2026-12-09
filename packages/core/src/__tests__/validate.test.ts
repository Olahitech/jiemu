import { describe, expect, it } from 'vitest';
import {
  createImageObject,
  createProject,
  createSampleProject,
  createShapeObject,
  duplicateProject,
} from '../model/factories';
import { SHAPE_KINDS } from '../model/schema';
import {
  migrateProject,
  normalizeProject,
  parseProjectJson,
  ProjectValidationError,
} from '../model/validate';

describe('project validation', () => {
  it('round-trips a sample project through JSON', () => {
    const project = createSampleProject();
    const parsed = parseProjectJson(JSON.stringify(project));
    expect(parsed.title).toBe(project.title);
    expect(parsed.frames.map((frame) => frame.id)).toEqual(project.frames.map((frame) => frame.id));
    expect(parsed.path).toHaveLength(project.path.length);
  });

  it('accepts a project without a version field', () => {
    const project = createProject();
    const { version: _version, ...legacy } = project;
    const migrated = migrateProject(legacy);
    expect(migrated.version).toBe(2);
    expect(migrated.frames).toHaveLength(1);
  });

  it('upgrades v1 frameId path steps without losing timing or depth', () => {
    const project = createSampleProject();
    const legacy = JSON.parse(JSON.stringify(project)) as {
      version: number;
      path: Array<Record<string, unknown>>;
    };
    legacy.version = 1;

    const original = project.path.map((step) => ({
      id: step.id,
      frameId: step.target.type === 'frame' ? step.target.frameId : '',
      duration: step.duration,
      easing: step.easing,
      dip: step.dip,
    }));
    legacy.path = original.map(({ id, frameId, duration, easing, dip }) => ({
      id,
      frameId,
      duration,
      easing,
      dip,
    }));

    const migrated = migrateProject(legacy);
    expect(migrated.version).toBe(2);
    expect(migrated.path).toHaveLength(original.length);

    migrated.path.forEach((step, index) => {
      expect(step.target).toEqual({ type: 'frame', frameId: original[index]!.frameId });
      expect(step.duration).toBe(original[index]!.duration);
      expect(step.easing).toBe(original[index]!.easing);
      expect(step.dip).toBe(original[index]!.dip);
      expect(step.notes).toBe('');
      expect(step.padding).toBe(0.06);
    });
  });

  it('accepts v2 object and rect targets', () => {
    const project = createProject();
    const object = project.objects[0]!;
    const raw = JSON.parse(JSON.stringify(project));
    raw.path = [
      { ...project.path[0], target: { type: 'object', objectId: object.id } },
      {
        ...project.path[0],
        id: 'step_rect',
        target: { type: 'rect', x: 10, y: 20, width: 300, height: 200 },
      },
    ];

    const migrated = migrateProject(raw);
    expect(migrated.path).toHaveLength(2);
    expect(migrated.path[0]!.target.type).toBe('object');
    expect(migrated.path[1]!.target.type).toBe('rect');
  });

  it('drops path steps whose object target was deleted', () => {
    const project = createProject();
    const normalized = normalizeProject({
      ...project,
      path: [
        ...project.path,
        {
          ...project.path[0]!,
          id: 'step_missing_object',
          target: { type: 'object', objectId: 'missing_object' },
        },
      ],
    });

    expect(normalized.path).toHaveLength(project.path.length);
    expect(normalized.path.some((step) => step.target.type === 'object')).toBe(false);
  });

  it('keeps rect targets during normalization', () => {
    const project = createProject();
    const normalized = normalizeProject({
      ...project,
      path: [
        ...project.path,
        {
          ...project.path[0]!,
          id: 'step_rect',
          target: { type: 'rect', x: 20, y: 40, width: 500, height: 300 },
        },
      ],
    });

    const rect = normalized.path.find((step) => step.target.type === 'rect');
    expect(rect?.target).toEqual({
      type: 'rect',
      x: 20,
      y: 40,
      width: 500,
      height: 300,
    });
  });

  it('defaults legacy frames to page mode', () => {
    const project = createProject();
    const raw = JSON.parse(JSON.stringify(project));
    for (const frame of raw.frames) delete frame.mode;
    const migrated = migrateProject(raw);
    expect(migrated.frames.every((frame) => frame.mode === 'page')).toBe(true);
  });

  it('defaults legacy frames to unclipped content', () => {
    const project = createProject();
    const raw = JSON.parse(JSON.stringify(project));
    for (const frame of raw.frames) delete frame.clipContent;
    const migrated = migrateProject(raw);
    expect(migrated.frames.every((frame) => frame.clipContent === false)).toBe(true);
  });

  it('fills v0.2 defaults for legacy objects', () => {
    const project = createProject();
    const image = createImageObject({
      src: 'data:image/png;base64,AA==',
      width: 10,
      height: 10,
    });
    const raw = JSON.parse(
      JSON.stringify({ ...project, objects: [...project.objects, image] }),
    );

    for (const object of raw.objects) {
      delete object.locked;
      delete object.hidden;
      if (object.type === 'text') {
        delete object.style.padding;
        delete object.style.listStyle;
        delete object.style.autoHeight;
      }
      if (object.type === 'image') {
        delete object.focusX;
        delete object.focusY;
      }
      if (object.type === 'shape') {
        delete object.direction;
        delete object.label;
        delete object.labelStyle;
      }
    }

    const migrated = migrateProject(raw);
    expect(migrated.objects.every((object) => object.locked === false)).toBe(true);
    expect(migrated.objects.every((object) => object.hidden === false)).toBe(true);

    const text = migrated.objects.find((object) => object.type === 'text')!;
    expect(text.type).toBe('text');
    if (text.type === 'text') {
      expect(text.style.padding).toBe(0);
      expect(text.style.listStyle).toBe('none');
      expect(text.style.autoHeight).toBe(false);
    }

    const migratedImage = migrated.objects.find((object) => object.id === image.id)!;
    expect(migratedImage.type).toBe('image');
    if (migratedImage.type === 'image') {
      expect(migratedImage.focusX).toBe(0.5);
      expect(migratedImage.focusY).toBe(0.5);
    }

    const migratedShape = migrated.objects.find((object) => object.type === 'shape')!;
    expect(migratedShape.type).toBe('shape');
    if (migratedShape.type === 'shape') {
      expect(migratedShape.direction).toBe('right');
      expect(migratedShape.label).toBe('');
      expect(migratedShape.labelStyle).toEqual({
        color: '#1b1712',
        fontSize: 28,
        fontWeight: 600,
        align: 'center',
        padding: 24,
      });
    }
  });

  it('accepts every diagram shape preset through validation', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const shapes = SHAPE_KINDS.map((shape, index) =>
      createShapeObject({
        shape,
        frameId: frame.id,
        x: index * 40,
        y: index * 40,
      }),
    );
    const raw = JSON.parse(
      JSON.stringify({ ...project, objects: [...project.objects, ...shapes] }),
    );
    const migrated = migrateProject(raw);
    expect(migrated.objects.filter((object) => object.type === 'shape')).toHaveLength(
      shapes.length + 1,
    );
  });

  it('rejects out-of-range text padding and focus values', () => {
    const project = createProject();
    const text = project.objects.find((object) => object.type === 'text')!;
    expect(text.type).toBe('text');
    const raw = JSON.parse(JSON.stringify(project));
    const target = raw.objects.find((object: { id: string }) => object.id === text.id);
    target.style.padding = 400;
    expect(() => migrateProject(raw)).toThrow(ProjectValidationError);
  });

  it('rejects unknown list styles', () => {
    const project = createProject();
    const text = project.objects.find((object) => object.type === 'text')!;
    expect(text.type).toBe('text');
    const raw = JSON.parse(JSON.stringify(project));
    const target = raw.objects.find((object: { id: string }) => object.id === text.id);
    target.style.listStyle = 'dash';
    expect(() => migrateProject(raw)).toThrow(ProjectValidationError);
  });

  it('rejects unsupported versions', () => {
    expect(() => migrateProject({ ...createProject(), version: 99 })).toThrow(ProjectValidationError);
  });

  it('rejects malformed JSON', () => {
    expect(() => parseProjectJson('{oops')).toThrow(ProjectValidationError);
  });

  it('rejects duplicate frame ids', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const duplicated = { ...project, frames: [...project.frames, { ...frame }] };
    expect(() => normalizeProject(duplicated)).toThrow(ProjectValidationError);
  });

  it('detaches objects whose frame was removed', () => {
    const project = createProject();
    const frame = project.frames[0]!;
    const orphaned = normalizeProject({
      ...project,
      frames: [],
      objects: project.objects.map((object) => ({ ...object, frameId: frame.id })),
      path: project.path,
    });

    expect(orphaned.objects.every((object) => object.frameId === null)).toBe(true);
    expect(orphaned.path).toHaveLength(0);
  });

  it('creates a default path when frames exist but path is empty', () => {
    const project = createProject();
    const normalized = normalizeProject({ ...project, path: [] });
    expect(normalized.path).toHaveLength(1);
    expect(normalized.path[0]!.target).toEqual({
      type: 'frame',
      frameId: project.frames[0]!.id,
    });
  });

  it('removes path steps pointing at missing frames and deduplicates stops', () => {
    const project = createSampleProject();
    const step = project.path[0]!;
    const normalized = normalizeProject({
      ...project,
      path: [...project.path, { ...step, id: 'step_duplicate' }],
    });
    expect(normalized.path).toHaveLength(project.path.length);
  });

  it('gives duplicated projects new ids and remapped references', () => {
    const project = createSampleProject();
    const copy = duplicateProject(project, '副本');

    expect(copy.id).not.toBe(project.id);
    expect(copy.title).toBe('副本');
    expect(copy.frames[0]!.id).not.toBe(project.frames[0]!.id);

    const frameIds = new Set(copy.frames.map((frame) => frame.id));
    const objectIds = new Set(copy.objects.map((object) => object.id));
    expect(copy.objects.every((object) => object.frameId === null || frameIds.has(object.frameId))).toBe(true);
    expect(
      copy.path.every((step) => {
        if (step.target.type === 'frame') return frameIds.has(step.target.frameId);
        if (step.target.type === 'object') return objectIds.has(step.target.objectId);
        return true;
      }),
    ).toBe(true);
    expect(copy.objects.every((object) => !project.objects.some((source) => source.id === object.id))).toBe(true);
  });
});
