export const RUNDASH_DATABASE_NAME = 'rundash-local';
export const RUNDASH_SCHEMA_VERSION = 2;
export const LOCAL_RUNNER_PROFILE_ID = 'local-runner';

export const RUNDASH_STORES = {
  profile: 'profile',
  goals: 'goals',
  activities: 'activities',
  plans: 'plans',
} as const;

export type RundashStoreName = (typeof RUNDASH_STORES)[keyof typeof RUNDASH_STORES];

/** Apply only additive migrations. Existing browser data is never deleted here. */
export function upgradeRundashSchema(database: IDBDatabase, oldVersion: number, transaction?: IDBTransaction | null): void {
  if (oldVersion < 1) {
    database.createObjectStore(RUNDASH_STORES.profile, { keyPath: 'id' });
    database.createObjectStore(RUNDASH_STORES.goals, { keyPath: 'id' });
    database.createObjectStore(RUNDASH_STORES.activities, { keyPath: 'id' });
    database.createObjectStore(RUNDASH_STORES.plans, { keyPath: 'id' });
  }
  if (oldVersion < 2) {
    const activities = database.objectStoreNames.contains(RUNDASH_STORES.activities) && transaction
      ? transaction.objectStore(RUNDASH_STORES.activities)
      : null;
    if (activities && !activities.indexNames.contains('by-date')) activities.createIndex('by-date', 'date', { unique: false });
  }
}
