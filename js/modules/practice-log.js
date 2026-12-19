import { examData } from "../../data/exam-format.js";
import { writingTemplates } from "../../data/writing-templates.js";
import { vocabularyList } from "../../data/vocabulary.js";
import { personalVocabulary, userState, updateProgress } from "../store.js";

export const sectionNames = {
  reading: "Reading & Use of English",
  writing: "Writing",
  listening: "Listening",
  speaking: "Speaking"
};
const references = { reading: 75, writing: 80, listening: 40, speaking: 14 };
const writingNames = Object.fromEntries(writingTemplates.map(({ id, name }) => [id, name.split(": ")[1]]));
const feelings = ["Cómodo", "Ajustado de tiempo", "Me costó"];
const writingTags = ["Registro", "Extensión", "Conectar ideas", "Pendiente de revisión"];

export function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

export function referenceSeconds(section, part) {
  if (part === "full") return references[section] * 60;
  return section === "writing" && Object.hasOwn(writingNames, part) ? 40 * 60 : null;
}

function partsFor(section) {
  if (section === "writing") return { full: "Bloque completo", ...writingNames };
  return {
    full: "Bloque completo",
    ...(section === "reading" ? { uoe: "Use of English" } : {}),
    ...Object.fromEntries(examData[section].parts.map((part, index) => [`part-${index + 1}`, part.name]))
  };
}

export function writingTypes(attempt) {
  if (attempt?.section !== "writing") return [];
  return attempt.part === "full" ? ["essay", attempt.secondWriting] : [attempt.part];
}

export function progressStats() {
  const vocabulary = [...vocabularyList, ...personalVocabulary];
  const mastered = vocabulary.filter(word => userState.vocabProgress[word.id]?.box >= 3);
  const counts = Object.fromEntries(Object.keys(writingNames).map(type => [
    type, Math.max(0, Number(userState.writingsCount[type]) || 0)
  ]));
  for (const attempt of userState.attempts) {
    for (const type of writingTypes(attempt)) {
      if (Object.hasOwn(counts, type)) counts[type]++;
    }
  }
  return { mastered, vocabularyTotal: vocabulary.length, counts, totalWritings: Object.values(counts).reduce((sum, count) => sum + count, 0) };
}

export function attemptHistory() {
  return [...userState.attempts].filter(attempt => attempt && Object.hasOwn(sectionNames, attempt.section))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)) || (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

export function formatDuration(seconds) {
  const time = Math.max(0, seconds);
  return `${Math.floor(time / 60)}:${String(time % 60).padStart(2, "0")}`;
}

export function formatPercent(value) {
  return new Intl.NumberFormat("es", { maximumFractionDigits: 1 }).format(value) + " %";
}

function dateLabel(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.split("-").reverse().join("/") : "";
}

function practiceUrl(value) {
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function linkForComparison(value) {
  const url = practiceUrl(value);
  if (!url) return null;
  for (const key of [...url.searchParams.keys()]) {
    const lower = key.toLowerCase();
    if (lower.startsWith("utm_") || ["fbclid", "gclid"].includes(lower)) {
      url.searchParams.delete(key);
    }
  }
  url.searchParams.sort();
  return url.href;
}

function attemptTitle(attempt) {
  const title = partsFor(attempt.section)[attempt.part];
  return attempt.section === "writing" && attempt.part === "full"
    ? `${title} · Essay y ${writingNames[attempt.secondWriting] ?? "Part 2"}`
    : title ?? "Práctica";
}

export function attemptList(attempts, editable = false, showSection = true) {
  if (!attempts.length) return '<p class="muted">Todavía no hay intentos en este historial.</p>';
  return `<ul class="attempt-list">${attempts.map(attempt => {
    const percentage = attempt.score?.percent;
    const source = practiceUrl(attempt.sourceUrl);
    const duration = attempt.durationSeconds;
    const reference = referenceSeconds(attempt.section, attempt.part);
    const delta = Number.isInteger(duration) && reference && attempt.timing !== "untimed" ? duration - reference : null;
    const comparison = delta === null ? "" : delta > 0
      ? ` · ${formatDuration(delta)} por encima`
      : delta < 0 ? ` · ${formatDuration(-delta)} de margen` : " · justo en el límite";
    const timing = { timer: "Cronómetro", manual: "Cronometrado (manual)", untimed: "Sin cronometrar" }[attempt.timing];
    return `<li class="attempt-row">
      <div class="attempt-heading">
        <div>
          <strong>${showSection ? `${sectionNames[attempt.section]} · ` : ""}${escapeHtml(attemptTitle(attempt))}</strong>
          <p class="muted">${dateLabel(attempt.date)}</p>
        </div>
        <span class="pill">${Number.isFinite(percentage) ? formatPercent(percentage) : "Sin nota"}</span>
      </div>
      <p>${timing ?? "Tiempo sin registrar"}${Number.isInteger(duration) ? ` · ${formatDuration(duration)}` : ""}${reference ? ` · Referencia ${reference / 60} min` : ""}${comparison}</p>
      ${attempt.score?.mode === "ratio" ? `<p class="muted">${escapeHtml(attempt.score.value)} / ${escapeHtml(attempt.score.total)} puntos o aciertos</p>` : ""}
      ${[attempt.feeling, attempt.writingTag].filter(Boolean).map(tag => `<span class="pill attempt-tag">${escapeHtml(tag)}</span>`).join("")}
      ${source ? `<p><a href="${escapeHtml(source.href)}" target="_blank" rel="noopener noreferrer">Abrir ejercicio · ${escapeHtml(source.hostname)}</a></p>` : ""}
      ${attempt.note ? `<p class="attempt-note">${escapeHtml(attempt.note)}</p>` : ""}
      ${editable ? `<div class="attempt-actions">
        <button type="button" class="sub-btn" data-edit-attempt="${escapeHtml(attempt.id)}">Editar</button>
        <button type="button" class="sub-btn" data-delete-attempt="${escapeHtml(attempt.id)}">Borrar</button>
      </div>` : ""}
    </li>`;
  }).join("")}</ul>`;
}

function options(values) {
  return values.map(value => `<option>${escapeHtml(value)}</option>`).join("");
}

function localDate() {
  const date = new Date();
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

export function renderPracticeForm(section) {
  const writing = section === "writing";
  return `<section class="card">
    <h3 id="practice-title">Registrar ${writing ? "un writing" : "una práctica"}</h3>
    <form class="practice-form" id="practice-form" aria-labelledby="practice-title">
      <div class="grid-2">
        <label>Bloque o parte
          <select name="part">${Object.entries(partsFor(section)).map(([id, name]) =>
            `<option value="${id}" ${id === "essay" ? "selected" : ""}>${escapeHtml(name)}</option>`).join("")}
          </select>
        </label>
        <label>Fecha del intento <input type="date" name="date" value="${localDate()}" max="${localDate()}" required></label>
        ${writing ? `<label id="writing-second" hidden>Texto de la Part 2
          <select name="secondWriting">${Object.entries(writingNames).filter(([id]) => id !== "essay")
            .map(([id, label]) => `<option value="${id}">${label}</option>`).join("")}</select>
        </label>` : ""}
        <label>Formato de puntuación
          <select name="scoreMode">
            ${writing ? '<option value="none">Sin evaluar</option>' : ""}
            <option value="ratio">Aciertos o puntos sobre el total</option>
            <option value="percent">Porcentaje directo</option>
          </select>
        </label>
        <div class="numeric-fields grid-2" id="score-fields">
          <label><span id="score-label">Aciertos o puntos</span><input type="number" name="score" min="0" max="10000" step="any"></label>
          <label id="score-total">Total <input type="number" name="total" min="0.01" max="10000" step="any"></label>
        </div>
        <label>Medición del tiempo
          <select name="timing">
            <option value="untimed">Sin cronometrar</option>
            <option value="manual">Cronometrado (entrada manual)</option>
            <option value="timer" disabled>Cronómetro de esta sección</option>
          </select>
        </label>
        <div class="numeric-fields grid-2">
          <label>Minutos <input type="number" name="minutes" min="0" max="1440" step="1" placeholder="0"></label>
          <label>Segundos <input type="number" name="seconds" min="0" max="59" step="1" placeholder="0"></label>
        </div>
      </div>
      <div class="practice-timing">
        <button class="btn-secondary" type="button" id="capture-time">Capturar tiempo del cronómetro</button>
        <p id="practice-reference" class="muted"></p>
      </div>
      <div class="grid-2">
        <label>Sensación <select name="feeling"><option value="">Sin etiqueta</option>${options(feelings)}</select></label>
        ${writing ? `<label>Aspecto a revisar <select name="writingTag"><option value="">Sin etiqueta</option>${options(writingTags)}</select></label>` : ""}
      </div>
      <label>Enlace del ejercicio (opcional)
        <input type="url" name="sourceUrl" maxlength="1024" placeholder="https://…" aria-describedby="practice-source-status">
      </label>
      <p class="muted" id="practice-source-status" role="status" hidden></p>
      <label>Nota breve (opcional) <textarea name="note" rows="2" maxlength="360"></textarea></label>
      <p class="form-feedback" id="practice-feedback" role="status"></p>
      <div class="attempt-actions">
        <button class="btn-primary" type="submit">Guardar intento</button>
        <button class="btn-secondary" type="button" id="cancel-attempt" hidden>Cancelar edición</button>
      </div>
    </form>
  </section>
  <section class="card">
    <h3>Historial de ${sectionNames[section]}</h3>
    <div id="practice-history"></div>
  </section>`;
}

export function refreshPracticeHistory(section, container) {
  const history = container.querySelector("#practice-history");
  if (history) history.innerHTML = attemptList(attemptHistory().filter(attempt => attempt.section === section), true, false);
  const counts = container.querySelector("#writing-counts");
  if (counts) counts.innerHTML = Object.entries(progressStats().counts).map(([type, count]) =>
    `<div class="counter-box"><span>${writingNames[type]}</span><strong>${count}</strong></div>`).join("");
}

export function bindPracticeForm(section, container, captureTime) {
  const form = container.querySelector("#practice-form");
  const fields = form.elements;
  const feedback = form.querySelector("#practice-feedback");
  const cancel = form.querySelector("#cancel-attempt");
  const timerOption = fields.timing.querySelector('[value="timer"]');
  let editing;
  let saving = false;

  function updateSourceNotice() {
    const notice = form.querySelector("#practice-source-status");
    const link = linkForComparison(fields.sourceUrl.value.trim());
    const previous = link ? attemptHistory().filter(attempt =>
      attempt.id !== editing?.id && linkForComparison(attempt.sourceUrl) === link) : [];
    notice.hidden = previous.length === 0;
    notice.textContent = previous.length
      ? `Ya usaste este enlace ${previous.length === 1 ? "una vez" : `${previous.length} veces`}. Último intento: ${dateLabel(previous[0].date)} · ${sectionNames[previous[0].section]}.`
      : "";
  }

  function updateFields() {
    updateSourceNotice();
    const mode = fields.scoreMode.value;
    form.querySelector("#score-fields").hidden = mode === "none";
    form.querySelector("#score-total").hidden = mode !== "ratio";
    form.querySelector("#score-label").textContent = mode === "percent" ? "Porcentaje (%)" : "Aciertos o puntos";
    fields.score.required = mode !== "none";
    fields.score.disabled = mode === "none";
    fields.score.max = mode === "percent" ? 100 : 10000;
    fields.total.required = mode === "ratio";
    fields.total.disabled = mode !== "ratio";
    if (section === "writing") form.querySelector("#writing-second").hidden = fields.part.value !== "full";
    const reference = referenceSeconds(section, fields.part.value);
    form.querySelector("#practice-reference").textContent = reference
      ? `Referencia ${reference / 60} min${section === "writing" && fields.part.value !== "full" ? " por texto (orientativa)" : ""}.`
      : `Referencia del bloque completo ${references[section]} min. Esta parte no tiene límite independiente en el registro.`;
  }

  function showDuration(duration) {
    fields.minutes.value = duration === null ? "" : Math.floor(duration / 60);
    fields.seconds.value = duration === null ? "" : duration % 60;
  }

  function reset() {
    editing = undefined;
    form.reset();
    fields.date.max = localDate();
    fields.date.value = fields.date.max;
    timerOption.disabled = true;
    cancel.hidden = true;
    form.closest("section").querySelector("h3").textContent = section === "writing" ? "Registrar un writing" : "Registrar una práctica";
    updateFields();
  }

  form.addEventListener("change", updateFields);
  fields.sourceUrl.addEventListener("input", updateSourceNotice);
  for (const field of [fields.minutes, fields.seconds]) {
    field.addEventListener("input", () => {
      if (fields.timing.value === "timer") fields.timing.value = "manual";
      timerOption.disabled = true;
    });
  }

  form.querySelector("#capture-time").addEventListener("click", () => {
    const duration = captureTime();
    if (!duration) {
      feedback.textContent = "Inicia el cronómetro antes de capturar el tiempo.";
      return;
    }
    showDuration(duration);
    timerOption.disabled = false;
    fields.timing.value = "timer";
    feedback.textContent = `Tiempo capturado: ${formatDuration(duration)}.`;
  });

  cancel.addEventListener("click", () => {
    reset();
    feedback.textContent = "";
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (saving) return;
    const mode = fields.scoreMode.value;
    const value = Number(fields.score.value);
    const total = mode === "ratio" ? Number(fields.total.value) : 100;
    if (mode === "ratio" && value > total) {
      feedback.textContent = "La puntuación no puede superar el total.";
      return;
    }
    const duration = fields.minutes.value || fields.seconds.value
      ? Number(fields.minutes.value) * 60 + Number(fields.seconds.value) : null;
    if (fields.timing.value !== "untimed" && !duration) {
      feedback.textContent = "Introduce un tiempo mayor que cero o selecciona «Sin cronometrar».";
      return;
    }

    const source = fields.sourceUrl.value.trim();
    const url = source ? practiceUrl(source) : null;
    if (source && (!url || url.href.length > 1024)) {
      feedback.textContent = "Pega un enlace web válido que empiece por https:// o http://.";
      return;
    }

    const record = {
      id: editing?.id ?? crypto.randomUUID(),
      createdAt: editing?.createdAt ?? Date.now(),
      section,
      part: fields.part.value,
      date: fields.date.value,
      score: mode === "none" ? null : { mode, value, total, percent: value / total * 100 },
      timing: fields.timing.value,
      durationSeconds: duration,
      feeling: fields.feeling.value,
      writingTag: fields.writingTag?.value ?? "",
      secondWriting: section === "writing" && fields.part.value === "full" ? fields.secondWriting.value : null,
      sourceUrl: url?.href ?? "",
      note: fields.note.value.trim()
    };

    saving = true;
    const submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    feedback.textContent = "Guardando…";
    const replace = Boolean(editing);
    const saved = await updateProgress(state => {
      const remaining = state.attempts.filter(attempt => attempt?.id !== record.id);
      if (replace && remaining.length === state.attempts.length) throw new Error("Intento borrado");
      if (remaining.length >= 500) throw new Error("El historial ha alcanzado su límite.");
      return { attempts: [...remaining, record] };
    });
    saving = false;
    submit.disabled = false;
    if (saved) reset();
    feedback.textContent = saved ? "Intento guardado." : "No se guardó el intento. Comprueba la conexión o el historial.";
  });

  container.querySelector("#practice-history").addEventListener("click", async event => {
    const button = event.target.closest("button");
    const id = button?.dataset.editAttempt ?? button?.dataset.deleteAttempt;
    if (!id || saving) return;
    const attempt = userState.attempts.find(record => record?.id === id && record.section === section);
    if (!attempt) return;
    if (button.dataset.deleteAttempt) {
      if (!confirm("¿Borrar este intento del historial?")) return;
      button.disabled = true;
      const saved = await updateProgress(state => ({ attempts: state.attempts.filter(record => record?.id !== id) }));
      button.disabled = false;
      if (saved && editing?.id === id) reset();
      feedback.textContent = saved ? "Intento borrado." : "No se pudo borrar el intento.";
      return;
    }
    editing = attempt;
    fields.part.value = attempt.part;
    fields.date.value = attempt.date;
    fields.scoreMode.value = attempt.score?.mode ?? "none";
    fields.score.value = attempt.score?.value ?? "";
    fields.total.value = attempt.score?.total ?? "";
    timerOption.disabled = attempt.timing !== "timer";
    fields.timing.value = attempt.timing;
    fields.feeling.value = attempt.feeling;
    fields.note.value = attempt.note;
    fields.sourceUrl.value = attempt.sourceUrl ?? "";
    if (section === "writing") {
      fields.secondWriting.value = attempt.secondWriting ?? "review";
      fields.writingTag.value = attempt.writingTag;
    }
    showDuration(attempt.durationSeconds);
    cancel.hidden = false;
    feedback.textContent = "";
    form.closest("section").querySelector("h3").textContent = "Editar intento";
    updateFields();
    fields.part.focus();
  });

  updateFields();
  refreshPracticeHistory(section, container);
}

export { writingNames };
