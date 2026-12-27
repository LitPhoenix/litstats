const test = require('node:test'), assert = require('node:assert');
const { buildQuestResponse, lastDailyReset, lastWeeklyReset } = require('../api/_quest_lib.js');

const def = (id, kind, objectives) => ({ id, name: `${kind} Quest: ${id}`, description: 'x', rewards: [], objectives, requirements: [{ type: `${kind}ResetQuestRequirement` }] });
const int = (id, integer) => ({ id, type: 'IntegerObjective', integer });
const defs = { quests: { vampirez: [def('vz_daily', 'Daily', [int('vampire', 10), int('zombie', 20)]), def('vz_weekly', 'Weekly', [int('human', 100)])] } };
const look = quests => Object.fromEntries(buildQuestResponse({ quests }, defs, null).quests.map(q => [q.id, q]));
const beforeDay = lastDailyReset(Date.now()) - 3600000, beforeWeek = lastWeeklyReset(Date.now()) - 3600000;

test('unfinished quests keep their progress through a daily or weekly reset', () => {
  const q = look({
    vz_daily: { active: { started: beforeDay, objectives: { vampire: 4, zombie: 19 } } },
    vz_weekly: { active: { started: beforeWeek, objectives: { human: 57 } } },
  });
  assert.deepStrictEqual([q.vz_daily.obj, q.vz_daily.status], [[[4, 10], [19, 20]], 'progress']);
  assert.deepStrictEqual([q.vz_weekly.obj, q.vz_weekly.status], [[[57, 100]], 'progress']);
});

test('finished quests still reopen at the reset, and count as done after it', () => {
  const old = look({ vz_daily: { completions: [{ time: beforeDay }] } }).vz_daily;
  assert.deepStrictEqual([old.obj, old.status], [[[0, 10], [0, 20]], 'todo']);
  assert.strictEqual(look({ vz_daily: { completions: [{ time: Date.now() }] } }).vz_daily.status, 'done');
});

test('full progress only counts as done when it was accepted this period', () => {
  const at = started => look({ vz_daily: { active: { started, objectives: { vampire: 10, zombie: 20 } } } }).vz_daily.status;
  assert.strictEqual(at(Date.now()), 'done');
  assert.strictEqual(at(beforeDay), 'progress');
});

test('duels quests keep unfinished progress through their reset too', () => {
  const d = { quests: { duels: [def('duels_player', 'Daily', [int('play', 5)]), def('duels_weekly_kills', 'Weekly', [int('kill', 100)])] } };
  const q = Object.fromEntries(buildQuestResponse({ quests: {
    duels_player: { completions: [{ time: beforeDay }], active: { started: beforeDay, objectives: { play: 3 } } },
    duels_weekly_kills: { active: { started: beforeWeek, objectives: { kill: 61 } } },
  } }, d, null).quests.map(x => [x.id, x]));
  assert.deepStrictEqual([q.duels_player.obj, q.duels_player.status], [[[3, 5]], 'progress']);
  assert.deepStrictEqual([q.duels_weekly_kills.obj, q.duels_weekly_kills.status], [[[61, 100]], 'progress']);
});
