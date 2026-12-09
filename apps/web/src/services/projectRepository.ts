import {
  createSampleProject,
  duplicateProject,
  migrateProject,
  nowIso,
  parseProjectJson,
  serializeProject,
  type Project,
} from '@jiemu/core';
import {
  deleteRecord,
  getAllByIndex,
  getAllRecords,
  getMeta,
  getRecord,
  PROJECTS_STORE,
  putRecord,
  SNAPSHOTS_BY_PROJECT,
  SNAPSHOTS_STORE,
  setMeta,
  type ProjectRecord,
  type SnapshotRecord,
} from './projectDb';

const LEGACY_INDEX_KEY = 'jiemu.projects.v1';
const LEGACY_SEED_KEY = 'jiemu.seeded.v1';
const LEGACY_PROJECT_PREFIX = 'jiemu.project.';
const LEGACY_INDEX_KEY_AWES = 'awes.projects.v1';
const LEGACY_SEED_KEY_AWES = 'awes.seeded.v1';
const LEGACY_PROJECT_PREFIX_AWES = 'awes.project.';
const MIGRATION_KEY = 'localStorage.migrated.v1';
const SEED_META_KEY = 'workspace.seeded.v1';
const SNAPSHOT_INTERVAL_MS = 60_000;
const SNAPSHOT_LIMIT = 10;

let initialization: Promise<void> | null = null;
let seeding: Promise<void> | null = null;

type ProjectChangeListener = () => void;
const projectChangeListeners = new Set<ProjectChangeListener>();

function notifyProjectsChanged(): void {
  for (const listener of projectChangeListeners) {
    try {
      listener();
    } catch (error) {
      console.warn('[解幕] 项目变更通知处理失败', error);
    }
  }
}

export function subscribeToProjectChanges(listener: ProjectChangeListener): () => void {
  projectChangeListeners.add(listener);
  return () => {
    projectChangeListeners.delete(listener);
  };
}

export interface ProjectSummary {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  frameCount: number;
  objectCount: number;
  accent: string;
}

export interface ProjectSnapshot {
  id: string;
  projectId: string;
  createdAt: string;
  title: string;
  frameCount: number;
  objectCount: number;
}

export interface StorageInfo {
  usage: number;
  quota: number;
  persisted: boolean;
}

export class StorageUnavailableError extends Error {
  constructor() {
    super('浏览器本地数据库不可用，请检查隐私模式或存储空间。');
    this.name = 'StorageUnavailableError';
  }
}

export class StorageQuotaError extends Error {
  constructor() {
    super('本地存储空间不足。请先导出 .jiemu.json 备份，并删除不再需要的项目或图片。');
    this.name = 'StorageQuotaError';
  }
}

function ready(): Promise<void> {
  if (!initialization) {
    initialization = initialize().catch((error) => {
      initialization = null;
      throw error;
    });
  }
  return initialization;
}

async function initialize(): Promise<void> {
  await migrateLegacyStorage();
  void requestPersistentStorage();
}

function summarize(project: Project): ProjectSummary {
  return {
    id: project.id,
    title: project.title.trim() || '未命名演示',
    createdAt: project.createdAt,
    updatedAt: project.updatedAt,
    frameCount: project.frames.length,
    objectCount: project.objects.length,
    accent: project.settings.accent,
  };
}

function summarizeSnapshot(snapshot: SnapshotRecord): ProjectSnapshot {
  return {
    id: snapshot.id,
    projectId: snapshot.projectId,
    createdAt: snapshot.createdAt,
    title: snapshot.project.title.trim() || '未命名演示',
    frameCount: snapshot.project.frames.length,
    objectCount: snapshot.project.objects.length,
  };
}

function snapshotId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `snap_${crypto.randomUUID()}`;
  }
  return `snap_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function normalizeStorageError(error: unknown): Error {
  if (error instanceof DOMException) {
    if (
      error.name === 'QuotaExceededError' ||
      error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      error.code === 22
    ) {
      return new StorageQuotaError();
    }
    if (error.name === 'InvalidStateError' || error.name === 'UnknownError') {
      return new StorageUnavailableError();
    }
  }
  if (error instanceof Error) return error;
  return new StorageUnavailableError();
}

async function requestPersistentStorage(): Promise<void> {
  try {
    if (!navigator.storage?.persist || !navigator.storage.persisted) return;
    if (!(await navigator.storage.persisted())) {
      await navigator.storage.persist();
    }
  } catch {
    // Persistence is a best-effort protection; IndexedDB still works without it.
  }
}

/**
 * Move the v0.1/v0.2 localStorage documents into IndexedDB once. Legacy keys
 * are only removed after their project has been written successfully.
 */
async function migrateLegacyStorage(): Promise<void> {
  if ((await getMeta(MIGRATION_KEY)) === '1') return;

  let storage: Storage | null = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }

  if (!storage) {
    await setMeta(MIGRATION_KEY, '1');
    return;
  }

  const projectKeys: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (
      key?.startsWith(LEGACY_PROJECT_PREFIX) ||
      key?.startsWith(LEGACY_PROJECT_PREFIX_AWES)
    ) {
      projectKeys.push(key);
    }
  }

  let failed = false;
  for (const key of projectKeys) {
    const raw = storage.getItem(key);
    if (!raw) {
      storage.removeItem(key);
      continue;
    }

    try {
      const project = migrateProject(JSON.parse(raw));
      const existing = await getRecord<ProjectRecord>(PROJECTS_STORE, project.id);
      if (!existing) {
        await putRecord(PROJECTS_STORE, {
          id: project.id,
          project,
          updatedAt: project.updatedAt,
        } satisfies ProjectRecord);
      }
      storage.removeItem(key);
    } catch (error) {
      failed = true;
      console.warn('[解幕] 旧项目迁移失败，已保留原始 localStorage 数据', key, error);
    }
  }

  storage.removeItem(LEGACY_INDEX_KEY);
  storage.removeItem(LEGACY_INDEX_KEY_AWES);
  if (
    storage.getItem(LEGACY_SEED_KEY) === '1' ||
    storage.getItem(LEGACY_SEED_KEY_AWES) === '1'
  ) {
    await setMeta(SEED_META_KEY, '1');
  }
  storage.removeItem(LEGACY_SEED_KEY);
  storage.removeItem(LEGACY_SEED_KEY_AWES);

  if (!failed) {
    await setMeta(MIGRATION_KEY, '1');
  }
}

async function maybeSnapshot(project: ProjectRecord, force: boolean): Promise<void> {
  const snapshots = await getAllByIndex<SnapshotRecord>(
    SNAPSHOTS_STORE,
    SNAPSHOTS_BY_PROJECT,
    project.id,
  );
  snapshots.sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  const latest = snapshots[0];
  const due =
    force ||
    !latest ||
    Date.now() - Date.parse(latest.createdAt) >= SNAPSHOT_INTERVAL_MS;
  if (!due) return;

  const snapshot: SnapshotRecord = {
    id: snapshotId(),
    projectId: project.id,
    createdAt: nowIso(),
    project: project.project,
  };
  await putRecord(SNAPSHOTS_STORE, snapshot);

  const stale = [snapshot, ...snapshots].slice(SNAPSHOT_LIMIT);
  await Promise.all(stale.map((item) => deleteRecord(SNAPSHOTS_STORE, item.id)));
}

async function writeProject(project: Project, forceSnapshot = false): Promise<Project> {
  await ready();

  try {
    const existing = await getRecord<ProjectRecord>(PROJECTS_STORE, project.id);
    const stored: Project = { ...project, updatedAt: nowIso() };
    await putRecord(PROJECTS_STORE, {
      id: stored.id,
      project: stored,
      updatedAt: stored.updatedAt,
    } satisfies ProjectRecord);
    notifyProjectsChanged();

    if (existing) {
      try {
        await maybeSnapshot(existing, forceSnapshot);
      } catch (error) {
        // A snapshot is a safety net, never a reason to fail the real save.
        console.warn('[解幕] 本地快照创建失败', error);
      }
    }

    return stored;
  } catch (error) {
    throw normalizeStorageError(error);
  }
}

async function seedWorkspace(): Promise<void> {
  await ready();
  if ((await getMeta(SEED_META_KEY)) === '1') return;

  const existing = await getAllRecords<ProjectRecord>(PROJECTS_STORE);
  if (existing.length === 0) {
    await writeProject(createSampleProject());
  }
  await setMeta(SEED_META_KEY, '1');
}

export const projectRepository = {
  async list(): Promise<ProjectSummary[]> {
    await ready();
    const records = await getAllRecords<ProjectRecord>(PROJECTS_STORE);
    return records
      .flatMap((record) => {
        try {
          return [summarize(migrateProject(record.project))];
        } catch (error) {
          console.warn('[解幕] 跳过无法读取的项目', record.id, error);
          return [];
        }
      })
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  async get(id: string): Promise<Project | null> {
    await ready();
    const record = await getRecord<ProjectRecord>(PROJECTS_STORE, id);
    if (!record) return null;

    try {
      return migrateProject(record.project);
    } catch (error) {
      console.warn('[解幕] Unable to read project', id, error);
      return null;
    }
  },

  async save(project: Project): Promise<Project> {
    return writeProject(project);
  },

  async create(project: Project): Promise<Project> {
    return writeProject(project);
  },

  async delete(id: string): Promise<void> {
    await ready();
    await deleteRecord(PROJECTS_STORE, id);
    notifyProjectsChanged();
    const snapshots = await getAllByIndex<SnapshotRecord>(
      SNAPSHOTS_STORE,
      SNAPSHOTS_BY_PROJECT,
      id,
    );
    await Promise.all(snapshots.map((snapshot) => deleteRecord(SNAPSHOTS_STORE, snapshot.id)));
  },

  async duplicate(id: string, title?: string): Promise<Project | null> {
    const project = await this.get(id);
    if (!project) return null;
    const copy = duplicateProject(project, title ?? `${project.title} 副本`);
    return writeProject(copy);
  },

  async importJson(json: string): Promise<Project> {
    const parsed = parseProjectJson(json);
    const imported = duplicateProject(parsed, `${parsed.title} · 导入`);
    return writeProject(imported);
  },

  exportJson(project: Project): string {
    return serializeProject(project);
  },

  async createSample(title = '解幕示例 · 产品发布'): Promise<Project> {
    return writeProject(createSampleProject(title));
  },

  async ensureSeeded(): Promise<void> {
    if (!seeding) {
      seeding = seedWorkspace().catch((error) => {
        seeding = null;
        throw error;
      });
    }
    return seeding;
  },

  async listSnapshots(projectId: string): Promise<ProjectSnapshot[]> {
    await ready();
    const snapshots = await getAllByIndex<SnapshotRecord>(
      SNAPSHOTS_STORE,
      SNAPSHOTS_BY_PROJECT,
      projectId,
    );
    return snapshots
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .map(summarizeSnapshot);
  },

  async restoreSnapshot(id: string): Promise<Project | null> {
    await ready();
    const snapshot = await getRecord<SnapshotRecord>(SNAPSHOTS_STORE, id);
    if (!snapshot) return null;

    const project = migrateProject(snapshot.project);
    return writeProject(project, true);
  },

  async storageInfo(): Promise<StorageInfo | null> {
    if (!navigator.storage?.estimate) return null;
    try {
      const [estimate, persisted] = await Promise.all([
        navigator.storage.estimate(),
        navigator.storage.persisted?.() ?? Promise.resolve(false),
      ]);
      return {
        usage: estimate.usage ?? 0,
        quota: estimate.quota ?? 0,
        persisted,
      };
    } catch {
      return null;
    }
  },
};
