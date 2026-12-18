import { grammarTopics } from "../../data/grammar.js";
import { irregularVerbs } from "../../data/irregular-verbs.js";
import { vocabularyList } from "../../data/vocabulary.js";
import { userState } from "../store.js";
import {
  attemptHistory, attemptList, escapeHtml, formatPercent, progressStats,
  referenceSeconds, sectionNames, writingNames, writingTypes
} from "./practice-log.js";

function errorWall() {
  const errors = userState.errorLog;
  return `<section class="card">
    <h3>Muro de Errores <span class="pill">${errors.length}</span></h3>
    <p class="muted">Feedback de Academia</p>
    ${errors.length ? `<ul class="diagnostic-list">${errors.map(error => `<li>${escapeHtml(error)}</li>`).join("")}</ul>`
      : "<p>Todavía no hay errores registrados.</p>"}
  </section>`;
}

function average(attempts) {
  return attempts.reduce((sum, attempt) => sum + attempt.score.percent, 0) / attempts.length;
}

function weeklyFocus(recent, counts) {
  if (!counts.essay) return "Practicar el Essay. Es obligatorio y todavía no figura en el registro.";
  const overTime = recent.filter(attempt => {
    const reference = referenceSeconds(attempt.section, attempt.part);
    return reference && attempt.timing !== "untimed" && attempt.durationSeconds > reference;
  });
  const overtimeSection = Object.keys(sectionNames).find(section =>
    overTime.filter(attempt => attempt.section === section).length >= 2);
  if (overtimeSection) return `Trabajar el ritmo en ${sectionNames[overtimeSection]}. Al menos dos intentos recientes superaron el tiempo de referencia.`;
  const areas = Object.entries(sectionNames).map(([section, title]) => {
    const scores = recent.filter(attempt => attempt.section === section && Number.isFinite(attempt.score?.percent));
    return { title, attempts: scores.length, percent: average(scores) };
  }).filter(area => area.attempts > 0).sort((a, b) => a.percent - b.percent);
  if (areas.length) {
    const area = areas[0];
    const sample = area.attempts === 1 ? "un intento puntuado" : `${area.attempts} intentos puntuados`;
    return `Revisar ${area.title}, con ${formatPercent(area.percent)} en ${sample} durante los últimos 30 días.`;
  }
  if (userState.errorLog.length) return "Revisar el Muro de Errores y comprobar las correcciones en una práctica puntuada.";
  return "Registrar una práctica puntuada para establecer un punto de partida.";
}

function summary(history, stats) {
  const since = new Date();
  since.setDate(since.getDate() - 29);
  const cutoff = `${since.getFullYear()}-${String(since.getMonth() + 1).padStart(2, "0")}-${String(since.getDate()).padStart(2, "0")}`;
  const recent = history.filter(attempt => attempt.date >= cutoff);
  const scores = recent.filter(attempt => Number.isFinite(attempt.score?.percent));
  return `<section class="card focus-card">
    <h3>Foco recomendado esta semana</h3>
    <p>${weeklyFocus(recent, stats.counts)}</p>
  </section>
  <div class="grid-2">
    <section class="card">
      <h3>Media de los últimos 30 días</h3>
      <p class="diagnostic-value">${scores.length ? formatPercent(average(scores)) : "Sin puntuaciones"}</p>
      <p class="muted">${scores.length ? `Media de ${scores.length} intentos puntuados.` : "La media se calcula al registrar un intento puntuado."}</p>
    </section>
    <section class="card">
      <h3>Progreso registrado</h3>
      <p><strong>${stats.mastered.length} / ${vocabularyList.length}</strong> palabras dominadas</p>
      <p><strong>${stats.totalWritings}</strong> writings realizados</p>
      <p><strong>${history.length}</strong> intentos en el historial</p>
    </section>
  </div>
  <section class="card">
    <h3>Historial reciente</h3>
    ${attemptList(history.slice(0, 10))}
  </section>
  ${errorWall()}`;
}

function writing(history, { counts }) {
  return `${counts.essay ? "" : `<section class="card focus-card">
    <h3>Essay pendiente</h3><p>El Essay es obligatorio en la Part 1.</p>
  </section>`}
  ${Object.entries(writingNames).map(([type, title]) => {
    const attempts = history.filter(attempt => writingTypes(attempt).includes(type));
    const previous = counts[type] - attempts.length;
    return `<section class="card">
      <div class="card-header"><h3>${title}</h3><span class="pill">${counts[type]} realizados</span></div>
      ${previous > 0 ? `<p class="muted">${previous} del contador anterior, sin ficha individual.</p>` : ""}
      ${attempts.length ? attemptList(attempts, false, false) : previous === 0 ? "<p>Pendiente de practicar.</p>" : ""}
    </section>`;
  }).join("")}`;
}

function notebook({ mastered }) {
  const verbs = Object.values(userState.irregularProgress);
  return `<section class="card">
    <div class="card-header"><h3>Vocabulario B2 dominado</h3><span class="pill">${mastered.length} / ${vocabularyList.length}</span></div>
    ${mastered.length ? `<ul class="diagnostic-list">${mastered.map(word =>
      `<li><strong>${escapeHtml(word.term ?? word.word)}</strong> · ${escapeHtml(word.meaning)}</li>`).join("")}</ul>`
      : "<p>Todavía no hay vocabulario marcado como dominado.</p>"}
  </section>
  ${errorWall()}
  <section class="card">
    <h3>Apuntes de gramática</h3>
    ${grammarTopics.map(topic => `<details class="grammar-detail"><summary>${escapeHtml(topic.title)}</summary>
      ${topic.summary ? `<p>${escapeHtml(topic.summary)}</p>` : ""}
      ${(topic.notes ?? []).map(note => `<p><strong>${escapeHtml(note.heading)}</strong> ${escapeHtml(note.rule)}</p>
        ${note.examples?.length ? `<ul class="diagnostic-list">${note.examples.map(example => `<li>${escapeHtml(example)}</li>`).join("")}</ul>` : ""}`).join("")}
    </details>`).join("")}
  </section>
  <section class="card">
    <h3>Verbos irregulares</h3>
    <p class="muted">${verbs.filter(verb => verb?.status === "mastered").length} / ${irregularVerbs.length} dominados ·
      ${verbs.filter(verb => verb?.status === "review").length} para repasar</p>
  </section>`;
}

export function renderProfessorTab(tab, container, stats) {
  const openNotes = Array.from(container.querySelectorAll(".grammar-detail"), item => item.open);
  const history = attemptHistory();
  if (tab === "writing") container.innerHTML = writing(history, stats);
  else if (tab === "cuaderno") container.innerHTML = notebook(stats);
  else container.innerHTML = summary(history, stats);
  container.querySelectorAll(".grammar-detail").forEach((item, index) => {
    item.open = Boolean(openNotes[index]);
  });
}
