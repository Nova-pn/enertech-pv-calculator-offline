import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ProjectState } from '../types';
import {
  closeProjectStorageForTests,
  createProjectsBackup,
  deleteProjectDatabaseForTests,
  deleteSavedProject,
  ensureProjectStorageReady,
  listSavedProjects,
  restoreProjectsBackup,
  saveProject,
} from './projectStorage';

const legacyKey = 'enertech-saved-projects:anonymous';
const state = { info: { nomProjet: 'Test' } } as ProjectState;

function installLocalStorage() {
  const values = new Map<string, string>();
  const storage = {
    get length() { return values.size; },
    clear: () => values.clear(),
    getItem: (key: string) => values.get(key) ?? null,
    key: (index: number) => [...values.keys()][index] ?? null,
    removeItem: (key: string) => values.delete(key),
    setItem: (key: string, value: string) => values.set(key, value),
  } as Storage;
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: storage });
  return storage;
}

describe('projectStorage IndexedDB', () => {
  beforeEach(async () => {
    installLocalStorage().clear();
    await deleteProjectDatabaseForTests();
  });

  afterEach(async () => {
    await deleteProjectDatabaseForTests();
  });

  it('crée, modifie, relit et supprime un projet hors ligne', async () => {
    const created = await saveProject('Projet local', state);
    expect(created.id).toBeTruthy();
    expect(created.createdAt).toBe(created.updatedAt);
    expect(created.syncStatus).toBe('local_only');

    const updated = await saveProject('Projet modifié', { ...state, info: { ...state.info, nomProjet: 'Modifié' } }, undefined, created.id);
    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(created.createdAt);
    expect(updated.updatedAt >= created.updatedAt).toBe(true);

    const listed = await listSavedProjects();
    expect(listed).toHaveLength(1);
    expect(listed[0].name).toBe('Projet modifié');
    await deleteSavedProject(created.id);
    expect(await listSavedProjects()).toHaveLength(0);
  });

  it('migre les anciennes clés localStorage sans les supprimer', async () => {
    const storage = installLocalStorage();
    const legacy = [{ id: 'legacy-1', name: 'Ancien projet', state, updatedAt: '2026-01-01T00:00:00.000Z' }];
    storage.setItem(legacyKey, JSON.stringify(legacy));

    await ensureProjectStorageReady();
    const migrated = await listSavedProjects();
    expect(migrated).toHaveLength(1);
    expect(migrated[0]).toMatchObject({ id: 'legacy-1', name: 'Ancien projet', createdAt: legacy[0].updatedAt, syncStatus: 'local_only' });
    expect(storage.getItem(legacyKey)).toBe(JSON.stringify(legacy));
  });

  it('retrouve les données après fermeture et réouverture de la base', async () => {
    const created = await saveProject('Projet durable', state);
    await closeProjectStorageForTests();
    const reopened = await listSavedProjects();
    expect(reopened).toHaveLength(1);
    expect(reopened[0].id).toBe(created.id);
    expect(reopened[0].state).toEqual(state);
  });

  it('exporte puis restaure un projet avec son identifiant stable', async () => {
    const created = await saveProject('À récupérer', state, 'technicien-1');
    const backup = await createProjectsBackup('technicien-1');
    expect(backup.format).toBe('enertech-project-backup');
    expect(backup.projects[0].id).toBe(created.id);

    await deleteSavedProject(created.id, 'technicien-1');
    expect(await listSavedProjects('technicien-1')).toHaveLength(0);
    const result = await restoreProjectsBackup(backup, 'technicien-1');
    expect(result.imported).toBe(1);
    expect((await listSavedProjects('technicien-1'))[0].id).toBe(created.id);
  });

  it('refuse un fichier de récupération qui ne respecte pas le format', async () => {
    await expect(restoreProjectsBackup({ projects: [] })).rejects.toThrow('Format de sauvegarde');
  });
});
