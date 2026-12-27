"use strict";

const $ = id => document.getElementById(id);
const key = "tempo.board.v1";
let personal = Planner.fresh(), demo = false, previous = null, writable = true;

function warn(message) {
  $("warning").hidden = false;
  $("warning").textContent = message;
}
try {
  const saved = localStorage.getItem(key);
  if (saved) {
    const data = JSON.parse(saved);
    Planner.settings(data);
    if (!Array.isArray(data.tasks) || !Array.isArray(data.history) ||
        !Number.isInteger(data.next)) throw Error();
    data.tasks.forEach(t => Planner.update(data, t, t.id));
    personal = data;
  }
} catch {
  writable = false;
  warn("Не удалось открыть хранилище. Старые данные не изменены. Новые задачи останутся до перезагрузки.");
}
let board = personal;
function commit(next, message, undo = false) {
  previous = undo ? null : board;
  board = next;
  if (!demo) {
    personal = next;
    if (writable) {
      try {
        localStorage.setItem(key, JSON.stringify(next));
        $("warning").hidden = true;
      } catch {
        warn("Изменения есть только в памяти. Проверьте свободное место и доступ к хранилищу браузера.");
      }
    }
  }
  render(message);
}
function el(tag, text = "", cls = "") {
  const node = document.createElement(tag);
  node.textContent = text;
  node.className = cls;
  return node;
}
function button(title, action, cls, label) {
  const btn = el("button", title, cls);
  btn.type = "button";
  btn.onclick = action;
  if (label) btn.setAttribute("aria-label", label);
  return btn;
}
function format(day, year = false) {
  return new Date(day + "T12:00:00").toLocaleDateString("ru-RU", {
    day: "numeric", month: year ? "long" : "short", year: year ? "numeric" : undefined
  });
}
function move(id, stage) {
  commit(Planner.move(board, id, stage), "Новый статус задачи № " + id + " — «" + Planner.stages[stage] + "»");
}
function card(t) {
  const item = el("article");
  item.draggable = true;
  item.ondragstart = e => {
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("application/x-tempo-id", String(t.id));
  };
  const top = el("div", "", "row");
  top.append(el("span", Planner.priority[t.priority], "rank r" + t.priority), el("span", "№ " + t.id, "number"));
  item.append(top, button(t.title, () => taskDialog(t), "title"));
  if (t.note) item.append(el("p", t.note));
  const bottom = el("div", "", "bottom");
  if (t.due) {
    const late = t.stage !== 3 && t.due < Planner.date();
    const due = el("time", (late ? "Срок истёк · " : "") + format(t.due), late ? "late" : "");
    due.dateTime = t.due;
    due.title = format(t.due, true);
    bottom.append(due);
  }
  bottom.append(el("strong", t.points + " б."));
  const next = [1, 2, 3, 2][t.stage];
  bottom.append(button(["В план →", "Начать →", "Готово ✓", "Вернуть"][t.stage],
    () => move(t.id, next), "", t.title + " → " + Planner.stages[next]));
  item.append(bottom);
  return item;
}
function column(title, stage) {
  const col = el("section", "", "column s" + stage);
  const name = el("h3", title);
  const query = $("search").value.trim().toLowerCase();
  const priority = $("filter").value;
  const items = board.tasks.filter(t => t.stage === stage &&
    (!priority || t.priority === Number(priority)) &&
    (t.title + " " + t.note).toLowerCase().includes(query));
  name.append(el("span", items.length),
    button("＋", () => taskDialog({stage}), "", "Добавить в раздел «" + title + "»"));
  col.append(name, ...items.map(card));
  if (!items.length) col.append(el("div", query || priority ? "Нет совпадений" :
    ["Добавьте первую идею", "Выберите задачи на спринт", "Перенесите задачу из плана", "Здесь появятся результаты"][stage], "empty"));
  col.ondragover = e => {
    if (!e.dataTransfer.types.includes("application/x-tempo-id")) return;
    e.preventDefault();
    col.classList.add("over");
  };
  col.ondragleave = e => { if (!col.contains(e.relatedTarget)) col.classList.remove("over"); };
  col.ondrop = e => {
    e.preventDefault();
    col.classList.remove("over");
    const id = Number(e.dataTransfer.getData("application/x-tempo-id"));
    if (board.tasks.some(t => t.id === id && t.stage !== stage)) move(id, stage);
  };
  return col;
}
function render(message = "") {
  const {done, total, percent, excess} = Planner.stats(board);
  $("sample").textContent = demo ? "К моей доске" : "Пример";
  $("sprintNo").textContent = (demo ? "Пример  /  " : "") + "Спринт " + String(board.history.length + 1).padStart(2, "0");
  $("goal").textContent = board.goal;
  $("deadline").textContent = "До " + format(board.deadline, true);
  $("counts").textContent = "Готово " + done + " из " + total + " б.";
  $("percent").textContent = percent + "%";
  $("ratio").value = percent;
  $("capacity").textContent = excess ? "Лимит превышен на " + excess + " б." :
    "Свободно " + (board.capacity - total) + " из " + board.capacity + " б.";
  $("capacity").classList.toggle("over", excess > 0);
  $("board").replaceChildren(...Planner.stages.map(column));
  $("undo").hidden = !previous;
  $("status").textContent = [message, demo ? "Пример сбросится после выхода." : ""].filter(Boolean).join(" ");
}

function dialog(title, submit, build, remove) {
  $("heading").textContent = title;
  $("error").textContent = "";
  $("fields").replaceChildren();
  $("submit").textContent = submit;
  $("remove").hidden = !remove;
  $("remove").onclick = () => { remove(); $("panel").close(); };
  const save = build();
  $("form").onsubmit = e => {
    e.preventDefault();
    try { save(); $("panel").close(); }
    catch (error) { $("error").textContent = error.message; }
  };
  $("panel").showModal();
}
function field(name, type, value, options = {}) {
  const label = el("label", name);
  const input = el(["select", "textarea"].includes(type) ? type : "input");
  if (input.tagName === "INPUT") input.type = type;
  if (type === "select") options.forEach((v, i) => input.add(new Option(v, i)));
  else Object.assign(input, options);
  input.value = value;
  label.append(input);
  $("fields").append(label);
  return () => ["number", "select"].includes(type) ? Number(input.value) : input.value;
}
function resetFilters() {
  $("filter").value = $("search").value = "";
}
function taskDialog(t) {
  dialog(t.id ? "Задача № " + t.id : "Новая задача", "Сохранить", () => {
    const title = field("Название", "text", t.title ?? "", {required: true, maxLength: 90});
    const note = field("Заметка", "textarea", t.note ?? "", {maxLength: 360, rows: 2});
    const stage = field("Статус", "select", t.stage, Planner.stages);
    const priority = field("Приоритет", "select", t.priority ?? 1, Planner.priority);
    const points = field("Оценка в баллах", "number", t.points ?? 1, {min: 1, max: 99, required: true});
    const due = field("Срок", "date", t.due ?? "");
    return () => {
      const next = Planner.update(board, {title: title(), note: note(), stage: stage(),
        priority: priority(), points: points(), due: due()}, t.id);
      resetFilters();
      commit(next, "Задача сохранена.");
    };
  }, t.id ? () => commit(Planner.remove(board, t.id), "Задача удалена.") : null);
}
function sprintDialog(finish) {
  dialog(finish ? "Следующий спринт" : "Настройки спринта", finish ? "Завершить и начать новый" : "Сохранить", () => {
    const stats = Planner.stats(board);
    if (finish) $("fields").append(el("p", "Готово " + stats.done + " из " + stats.total +
      " б. Завершённые задачи останутся в истории. Все остальные перейдут в бэклог."));
    const goal = field("Цель", "text", finish ? "" : board.goal, {required: true, maxLength: 85});
    const deadline = field("Дата окончания", "date", finish ? Planner.date(6) : board.deadline, {required: true});
    const capacity = field("Лимит баллов", "number", board.capacity, {required: true, min: 1, max: 999});
    return () => {
      const params = Planner.settings({goal: goal(), deadline: deadline(), capacity: capacity()});
      const next = finish ? Planner.finish(board, params) : {...board, ...params};
      resetFilters();
      commit(next, finish ? "Спринт завершён." : "Настройки сохранены.");
    };
  });
}
$("history").onclick = () => dialog("История спринтов", "Закрыть", () => {
  if (!board.history.length) $("fields").append(el("p", "Пока нет завершённых спринтов."));
  board.history.forEach(h => {
    const block = el("details");
    block.append(el("summary", h.goal + " · " + h.percent + "%"),
      el("p", "Завершён " + format(h.closed, true) + ". Готово " + h.done + " из " + h.total + " б."));
    for (const t of h.tasks) block.append(el("p", "✓ " + t.title + " · " + t.points + " б."));
    $("fields").append(block);
  });
  return () => {};
});
$("cancel").onclick = () => $("panel").close();
$("new").onclick = () => taskDialog({stage: 0});
$("setup").onclick = () => sprintDialog(false);
$("finish").onclick = () => sprintDialog(true);
$("sample").onclick = () => {
  demo = !demo;
  previous = null;
  board = demo ? Planner.example() : personal;
  resetFilters();
  render();
};
$("undo").onclick = () => { if (previous) commit(previous, "Последнее действие отменено.", true); };
Planner.priority.forEach((v, i) => $("filter").add(new Option(v, i)));
$("search").oninput = $("filter").onchange = () => render();
render();
