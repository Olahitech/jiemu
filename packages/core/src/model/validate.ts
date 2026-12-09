import { nowIso } from '../ids';
import { createPathStep } from './factories';
import { reflowMindmapObject } from './mindmap';
import { pathTargetKey } from './operations';
import type { Project } from './schema';
import { projectSchema } from './schema';

export class ProjectValidationError extends Error {
  readonly issues: string[];

  constructor(issues: string[]) {
    super(`项目数据无效：${issues.slice(0, 4).join('；')}`);
    this.name = 'ProjectValidationError';
    this.issues = issues;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function formatIssues(error: { issues: Array<{ path: PropertyKey[]; message: string }> }): string[] {
  return error.issues.map((issue) => {
    const path = issue.path.length > 0 ? `${issue.path.join('.')}: ` : '';
    return `${path}${issue.message}`;
  });
}

function assertUniqueIds(project: Project): void {
  const issues: string[] = [];

  const frameIds = new Set<string>();
  for (const frame of project.frames) {
    if (frameIds.has(frame.id)) issues.push(`框架 id 重复：${frame.id}`);
    frameIds.add(frame.id);
  }

  const objectIds = new Set<string>();
  for (const object of project.objects) {
    if (objectIds.has(object.id)) issues.push(`对象 id 重复：${object.id}`);
    objectIds.add(object.id);
  }

  const stepIds = new Set<string>();
  for (const step of project.path) {
    if (stepIds.has(step.id)) issues.push(`路径节点 id 重复：${step.id}`);
    stepIds.add(step.id);
  }

  if (issues.length > 0) throw new ProjectValidationError(issues);
}

/**
 * Convert a v1 path step (`frameId`) into the v2 target union. Already
 * upgraded steps are left untouched so v2 documents round-trip losslessly.
 */
function upgradePathSteps(rawPath: unknown): unknown {
  if (!Array.isArray(rawPath)) return rawPath;

  return rawPath.map((step) => {
    if (!isRecord(step) || isRecord(step.target)) return step;
    if (typeof step.frameId !== 'string') return step;

    const { frameId, ...rest } = step;
    return { ...rest, target: { type: 'frame', frameId } };
  });
}

/**
 * Repair non-fatal inconsistencies after schema parsing:
 * - objects pointing at deleted frames become free-floating;
 * - path steps pointing at missing frames/objects are removed;
 * - duplicate targets are removed while preserving the first stop;
 * - a document with frames but no path gets a default frame path.
 */
export function normalizeProject(project: Project): Project {
  assertUniqueIds(project);

  const frameIds = new Set(project.frames.map((frame) => frame.id));
  const objectIds = new Set(project.objects.map((object) => object.id));
  const seenTargets = new Set<string>();

  const objects = project.objects.map((object) => {
    const next =
      object.frameId && !frameIds.has(object.frameId) ? { ...object, frameId: null } : object;
    return next.type === 'mindmap' ? reflowMindmapObject(next) : next;
  });

  let path = project.path.filter((step) => {
    if (step.target.type === 'frame' && !frameIds.has(step.target.frameId)) return false;
    if (step.target.type === 'object' && !objectIds.has(step.target.objectId)) return false;

    const key = pathTargetKey(step.target);
    if (seenTargets.has(key)) return false;
    seenTargets.add(key);
    return true;
  });

  if (path.length === 0 && project.frames.length > 0) {
    path = project.frames.map((frame) =>
      createPathStep(frame.id, {
        duration: project.settings.defaultTransition.duration,
        easing: project.settings.defaultTransition.easing,
        dip: project.settings.defaultTransition.dip,
      }),
    );
  }

  const timestamp = nowIso();
  return {
    ...project,
    title: project.title.trim() || '未命名演示',
    createdAt: project.createdAt || timestamp,
    updatedAt: project.updatedAt || timestamp,
    objects,
    path,
  };
}

/**
 * Parse untrusted JSON (file import, old localStorage) into a valid project.
 * v1 documents are upgraded in memory; unknown versions are rejected instead
 * of silently corrupting data.
 */
export function migrateProject(raw: unknown): Project {
  if (!isRecord(raw)) {
    throw new ProjectValidationError(['根节点必须是一个对象']);
  }

  if (raw.version !== undefined && raw.version !== 1 && raw.version !== 2) {
    throw new ProjectValidationError([`不支持的项目版本：${String(raw.version)}`]);
  }

  const result = projectSchema.safeParse({
    ...raw,
    version: 2,
    path: upgradePathSteps(raw.path),
  });
  if (!result.success) {
    throw new ProjectValidationError(formatIssues(result.error));
  }

  return normalizeProject(result.data);
}

export function parseProjectJson(json: string): Project {
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    throw new ProjectValidationError(['文件不是合法的 JSON']);
  }
  return migrateProject(raw);
}

export function serializeProject(project: Project): string {
  return JSON.stringify(project, null, 2);
}
