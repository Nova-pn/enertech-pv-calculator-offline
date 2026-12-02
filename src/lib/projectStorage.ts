import Dexie, { type Table } from 'dexie';
import type { ProjectState } from '../types';

export type ProjectSyncStatus = 'local_only' | 'pending' | 'synced' | 'sync_error';

export interface SavedProject {
  id: string;
  ownerScope: string;
  name: string;
  state: ProjectState;
  createdAt: string;
  updatedAt: string;
  syncStatus: ProjectSyncStatus;
  syncError?: string;
}

export interface ProjectBackup {
  format: 'enertech-project-backup';
  schemaVersion: 1;
  exportedAt: string;
  projects: SavedProject[];
}

interface MigrationRecord {
  key: string;
  completedAt: string;
  importedProjects: number;
  skippedProjects: number;
}

class ProjectDatabase extends Dexie {
  projects!: Table<SavedProject, string>;
  meta!: Table<MigrationRecord, string>;

  constructor() {
    super('enertech-pv-calculator-offline');
    this.version(1).stores({
      projects: 'id, ownerScope, updatedAt, syncStatus',
      meta: 'key',
    });
  }
}

export const projectDatabase = new ProjectDatabase();

const LOCAL_KEY_PREFIX = 'enertech-saved-projects:';
const MIGRATION_KEY = 'migration:localStorage:v1';
const MAX_LOCAL_PROJECTS = 50;
let readyPromise: Promise<void> | null = null;

function ownerScope(userId?: string) {
  void userId;
  return 'local';
}

function isProjectState(value: unknown): value is ProjectState {
  return Boolean(value && typeof value === 'object');
}

function isSyncStatus(value: unknown): value is ProjectSyncStatus {
  return value === 'local_only' || value === 'pending' || value === 'synced' || value === 'sync_error';
}

function asSavedProject(value: unknown, fallbackOwnerScope: string): SavedProject | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<SavedProject>;
  if (typeof candidate.id !== 'string' || !candidate.id || typeof candidate.name !== 'string' || !isProjectState(candidate.state)) return null;
  const updatedAt = typeof candidate.updatedAt === 'string' && candidate.updatedAt ? candidate.updatedAt : new Date(0).toISOString();
  const createdAt = typeof candidate.createdAt === 'string' && candidate.createdAt ? candidate.createdAt : updatedAt;
  return {
    id: candidate.id,
    ownerScope: fallbackOwnerScope,
    name: candidate.name.trim().slice(0, 160) || 'Projet sans nom',
    state: candidate.state,
    createdAt,
    updatedAt,
    syncStatus: isSyncStatus(candidate.syncStatus) ? candidate.syncStatus : 'local_only',
    ...(typeof candidate.syncError === 'string' && candidate.syncError ? { syncError: candidate.syncError } : {}),
  };
}

async function migrateLocalStorage(): Promise<void> {
  if (typeof localStorage === 'undefined') return;
  const alreadyMigrated = await projectDatabase.meta.get(MIGRATION_KEY);
  if (alreadyMigrated) return;

  const legacyProjects: SavedProject[] = [];
  let skippedProjects = 0;
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (!key || !key.startsWith(LOCAL_KEY_PREFIX)) continue;
    try {
      const raw = JSON.parse(localStorage.getItem(key) || '[]') as unknown;
      if (!Array.isArray(raw)) {
        skippedProjects += 1;
        continue;
      }
      for (const item of raw) {
        const project = asSavedProject(item, 'local');
        if (project) legacyProjects.push(project);
        else skippedProjects += 1;
      }
    } catch {
      skippedProjects += 1;
    }
  }

  let importedProjects = 0;
  await projectDatabase.transaction('rw', projectDatabase.projects, projectDatabase.meta, async () => {
    for (const project of legacyProjects) {
      const existing = await projectDatabase.projects.get(project.id);
      if (!existing) {
        await projectDatabase.projects.put(project);
        importedProjects += 1;
      }
    }
    await projectDatabase.meta.put({
      key: MIGRATION_KEY,
      completedAt: new Date().toISOString(),
      importedProjects,
      skippedProjects,
    });
  });
}

export async function ensureProjectStorageReady(): Promise<void> {
  if (!readyPromise) {
    readyPromise = projectDatabase.open().then(migrateLocalStorage);
  }
  await readyPromise;
}

export async function listSavedProjects(userId?: string): Promise<SavedProject[]> {
  await ensureProjectStorageReady();
  const projects = await projectDatabase.projects.where('ownerScope').equals(ownerScope(userId)).toArray();
  return projects.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, MAX_LOCAL_PROJECTS);
}

export async function saveProject(name: string, state: ProjectState, userId?: string, id?: string): Promise<SavedProject> {
  await ensureProjectStorageReady();
  const projectId = id || crypto.randomUUID();
  const previous = await projectDatabase.projects.get(projectId);
  const now = new Date().toISOString();
  const project: SavedProject = {
    id: projectId,
    ownerScope: previous?.ownerScope || ownerScope(userId),
    name: name.trim().slice(0, 160) || 'Projet sans nom',
    state,
    createdAt: previous?.createdAt || now,
    updatedAt: now,
    syncStatus: 'local_only',
  };
  await projectDatabase.projects.put(project);
  return project;
}

export async function deleteSavedProject(id: string, userId?: string): Promise<void> {
  await ensureProjectStorageReady();
  const project = await projectDatabase.projects.get(id);
  if (project && project.ownerScope === ownerScope(userId)) await projectDatabase.projects.delete(id);
}

export async function clearAllSavedProjects(userId?: string): Promise<void> {
  await ensureProjectStorageReady();
  const projects = await projectDatabase.projects.where('ownerScope').equals(ownerScope(userId)).toArray();
  await projectDatabase.transaction('rw', projectDatabase.projects, async () => {
    await projectDatabase.projects.bulkDelete(projects.map((project) => project.id));
  });
}

export async function createProjectsBackup(userId?: string): Promise<ProjectBackup> {
  return { format: 'enertech-project-backup', schemaVersion: 1, exportedAt: new Date().toISOString(), projects: await listSavedProjects(userId) };
}

export async function restoreProjectsBackup(backup: unknown, userId?: string): Promise<{ imported: number; skipped: number }> {
  await ensureProjectStorageReady();
  if (!backup || typeof backup !== 'object' || (backup as Partial<ProjectBackup>).format !== 'enertech-project-backup' || !Array.isArray((backup as Partial<ProjectBackup>).projects)) {
    throw new Error('Format de sauvegarde EnerTech invalide.');
  }
  let imported = 0;
  let skipped = 0;
  const scope = ownerScope(userId);
  await projectDatabase.transaction('rw', projectDatabase.projects, async () => {
    for (const item of (backup as ProjectBackup).projects) {
      const project = asSavedProject(item, scope);
      if (!project) {
        skipped += 1;
        continue;
      }
      const existing = await projectDatabase.projects.get(project.id);
      const restored = { ...project, ownerScope: scope, syncStatus: 'local_only' as const };
      if (!existing || existing.updatedAt <= restored.updatedAt) {
        await projectDatabase.projects.put(restored);
        imported += 1;
      } else {
        skipped += 1;
      }
    }
  });
  return { imported, skipped };
}

export function downloadProjectsBackup(backup: ProjectBackup): void {
  if (typeof document === 'undefined') return;
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `enertech-projects-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export async function closeProjectStorageForTests(): Promise<void> {
  projectDatabase.close();
  readyPromise = null;
}

export async function deleteProjectDatabaseForTests(): Promise<void> {
  await closeProjectStorageForTests();
  await Dexie.delete(projectDatabase.name);
}
