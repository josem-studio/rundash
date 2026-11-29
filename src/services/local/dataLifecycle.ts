import type { LocalDataExport } from '../../types/rundash.ts';
import type { RundashRepository } from '../repositories/RundashRepository.ts';
import { RUNDASH_SCHEMA_VERSION } from './schema.ts';

export async function createLocalDataExport(
  repository: RundashRepository,
  exportedAt = new Date(),
): Promise<LocalDataExport> {
  return {
    format: 'rundash-local-data',
    schemaVersion: RUNDASH_SCHEMA_VERSION,
    exportedAt: exportedAt.toISOString(),
    data: await repository.getSnapshot(),
  };
}

export function serializeLocalDataExport(data: LocalDataExport): string {
  return JSON.stringify(data, null, 2);
}

export async function downloadLocalDataExport(repository: RundashRepository): Promise<void> {
  const data = await createLocalDataExport(repository);
  const blob = new Blob([serializeLocalDataExport(data)], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `rundash-export-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function deleteAllLocalData(repository: RundashRepository): Promise<void> {
  return repository.clearAllData();
}
