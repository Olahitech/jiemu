import type { Project } from '@jiemu/core';

export const DB_NAME = 'jiemu.local';
export const DB_VERSION = 1;
export const PROJECTS_STORE = 'projects';
export const SNAPSHOTS_STORE = 'snapshots';
export const META_STORE = 'meta';
export const SNAPSHOTS_BY_PROJECT = 'byProject';

export interface ProjectRecord {
  id: string;
  project: Project;
  updatedAt: string;
}

export interface SnapshotRecord {
  id: string;
  projectId: string;
  createdAt: string;
  project: Project;
}

interface MetaRecord {
  key: string;
  value: string;
}

let databasePromise: Promise<IDBDatabase> | null = null;

export function openDatabase(): Promise<IDBDatabase> {
  if (databasePromise) return databasePromise;

  databasePromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('当前浏览器不支持 IndexedDB'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(PROJECTS_STORE)) {
        database.createObjectStore(PROJECTS_STORE, { keyPath: 'id' });
      }
      if (!database.objectStoreNames.contains(SNAPSHOTS_STORE)) {
        const snapshots = database.createObjectStore(SNAPSHOTS_STORE, { keyPath: 'id' });
        snapshots.createIndex(SNAPSHOTS_BY_PROJECT, 'projectId', { unique: false });
      }
      if (!database.objectStoreNames.contains(META_STORE)) {
        database.createObjectStore(META_STORE, { keyPath: 'key' });
      }
    };

    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      resolve(database);
    };
    request.onerror = () => reject(request.error ?? new Error('无法打开本地数据库'));
    request.onblocked = () =>
      reject(new Error('本地数据库被其他标签页占用，请关闭其他解幕页面后重试。'));
  });

  databasePromise.catch(() => {
    databasePromise = null;
  });

  return databasePromise;
}

export function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('本地数据库读取失败'));
  });
}

export function transactionDone(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () =>
      reject(transaction.error ?? new Error('本地数据库事务失败'));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error('本地数据库事务已取消'));
  });
}

export async function getRecord<T>(storeName: string, key: IDBValidKey): Promise<T | undefined> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readonly');
  const [result] = await Promise.all([
    requestResult(transaction.objectStore(storeName).get(key) as IDBRequest<T | undefined>),
    transactionDone(transaction),
  ]);
  return result;
}

export async function getAllRecords<T>(storeName: string): Promise<T[]> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readonly');
  const [result] = await Promise.all([
    requestResult(transaction.objectStore(storeName).getAll() as IDBRequest<T[]>),
    transactionDone(transaction),
  ]);
  return result;
}

export async function getAllByIndex<T>(
  storeName: string,
  indexName: string,
  key: IDBValidKey,
): Promise<T[]> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readonly');
  const [result] = await Promise.all([
    requestResult(
      transaction.objectStore(storeName).index(indexName).getAll(key) as IDBRequest<T[]>,
    ),
    transactionDone(transaction),
  ]);
  return result;
}

export async function putRecord(storeName: string, value: unknown): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readwrite');

  let request: IDBRequest<IDBValidKey>;
  try {
    request = transaction.objectStore(storeName).put(value);
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // The transaction may already be finished.
    }
    throw error;
  }

  await Promise.all([requestResult(request), transactionDone(transaction)]);
}

export async function deleteRecord(storeName: string, key: IDBValidKey): Promise<void> {
  const database = await openDatabase();
  const transaction = database.transaction(storeName, 'readwrite');

  let request: IDBRequest<undefined>;
  try {
    request = transaction.objectStore(storeName).delete(key);
  } catch (error) {
    try {
      transaction.abort();
    } catch {
      // The transaction may already be finished.
    }
    throw error;
  }

  await Promise.all([requestResult(request), transactionDone(transaction)]);
}

export async function getMeta(key: string): Promise<string | null> {
  const record = await getRecord<MetaRecord>(META_STORE, key);
  return record?.value ?? null;
}

export async function setMeta(key: string, value: string): Promise<void> {
  await putRecord(META_STORE, { key, value } satisfies MetaRecord);
}
