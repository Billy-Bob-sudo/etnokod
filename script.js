"use strict";

const KEY = "elik-site-v1";
const $ = (id) => document.getElementById(id);
let data, state;

const findPeople = (id) => data.peoples.find((p) => p.id === id);
const random = (list) => list[Math.floor(Math.random() * list.length)];
const totalQuestions = () => data.peoples.reduce((sum, p) => sum + p.quiz.length, 0);
const totalScore = () => data.peoples.reduce((sum, p) => sum + state.solved[p.id].length, 0);

/* ---------- Сохранение ---------- */
function newState() {
  const s = { current: data.peoples[0].id, pos: {}, solved: {}, wrong: [] };
  data.peoples.forEach((p) => { s.pos[p.id] = 0; s.solved[p.id] = []; });
  return s;
}

function loadState() {
  state = newState();
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (!saved || !findPeople(saved.current)) return;
    state.current = saved.current;
    state.wrong = Array.isArray(saved.wrong) ? saved.wrong : [];
    data.peoples.forEach((p) => {
      if (saved.solved && Array.isArray(saved.solved[p.id])) state.solved[p.id] = saved.solved[p.id];
      if (saved.pos && Number.isInteger(saved.pos[p.id])) state.pos[p.id] = Math.min(saved.pos[p.id], p.quiz.length);
    });
  } catch (e) { /* игнорируем повреждённые данные */ }
}

function saveState() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* приватный режим */ }
}

/* ---------- Элик ---------- */
function mountElik() {
  document.querySelectorAll("[data-slot]").forEach((slot) => {
    slot.appendChild($("elik-tpl").content.cloneNode(true));
  });
}

function setMood(mood) {
  document.querySelectorAll(".elik").forEach((el) => {
    el.dataset.mood = mood;
    el.style.animation = "none"; el.getBoundingClientRect(); el.style.animation = "";
  });
}

const say = (text) => { $("bubble").textContent = text; };

/* ---------- Отрисовка ---------- */
function renderPeoples() {
  $("greeting").textContent = data.elik.greeting;
  $("cards").innerHTML = "";
  data.peoples.forEach((p) => {
    const card = document.createElement("article");
    card.className = "people-card";
    card.innerHTML = `<p class="people-name">${p.name}</p><h3>${p.title}</h3><p>${p.text}</p>`;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "btn btn-primary";
    btn.textContent = "Пройти квиз: " + p.name;
    btn.addEventListener("click", () => {
      selectPeople(p.id);
      $("quiz").scrollIntoView();
      $("question").focus();
    });
    card.appendChild(btn);
    $("cards").appendChild(card);
  });
}

function renderTabs() {
  $("tabs").innerHTML = "";
  data.peoples.forEach((p) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tab";
    btn.textContent = p.name;
    btn.setAttribute("aria-pressed", p.id === state.current);
    btn.addEventListener("click", () => selectPeople(p.id));
    $("tabs").appendChild(btn);
  });
}

function renderProgress() {
  const percent = Math.round((totalScore() / totalQuestions()) * 100);
  $("bar").style.width = percent + "%";
  $("progress").setAttribute("aria-valuenow", percent);
  $("percent").textContent = percent + "%";
  $("score").textContent = totalScore() + " из " + totalQuestions();
}

function renderBadges() {
  $("badge-list").innerHTML = "";
  data.peoples.forEach((p) => {
    const done = state.solved[p.id].length === p.quiz.length;
    const li = document.createElement("li");
    li.className = "badge" + (done ? " unlocked" : "");
    li.innerHTML = `<span class="badge-icon" aria-hidden="true">${done ? "★" : "?"}</span>
      <p><strong>${done ? p.badge : "Значок закрыт"}</strong><br>${done ? "Получен!" : "Пройди квиз «" + p.name + "»"}</p>`;
    $("badge-list").appendChild(li);
  });
}

function renderQuiz() {
  const p = findPeople(state.current);
  const pos = state.pos[p.id];
  const box = $("options");
  box.innerHTML = "";
  renderTabs();

  if (pos >= p.quiz.length) {
    $("count").textContent = "Квиз «" + p.name + "» пройден";
    $("question").textContent = "Отличная работа!";
    box.innerHTML = `<p class="finish">Ты ответил на все вопросы про народ: ${p.name.toLowerCase()}.</p>`;
    $("hint-btn").hidden = true;
    $("next-btn").hidden = true;
    say(data.elik.done);
    setMood("happy");
    return;
  }

  const q = p.quiz[pos];
  const answered = state.solved[p.id].includes(pos);
  $("count").textContent = `Вопрос ${pos + 1} из ${p.quiz.length}`;
  $("question").textContent = q.q;
  $("hint-btn").hidden = answered;
  $("next-btn").hidden = !answered;
  $("next-btn").textContent = pos === p.quiz.length - 1 ? "Завершить" : "Дальше";

  q.options.forEach((text, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option";
    btn.textContent = text;
    if (answered && i === q.correct) { btn.classList.add("correct"); btn.textContent = "✓ " + text; }
    if (state.wrong.includes(i)) { btn.classList.add("wrong"); btn.textContent = "✗ " + text; }
    btn.disabled = answered || state.wrong.includes(i);
    btn.addEventListener("click", () => onAnswer(i));
    box.appendChild(btn);
  });

  if (!answered && state.wrong.length === 0) { say(data.elik.quizIntro); setMood("neutral"); }
  if (answered) { say("Верно! Нажми «Дальше»."); setMood("happy"); }
}

function renderAll() { renderProgress(); renderQuiz(); renderBadges(); }

/* ---------- Действия ---------- */
function selectPeople(id) {
  state.current = id;
  state.wrong = [];
  saveState();
  renderQuiz();
}

function onAnswer(i) {
  const p = findPeople(state.current);
  const pos = state.pos[p.id];
  const q = p.quiz[pos];
  if (i === q.correct) {
    state.solved[p.id].push(pos);   // +1 балл только за верный ответ
    saveState();
    renderAll();
    say(random(data.elik.correct) + " +1 балл");
    setMood("happy");
    $("next-btn").focus();
  } else {
    if (!state.wrong.includes(i)) state.wrong.push(i);   // балл не снимается
    saveState();
    renderQuiz();
    say(random(data.elik.wrong) + " Подсказка: " + q.hint);
    setMood("support");
  }
}

function onHint() {
  const p = findPeople(state.current);
  say("Подсказка: " + p.quiz[state.pos[p.id]].hint);
}

function onNext() {
  state.pos[state.current] += 1;
  state.wrong = [];
  saveState();
  renderAll();
  $("question").focus();
}

function onReset() {
  state.pos[state.current] = 0;
  state.solved[state.current] = [];
  state.wrong = [];
  saveState();
  renderAll();
  $("question").focus();
}

/* ---------- Запуск ---------- */
async function init() {
  mountElik();
  try {
    const res = await fetch("data.json");
    if (!res.ok) throw new Error(res.status);
    data = await res.json();
  } catch (e) {
    $("greeting").textContent = "Ой! Данные не загрузились. Открой сайт через Live Server.";
    return;
  }
  loadState();
  renderPeoples();
  renderAll();
  $("hint-btn").addEventListener("click", onHint);
  $("next-btn").addEventListener("click", onNext);
  $("reset-btn").addEventListener("click", onReset);
}

document.addEventListener("DOMContentLoaded", init);
