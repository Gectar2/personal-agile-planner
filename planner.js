"use strict";

const Planner = (() => {
  const stages = ["Бэклог", "В плане", "В работе", "Готово"];
  const priority = ["Высокий", "Обычный", "Низкий"];

  function date(offset = 0) {
    const d = new Date();
    d.setDate(d.getDate() + offset);
    return [d.getFullYear(), d.getMonth() + 1, d.getDate()]
      .map(n => String(n).padStart(2, "0")).join("-");
  }
  function checkDate(s) {
    if (typeof s !== "string" || !/^\d{4}-\d\d-\d\d$/.test(s) ||
        !Number.isFinite(Date.parse(s)) || new Date(s).toISOString().slice(0, 10) !== s)
      throw Error("Проверьте дату");
    return s;
  }
  function text(s, limit) {
    if (typeof s !== "string" || !s.trim() || s.trim().length > limit)
      throw Error("Введите текст длиной от 1 до " + limit + " символов");
    return s.trim();
  }
  function number(n, min, max) {
    if (!Number.isInteger(n) || n < min || n > max) throw Error("Проверьте числовое значение");
    return n;
  }
  function settings({goal, deadline, capacity}) {
    return {goal: text(goal, 85), deadline: checkDate(deadline), capacity: number(capacity, 1, 999)};
  }
  function fresh() {
    return {goal: "Моя неделя", deadline: date(6), capacity: 15, tasks: [], history: [], next: 1};
  }
  function task(t) {
    return {
      title: text(t.title, 90), note: t.note?.trim() ? text(t.note, 360) : "",
      due: t.due ? checkDate(t.due) : "", points: number(t.points, 1, 99),
      stage: number(t.stage, 0, stages.length - 1), priority: number(t.priority, 0, priority.length - 1)
    };
  }
  function update(s, data, id = null) {
    const value = task(data);
    if (id === null) return {...s, next: s.next + 1, tasks: [...s.tasks, {...value, id: s.next}]};
    if (!s.tasks.some(t => t.id === id)) throw Error("Карточка не найдена");
    return {...s, tasks: s.tasks.map(t => t.id === id ? {...value, id} : t)};
  }
  function move(s, id, stage) {
    const t = s.tasks.find(t => t.id === id);
    if (!t) throw Error("Карточка не найдена");
    return update(s, {...t, stage}, id);
  }
  function remove(s, id) {
    return {...s, tasks: s.tasks.filter(t => t.id !== id)};
  }
  function stats(s) {
    const active = s.tasks.filter(t => t.stage > 0);
    const count = arr => arr.reduce((n, t) => n + t.points, 0);
    const total = count(active);
    const done = count(active.filter(t => t.stage === 3));
    return {total, done, percent: total ? Math.round(done * 100 / total) : 0,
            excess: Math.max(0, total - s.capacity)};
  }
  function finish(s, next) {
    const summary = stats(s);
    if (!summary.total) throw Error("Сначала запланируйте хотя бы одну задачу");
    const past = {...settings(s), ...summary, closed: date(), tasks: s.tasks.filter(t => t.stage === 3)};
    return {...s, ...settings(next), history: [past, ...s.history],
      tasks: s.tasks.filter(t => t.stage !== 3).map(t => ({...t, stage: 0}))};
  }
  function example() {
    let s = {...fresh(), goal: "Выпустить первый подкаст", capacity: 18};
    const cards = [
      ["Подобрать музыку", "Проверить условия использования", 0, 1, 3, 5],
      ["Собрать вопросы слушателей", "", 0, 2, 2, 6],
      ["Смонтировать выпуск", "Убрать паузы и выровнять громкость", 1, 0, 5, 3],
      ["Оформить страницу", "", 1, 1, 2, 4],
      ["Записать интервью", "Сверить список тем с гостем", 2, 0, 3, 1],
      ["Написать сценарий", "", 3, 1, 3, 0],
      ["Сделать обложку", "Подготовить квадратный формат", 3, 2, 2, 0],
    ];
    for (const [title,note,stage,priority,points,day] of cards)
      s = update(s, {title, note, stage, priority, points, due: date(day)});
    return s;
  }
  return {fresh, settings, update, move, remove, stats, finish, example, stages, priority, date};
})();
if (typeof module !== "undefined") module.exports = Planner;
