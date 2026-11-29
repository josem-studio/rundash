import type { LocalDataSnapshot, ManualRunActivity, RunnerProfile, TrainingGoal, TrainingPlan } from '../../types/rundash.ts';
import type { RundashRepository } from '../repositories/RundashRepository.ts';
import { LOCAL_RUNNER_PROFILE_ID, RUNDASH_DATABASE_NAME, RUNDASH_SCHEMA_VERSION, RUNDASH_STORES, upgradeRundashSchema } from './schema.ts';

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed.'));
  });
}

function transactionFinished(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error('IndexedDB transaction aborted.'));
    transaction.onerror = () => reject(transaction.error ?? new Error('IndexedDB transaction failed.'));
  });
}

export class IndexedDbRundashRepository implements RundashRepository {
  private databasePromise: Promise<IDBDatabase> | null = null;
  private readonly databaseName: string;
  private readonly factory: IDBFactory | undefined;

  constructor(options: { databaseName?: string; factory?: IDBFactory } = {}) {
    this.databaseName = options.databaseName ?? RUNDASH_DATABASE_NAME;
    this.factory = options.factory ?? globalThis.indexedDB;
  }

  async getRunnerProfile(): Promise<RunnerProfile | null> {
    return (await this.execute<RunnerProfile | undefined>(RUNDASH_STORES.profile, 'readonly', (tx) =>
      tx.objectStore(RUNDASH_STORES.profile).get(LOCAL_RUNNER_PROFILE_ID)
    )) ?? null;
  }

  async saveRunnerProfile(profile: RunnerProfile): Promise<void> {
    if (profile.id !== LOCAL_RUNNER_PROFILE_ID) {
      throw new Error(`The local repository only accepts the profile id "${LOCAL_RUNNER_PROFILE_ID}".`);
    }
    await this.execute(RUNDASH_STORES.profile, 'readwrite', (tx) => tx.objectStore(RUNDASH_STORES.profile).put(profile));
  }

  async listGoals(): Promise<TrainingGoal[]> {
    return (await this.execute<TrainingGoal[]>(RUNDASH_STORES.goals, 'readonly', (tx) => tx.objectStore(RUNDASH_STORES.goals).getAll())) ?? [];
  }

  async saveGoal(goal: TrainingGoal): Promise<void> {
    await this.execute(RUNDASH_STORES.goals, 'readwrite', (tx) => tx.objectStore(RUNDASH_STORES.goals).put(goal));
  }

  async deleteGoal(id: string): Promise<void> {
    await this.execute(RUNDASH_STORES.goals, 'readwrite', (tx) => tx.objectStore(RUNDASH_STORES.goals).delete(id));
  }

  async listActivities(): Promise<ManualRunActivity[]> {
    const activities = (await this.execute<ManualRunActivity[]>(RUNDASH_STORES.activities, 'readonly', (tx) =>
      tx.objectStore(RUNDASH_STORES.activities).getAll()
    )) ?? [];
    return activities.sort((left, right) => right.date.localeCompare(left.date) || right.createdAt.localeCompare(left.createdAt));
  }

  async saveActivity(activity: ManualRunActivity): Promise<void> {
    await this.execute(RUNDASH_STORES.activities, 'readwrite', (tx) => tx.objectStore(RUNDASH_STORES.activities).put(activity));
  }

  async deleteActivity(id: string): Promise<void> {
    await this.execute(RUNDASH_STORES.activities, 'readwrite', (tx) => tx.objectStore(RUNDASH_STORES.activities).delete(id));
  }

  async listPlans(): Promise<TrainingPlan[]> {
    const plans = (await this.execute<TrainingPlan[]>(RUNDASH_STORES.plans, 'readonly', (tx) => tx.objectStore(RUNDASH_STORES.plans).getAll())) ?? [];
    return plans.sort((left, right) => right.weekStart.localeCompare(left.weekStart));
  }

  async savePlan(plan: TrainingPlan): Promise<void> {
    await this.execute(RUNDASH_STORES.plans, 'readwrite', (tx) => tx.objectStore(RUNDASH_STORES.plans).put(plan));
  }

  async deletePlan(id: string): Promise<void> {
    await this.execute(RUNDASH_STORES.plans, 'readwrite', (tx) => tx.objectStore(RUNDASH_STORES.plans).delete(id));
  }

  async getSnapshot(): Promise<LocalDataSnapshot> {
    const database = await this.openDatabase();
    const storeNames = Object.values(RUNDASH_STORES);
    const transaction = database.transaction(storeNames, 'readonly');
    const completion = transactionFinished(transaction);

    try {
      const [profile, goals, activities, plans] = await Promise.all([
        requestResult<RunnerProfile | undefined>(transaction.objectStore(RUNDASH_STORES.profile).get(LOCAL_RUNNER_PROFILE_ID)),
        requestResult<TrainingGoal[]>(transaction.objectStore(RUNDASH_STORES.goals).getAll()),
        requestResult<ManualRunActivity[]>(transaction.objectStore(RUNDASH_STORES.activities).getAll()),
        requestResult<TrainingPlan[]>(transaction.objectStore(RUNDASH_STORES.plans).getAll()),
      ]);
      await completion;
      activities.sort((left, right) => right.date.localeCompare(left.date) || right.createdAt.localeCompare(left.createdAt));
      plans.sort((left, right) => right.weekStart.localeCompare(left.weekStart));
      return { profile: profile ?? null, goals, activities, plans };
    } catch (error) {
      await completion.catch(() => undefined);
      throw error;
    }
  }

  async clearAllData(): Promise<void> {
    const database = await this.openDatabase();
    const stores = Array.from(database.objectStoreNames);
    if (stores.length === 0) return;
    await this.execute(stores, 'readwrite', (transaction) => {
      for (const store of stores) transaction.objectStore(store).clear();
      return undefined;
    });
  }

  close(): void {
    void this.databasePromise?.then((database) => database.close()).catch(() => undefined);
    this.databasePromise = null;
  }

  private async execute<T>(
    stores: string | string[],
    mode: IDBTransactionMode,
    operation: (transaction: IDBTransaction) => IDBRequest<T> | undefined,
  ): Promise<T | undefined> {
    const database = await this.openDatabase();
    const transaction = database.transaction(stores, mode);
    const completion = transactionFinished(transaction);

    try {
      const request = operation(transaction);
      const result = request ? await requestResult(request) : undefined;
      await completion;
      return result;
    } catch (error) {
      await completion.catch(() => undefined);
      throw error;
    }
  }

  private openDatabase(): Promise<IDBDatabase> {
    if (this.databasePromise) return this.databasePromise;
    if (!this.factory) return Promise.reject(new Error('IndexedDB is not available in this environment.'));

    this.databasePromise = new Promise<IDBDatabase>((resolve, reject) => {
      let settled = false;
      const request = this.factory!.open(this.databaseName, RUNDASH_SCHEMA_VERSION);

      request.onupgradeneeded = (event) => {
        try {
          upgradeRundashSchema(request.result, event.oldVersion, request.transaction);
        } catch (error) {
          settled = true;
          request.transaction?.abort();
          reject(error);
        }
      };
      request.onsuccess = () => {
        if (settled) {
          request.result.close();
          return;
        }
        settled = true;
        resolve(request.result);
      };
      request.onerror = () => {
        if (settled) return;
        settled = true;
        reject(request.error ?? new Error('Unable to open the local RUNDASH database.'));
      };
      request.onblocked = () => {
        if (settled) return;
        settled = true;
        reject(new Error('The local RUNDASH database upgrade is blocked by another open tab.'));
      };
    }).catch((error: unknown) => {
      this.databasePromise = null;
      throw error;
    });

    return this.databasePromise!;
  }
}
