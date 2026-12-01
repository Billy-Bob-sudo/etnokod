"use strict";

const STORAGE_KEY = "elik-udmurtia-v1";
const $ = (id) => document.getElementById(id);

let data = null;
let state = { index: 0, score: 0, solved: 0, finished: false, wrong: [], answered: false };

/* ---------- localStorage ---------- */
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (saved && typeof saved.index === "number") state = { ...state, ...saved };
  } catch (e) { /* повреждённые данные игнорируем */ }
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* приватный режим */ }
}

/* ---------- Элик ---------- */
function mountElik() {
  const tpl = $("elik-tpl");
  document.querySelectorAll("[data-elik-slot]").forEach((slot) => {
    slot.appendChild(tpl.content.cloneNode(true));
  });
}

function setMood(mood) {
  document.querySelectorAll(".elik").forEach((el) => {
    el.dataset.mood = mood;
    // перезапуск анимации «радости»
    el.style.animation = "none"; el.getBoundingClientRect(); el.style.animation = "";
  });
}

const randomOf = (arr) => arr[Math.floor(Math.random() * arr.length)];
const say = (text) => { $("quiz-bubble").textContent = text; };

/* ---------- Данные ---------- */
async function loadData() {
  const res = await fetch("data.json");
  if (!res.ok) throw new Error("HTTP " + res.status);
  return res.json();
}

function renderContent() {
  $("people-name").textContent = data.people.name;
  $("learn-title").textContent = data.element.title;
  $("element-text").textContent = data.element.text;
  $("greeting-bubble").textContent = data.elik.greeting;
}

/* ---------- Прогресс ---------- */
function renderProgress() {
  const total = data.quiz.length;
  const percent = Math.round((state.solved / total) * 100);
  $("progress-bar").style.width = percent + "%";
  $("progress").setAttribute("aria-valuenow", percent);
  $("progress-text").textContent = percent + "%";
  $("score").textContent = state.score;
}

/* ---------- Квиз ---------- */
function renderQuestion() {
  const total = data.quiz.length;
  const box = $("options");
  box.innerHTML = "";

  if (state.finished) {
    $("question-count").textContent = "Квиз завершён";
    $("question-text").textContent = "Отличная работа!";
    const done = document.createElement("p");
    done.className = "finish";
    done.textContent = `Твой результат: ${state.score} из ${total} баллов.`;
    box.appendChild(done);
    $("hint-btn").hidden = true;
    $("next-btn").hidden = true;
    say(data.elik.finished);
    setMood("happy");
    return;
  }

  const q = data.quiz[state.index];
  $("question-count").textContent = `Вопрос ${state.index + 1} из ${total}`;
  $("question-text").textContent = q.question;
  $("hint-btn").hidden = false;
  $("next-btn").hidden = !state.answered;
  $("next-btn").textContent = state.index === total - 1 ? "Завершить" : "Дальше";

  q.options.forEach((text, i) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "option";
    btn.textContent = text;
    btn.dataset.index = i;

    if (state.answered && i === q.correct) {
      btn.classList.add("correct");
      btn.textContent = "✓ " + text;
    }
    if (state.wrong.includes(i)) {
      btn.classList.add("wrong");
      btn.textContent = "✗ " + text;
    }
    if (state.answered || state.wrong.includes(i)) btn.disabled = true;

    btn.addEventListener("click", () => onAnswer(i));
    box.appendChild(btn);
  });

  if (!state.answered && state.wrong.length === 0) {
    say(data.elik.quizIntro);
    setMood("neutral");
  }
}

function onAnswer(i) {
  const q = data.quiz[state.index];
  if (state.answered) return;

  if (i === q.correct) {
    state.answered = true;
    state.score += 1;   // балл только за верный ответ; за ошибки не снимается
    state.solved += 1;
    saveState();
    renderProgress();
    renderQuestion();
    say(randomOf(data.elik.correct) + " +1 балл");
    setMood("happy");
    $("next-btn").focus();
  } else {
    if (!state.wrong.includes(i)) state.wrong.push(i);
    saveState();
    renderQuestion();
    say(randomOf(data.elik.wrong) + " Подсказка: " + q.hint);
    setMood("support");
  }
}

function onHint() {
  const q = data.quiz[state.index];
  say("Подсказка: " + q.hint);
  setMood("neutral");
}

function onNext() {
  if (state.index >= data.quiz.length - 1) {
    state.finished = true;
  } else {
    state.index += 1;
  }
  state.answered = false;
  state.wrong = [];
  saveState();
  renderProgress();
  renderQuestion();
  $("question-text").focus();
}

function onReset() {
  state = { index: 0, score: 0, solved: 0, finished: false, wrong: [], answered: false };
  saveState();
  renderProgress();
  renderQuestion();
  $("question-text").focus();
}

/* ---------- Запуск ---------- */
async function init() {
  mountElik();
  loadState();
  try {
    data = await loadData();
  } catch (err) {
    $("learn-title").textContent = "Не удалось загрузить данные";
    $("element-text").textContent =
      "Откройте страницу через локальный сервер (например, Live Server), чтобы файл data.json загрузился.";
    $("greeting-bubble").textContent = "Ой! Что-то пошло не так.";
    return;
  }
  // защита от устаревшего состояния, если вопросов стало меньше
  if (state.index >= data.quiz.length) state.index = data.quiz.length - 1;

  renderContent();
  renderProgress();
  renderQuestion();

  $("hint-btn").addEventListener("click", onHint);
  $("next-btn").addEventListener("click", onNext);
  $("reset-btn").addEventListener("click", onReset);
}

document.addEventListener("DOMContentLoaded", init);