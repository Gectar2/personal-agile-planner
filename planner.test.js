"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const P = require("./planner.js");
const empty = P.fresh();
const card = {title: " Идея ", priority: 1, stage: 0, points: 2};
const next = {goal: "Второй выпуск", deadline: P.date(7), capacity: 8};

test("Пустая доска не даёт деления на ноль", () => {
  assert.deepEqual(P.stats(empty), {total: 0, done: 0, percent: 0, excess: 0});
});
test("Бэклог не расходует лимит и не позволяет закрыть пустой спринт", () => {
  const s = P.update(empty, card);
  assert.equal(P.stats(s).total, 0);
  assert.throws(() => P.finish(s, next), /запланируйте/);
});
test("Изменение не портит исходную задачу и сохраняет номер", () => {
  const s = P.update(empty, card);
  const t = P.update(s, {...card, title: "Тема"}, 1);
  assert.equal(s.tasks[0].title, "Идея");
  assert.equal(t.tasks[0].title, "Тема");
  assert.equal(t.tasks[0].id, 1);
  assert.equal(t.next, 2);
  assert.equal(empty.tasks.length, 0);
});
test("Номер удалённой задачи не используется повторно", () => {
  const s = P.remove(P.update(empty, card), 1);
  assert.equal(P.update(s, card).tasks[0].id, 2);
  assert.throws(() => P.move(s, 1, 2), /не найдена/);
});
test("Некорректные поля отклоняются", () => {
  for (const patch of [{points: 0}, {points: 100}, {points: 1.5}, {stage: -1}, {stage: 4},
    {title: " "}, {title: "X".repeat(91)}, {priority: 3}, {due: "2025-02-29"}]) {
    assert.throws(() => P.update(empty, {...card, ...patch}));
  }
  assert.equal(P.update(empty, {...card, due: "2024-02-29"}).tasks[0].due, "2024-02-29");
  assert.throws(() => P.settings({...next, capacity: 0}));
});
test("Равенство лимиту допустимо, лишний балл виден", () => {
  const s = P.update(empty, {...card, stage: 1, points: 15});
  assert.equal(P.stats(s).excess, 0);
  assert.equal(P.stats(P.update(s, {...card, stage: 2, points: 1})).excess, 1);
});
test("Процент зависит от баллов, а не количества карточек", () => {
  const s = P.example();
  assert.deepEqual(P.stats(s), {total: 15, done: 5, percent: 33, excess: 0});
  assert.equal(P.stats(P.move(s, 5, 3)).percent, 53);
  assert.equal(P.stats(s).percent, 33);
});
test("Завершение сохраняет итог и возвращает остаток в бэклог", () => {
  const s = P.example();
  const t = P.finish(s, next);
  assert.equal(t.goal, next.goal);
  assert.equal(t.history[0].goal, s.goal);
  assert.equal(t.history[0].done, 5);
  assert.deepEqual(t.history[0].tasks.map(x => x.id), [6, 7]);
  assert.deepEqual(t.tasks.map(x => x.id), [1, 2, 3, 4, 5]);
  assert.ok(t.tasks.every(x => x.stage === 0));
  assert.equal(t.next, 8);
  assert.equal(s.history.length, 0);
});
test("Два закрытия не меняют предыдущий результат", () => {
  const s = P.finish(P.example(), next);
  const t = P.finish(P.move(s, 1, 3), empty);
  assert.deepEqual(t.history.map(x => x.percent), [100, 33]);
  assert.deepEqual(JSON.parse(JSON.stringify(t)), t);
});
