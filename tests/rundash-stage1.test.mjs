import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toManualActivityView } from '../src/services/adapters/manualActivityAdapter.ts';
import { createLocalDataExport, deleteAllLocalData, serializeLocalDataExport } from '../src/services/local/dataLifecycle.ts';
import { RUNDASH_SCHEMA_VERSION, upgradeRundashSchema } from '../src/services/local/schema.ts';
import { calculatePaceSecondsPerKm, formatPaceSecondsPerKm } from '../src/utils/pace.ts';
import { generateTrainingPlan, generateTrainingProgram, preservePlanEdits, summarizePlanWeek } from '../src/services/trainingEngine.ts';
import { createPersonalCoachGreeting, respondToPersonalCoach } from '../src/services/personalCoach.ts';

const runner = (overrides = {}) => ({
  id: 'local-runner', level: 'beginner', availableWeekdays: [2, 4, 6], approximateWeeklyDistanceKm: null,
  currentPaceSecondsPerKm: null, createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z', ...overrides,
});
const goal = { id: 'goal-1', kind: '10k', targetDate: null, targetTimeSeconds: null, status: 'active', createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z' };
const run = (id, date, km = 5) => ({ id, date, distanceMeters: km * 1000, durationSeconds: km * 360, notes: null, source: 'manual', createdAt: `${date}T08:00:00.000Z`, updatedAt: `${date}T08:00:00.000Z` });

test('pace is derived only from positive finite distance and duration', () => {
  assert.equal(calculatePaceSecondsPerKm(5000, 1500), 300);
  assert.equal(calculatePaceSecondsPerKm(0, 1500), null);
  assert.equal(calculatePaceSecondsPerKm(5000, 0), null);
  assert.equal(calculatePaceSecondsPerKm(Number.NaN, 1500), null);
  assert.equal(formatPaceSecondsPerKm(299.6), '5:00');
  assert.equal(formatPaceSecondsPerKm(null), null);
});

test('manual activity adapter preserves measured data and marks its origin', () => {
  const view = toManualActivityView({
    id: 'run-1',
    date: '2026-11-13',
    distanceMeters: 5000,
    durationSeconds: 1500,
    notes: 'Rodaje',
    source: 'manual',
    createdAt: '2026-11-13T10:00:00.000Z',
    updatedAt: '2026-11-13T10:00:00.000Z',
  });

  assert.equal(view.distance, 5);
  assert.equal(view.duration, 1500);
  assert.equal(view.pace, '5:00');
  assert.equal(view.source, 'manual');
  assert.equal(view.title, 'Rodaje');
});

test('local export is versioned and contains only the repository snapshot', async () => {
  const snapshot = {
    profile: null,
    goals: [],
    activities: [],
    plans: [],
  };
  const repository = {
    getSnapshot: async () => snapshot,
    clearAllData: async () => {},
  };
  const exportedAt = new Date('2026-11-13T12:00:00.000Z');
  const document = await createLocalDataExport(repository, exportedAt);
  const parsed = JSON.parse(serializeLocalDataExport(document));

  assert.equal(parsed.format, 'rundash-local-data');
  assert.equal(parsed.schemaVersion, RUNDASH_SCHEMA_VERSION);
  assert.equal(parsed.exportedAt, exportedAt.toISOString());
  assert.deepEqual(parsed.data, snapshot);
  assert.equal('access_token' in parsed, false);
});

test('local-data deletion delegates to the repository boundary', async () => {
  let cleared = false;
  await deleteAllLocalData({
    getSnapshot: async () => ({ profile: null, goals: [], activities: [], plans: [] }),
    clearAllData: async () => { cleared = true; },
  });
  assert.equal(cleared, true);
});

test('schema v2 adds an activity date index without recreating existing stores', () => {
  const stores = new Map();
  const createdStores = [];
  const database = {
    objectStoreNames: { contains: (name) => stores.has(name) },
    createObjectStore(name) { createdStores.push(name); const store = makeStore(); stores.set(name, store); return store; },
  };
  const transaction = { objectStore: (name) => stores.get(name) };
  function makeStore() {
    const indices = new Set();
    return { indexNames: { contains: (name) => indices.has(name) }, createIndex: (name) => indices.add(name) };
  }
  for (const name of ['profile', 'goals', 'activities', 'plans']) stores.set(name, makeStore());
  upgradeRundashSchema(database, 1, transaction);
  assert.deepEqual(createdStores, []);
  assert.equal(stores.get('activities').indexNames.contains('by-date'), true);
  assert.equal(RUNDASH_SCHEMA_VERSION, 2);
});

test('training engine creates a clearly introductory plan without invented mileage or pace', () => {
  const plan = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') });
  assert.equal(plan.planType, 'introductory');
  assert.equal(plan.inputSummary.baselineSource, 'unknown');
  assert.equal(plan.weeklyTargetDistanceMeters, null);
  assert.equal(plan.workouts.filter((item) => item.type !== 'rest').length, 2);
  assert.equal(plan.workouts.filter((item) => item.type === 'rest').length, 5);
  assert.ok(plan.workouts.filter((item) => item.type !== 'rest').every((item) => item.distanceMeters === null && item.durationSeconds > 0));
  assert.match(plan.explanation, /introductorio/i);
  assert.ok(plan.workouts.some((item) => item.status === 'skipped'));
  assert.ok(plan.workouts.some((item) => item.status === 'planned'));
});

test('training engine limits adaptive volume to ten percent and uses only recent personal runs', () => {
  const activities = [run('a', '2026-11-02'), run('b', '2026-11-04'), run('c', '2026-11-09'), run('d', '2026-11-11')];
  const input = { profile: runner({ level: 'intermediate', availableWeekdays: [1, 2, 4, 6], approximateWeeklyDistanceKm: 80 }), goal, activities, today: new Date('2026-11-13T12:00:00') };
  const plan = generateTrainingPlan(input);
  assert.equal(plan.planType, 'adaptive');
  assert.equal(plan.inputSummary.baselineSource, 'recent-activities');
  assert.equal(plan.inputSummary.baselineDistanceKm, 5);
  assert.equal(plan.weeklyTargetDistanceMeters, 5500);
  assert.deepEqual(plan, generateTrainingPlan(input));
  assert.ok(plan.workouts.every((item) => item.distanceMeters == null || item.distanceMeters <= 5500));
});

test('self-reported volume does not become a precise distance plan without enough history', () => {
  const plan = generateTrainingPlan({
    profile: runner({ approximateWeeklyDistanceKm: 35 }), goal, activities: [run('one-run', '2026-11-10')],
    today: new Date('2026-11-13T12:00:00'),
  });
  assert.equal(plan.planType, 'introductory');
  assert.equal(plan.inputSummary.baselineSource, 'self-reported');
  assert.equal(plan.inputSummary.baselineDistanceKm, 35);
  assert.equal(plan.weeklyTargetDistanceMeters, null);
  assert.ok(plan.workouts.filter((item) => item.type !== 'rest').every((item) => item.distanceMeters === null && item.durationSeconds != null));
});

test('plan summary counts only personal runs inside its week', () => {
  const plan = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') });
  const summary = summarizePlanWeek(plan, [run('inside', '2026-11-10', 4), run('outside', '2026-10-25', 10)], new Date('2026-11-13T12:00:00'));
  assert.equal(summary.completedDistanceMeters, 4000);
  assert.equal(summary.completedSessions, 1);
  assert.equal(summary.plannedSessions, 2);
});

test('quality work requires recent multi-week volume and an eligible goal', () => {
  const activities = [];
  for (const monday of ['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09']) {
    for (const offset of [0, 1, 3, 4]) {
      const date = new Date(`${monday}T12:00:00`);
      date.setDate(date.getDate() + offset);
      const dateLabel = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      activities.push(run(`run-${dateLabel}`, dateLabel, 5));
    }
  }
  const plan = generateTrainingPlan({
    profile: runner({ level: 'advanced', availableWeekdays: [1, 2, 4, 6] }),
    goal: { ...goal, kind: '10k' }, activities, today: new Date('2026-11-13T12:00:00'),
  });
  assert.equal(plan.planType, 'adaptive');
  assert.ok(plan.workouts.some((item) => item.type === 'quality'));
  assert.equal(plan.workouts.filter((item) => item.type !== 'rest').reduce((sum, item) => sum + item.distanceMeters, 0), plan.weeklyTargetDistanceMeters);
});

test('goal week avoids quality and leaves the goal date free', () => {
  const plan = generateTrainingPlan({
    profile: runner({ level: 'advanced' }),
    goal: { ...goal, kind: 'marathon', targetDate: '2026-11-15' },
    activities: [], today: new Date('2026-11-13T12:00:00'),
  });
  assert.equal(plan.planPhase, 'race-week');
  assert.equal(plan.weeklyTargetDistanceMeters, null);
  assert.ok(plan.workouts.every((item) => item.type !== 'quality'));
  assert.ok(plan.workouts.every((item) => item.type === 'rest' || item.date < '2026-11-15'));
  assert.ok(plan.workouts.find((item) => item.date === '2026-11-15')?.type === 'rest');
});

test('personal coach labels missing data and does not borrow demonstration activities', () => {
  const context = { profile: runner(), goal, activities: [], plan: null };
  assert.match(createPersonalCoachGreeting(context), /no has registrado carreras personales/i);
  const reply = respondToPersonalCoach('¿Cuántos kilómetros hice?', context);
  assert.match(reply, /no hay carreras personales/i);
  assert.match(respondToPersonalCoach('Me duele la rodilla', context), /detén la sesión/i);
});

test('program generation is deterministic, phase based and leaves a post-race recovery week', () => {
  const input = {
    profile: runner({ level: 'intermediate', availableWeekdays: [2, 4, 6] }),
    goal: { ...goal, kind: 'half-marathon', targetDate: '2027-02-12' },
    activities: [run('r1', '2026-11-02'), run('r2', '2026-11-04'), run('r3', '2026-11-09'), run('r4', '2026-11-11')],
    today: new Date('2026-11-13T12:00:00'),
  };
  const program = generateTrainingProgram(input);
  assert.deepEqual(program, generateTrainingProgram(input));
  assert.ok(program.some((week) => week.planPhase === 'base'));
  assert.ok(program.some((week) => week.planPhase === 'development'));
  assert.ok(program.some((week) => week.planPhase === 'taper'));
  const raceWeek = program.find((week) => week.planPhase === 'race-week');
  assert.ok(raceWeek);
  assert.ok(raceWeek.workouts.filter((workout) => workout.date > '2027-02-12').every((workout) => workout.type === 'rest'));
  assert.equal(program.at(-1)?.planPhase, 'recovery');
});

test('an unknown baseline stays time based and a past or invalid event date does not crash planning', () => {
  const introductory = generateTrainingProgram({
    profile: runner({ approximateWeeklyDistanceKm: -12 }),
    goal: { ...goal, kind: 'marathon', targetDate: 'not-a-date' },
    activities: [], today: new Date('2026-11-13T12:00:00'),
  });
  assert.equal(introductory.length, 4);
  assert.ok(introductory.every((week) => week.planType === 'introductory' && week.weeklyTargetDistanceMeters === null));
  assert.ok(introductory.every((week) => /fecha indicada no es válida/i.test(week.explanation)));
  const past = generateTrainingProgram({ profile: runner(), goal: { ...goal, targetDate: '2026-10-01' }, activities: [], today: new Date('2026-11-13T12:00:00') });
  assert.ok(past.length > 0);
  assert.ok(past[0].explanation.includes('fecha objetivo ya pasó'));
});

test('recent declared pain replaces running sessions with rest without assigning a mileage target', () => {
  const previous = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') });
  previous.workouts[0].feedback = { fatigue: 'moderate', painReported: true, reportedAt: '2026-11-13T10:00:00.000Z' };
  const program = generateTrainingProgram({ profile: runner(), goal, activities: [], previousPlans: [previous], today: new Date('2026-11-13T12:00:00') });
  assert.ok(program[0].workouts.every((workout) => workout.type === 'rest'));
  assert.equal(program[0].weeklyTargetDistanceMeters, null);
  assert.ok(program[0].workouts.some((workout) => /no recomienda correr con dolor/i.test(workout.explanation)));
  const persisted = preservePlanEdits(program[0], previous);
  assert.ok(persisted.workouts.some((workout) => workout.feedback?.painReported));
  const afterReload = generateTrainingProgram({ profile: runner(), goal, activities: [], previousPlans: [persisted], today: new Date('2026-11-13T12:00:00') });
  assert.ok(afterReload[0].workouts.every((workout) => workout.type === 'rest'));
});

test('the latest readiness check can clear a previous pain report', () => {
  const older = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-12T12:00:00') });
  older.workouts[0].feedback = { fatigue: 'high', painReported: true, reportedAt: '2026-11-12T09:00:00.000Z' };
  const newer = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') });
  newer.workouts[0].feedback = { fatigue: 'low', painReported: false, reportedAt: '2026-11-13T09:00:00.000Z' };
  const next = generateTrainingProgram({ profile: runner(), goal, activities: [], previousPlans: [older, newer], today: new Date('2026-11-13T12:00:00') });
  assert.ok(next[0].workouts.some((workout) => workout.type !== 'rest'));
  assert.ok(next[0].weeklyTargetDistanceMeters == null || next[0].weeklyTargetDistanceMeters >= 0);
});

test('a pain report persists beyond two weeks until an explicit clear check-in', () => {
  const oldPlan = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-10-20T12:00:00') });
  oldPlan.workouts[0].feedback = { fatigue: null, painReported: true, reportedAt: '2026-10-20T09:00:00.000Z' };
  const stillPain = generateTrainingProgram({ profile: runner(), goal, activities: [], previousPlans: [oldPlan], today: new Date('2026-11-13T12:00:00') });
  assert.ok(stillPain[0].workouts.every((workout) => workout.type === 'rest'));
  const clearPlan = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') });
  clearPlan.workouts[0].feedback = { fatigue: 'low', painReported: false, reportedAt: '2026-11-13T10:00:00.000Z' };
  const cleared = generateTrainingProgram({ profile: runner(), goal, activities: [], previousPlans: [oldPlan, clearPlan], today: new Date('2026-11-13T12:00:00') });
  assert.ok(cleared[0].workouts.some((workout) => workout.type !== 'rest'));
});

test('plan regeneration preserves user edits and completed sessions', () => {
  const generated = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') });
  const existing = structuredClone(generated);
  const session = existing.workouts.find((workout) => workout.type !== 'rest');
  assert.ok(session);
  session.status = 'completed';
  session.userEdited = true;
  session.date = '2026-11-12';
  const merged = preservePlanEdits(generated, existing);
  assert.equal(merged.workouts.find((workout) => workout.id === session.id)?.date, '2026-11-12');
  assert.equal(merged.workouts.find((workout) => workout.id === session.id)?.status, 'completed');
});

test('moving a session preserves the new day and leaves a rest entry at its original date after regeneration', () => {
  const input = { profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') };
  const current = generateTrainingPlan(input);
  const session = current.workouts.find((item) => item.type !== 'rest');
  const destination = current.workouts.find((item) => item.type === 'rest');
  assert.ok(session && destination);
  const originalDate = session.date;
  session.date = destination.date;
  session.originalDate = originalDate;
  session.status = 'modified';
  session.userEdited = true;
  current.workouts = current.workouts.filter((item) => item.id !== destination.id);
  const generated = generateTrainingProgram(input)[0];
  const merged = preservePlanEdits(generated, current);
  assert.equal(merged.workouts.filter((item) => item.type !== 'rest' && item.date === destination.date).length, 1);
  assert.equal(merged.workouts.filter((item) => item.type === 'rest' && item.date === originalDate).length, 1);
  assert.equal(merged.workouts.filter((item) => item.date === destination.date).length, 1);
});

test('a skipped planned run reduces the following week instead of moving missed load forward', () => {
  const activities = [];
  for (const monday of ['2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09']) {
    for (const offset of [0, 1, 3, 5]) {
      const date = new Date(`${monday}T12:00:00`);
      date.setDate(date.getDate() + offset);
      const label = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
      activities.push(run(`adapt-${label}`, label, 5));
    }
  }
  const input = { profile: runner({ level: 'advanced', availableWeekdays: [1, 2, 4, 6] }), goal, activities, today: new Date('2026-11-13T12:00:00') };
  const current = generateTrainingPlan(input);
  const session = current.workouts.find((item) => item.type !== 'rest');
  assert.ok(session);
  session.status = 'skipped';
  const program = generateTrainingProgram({ ...input, previousPlans: [current] });
  assert.ok(program[1].workouts.some((item) => item.reasonCodes.includes('missed-sessions')));
  assert.ok(program[1].workouts.every((item) => !['quality', 'intervals', 'hills'].includes(item.type)));
});

test('week summary excludes future runs and includes manual completed status', () => {
  const plan = generateTrainingPlan({ profile: runner(), goal, activities: [], today: new Date('2026-11-13T12:00:00') });
  const actual = summarizePlanWeek(plan, [run('future', '2026-11-14')], new Date('2026-11-13T12:00:00'));
  assert.equal(actual.completedDistanceMeters, 0);
  assert.equal(actual.completedSessions, 0);
  const planned = plan.workouts.find((workout) => workout.type !== 'rest');
  assert.ok(planned);
  planned.status = 'completed';
  const marked = summarizePlanWeek(plan, [], new Date('2026-11-13T12:00:00'));
  assert.equal(marked.completedSessions, 1);
  assert.equal(marked.completedDistanceMeters, 0);
});
