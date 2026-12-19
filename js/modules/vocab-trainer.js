import { vocabularyKey, vocabularyList } from "../../data/vocabulary.js";
import { addPersonalWord, isReadOnlyMode, personalVocabulary, personalVocabularyStatus, updateProgress, userState } from "../store.js";
import { escapeHtml } from "./practice-log.js";

const pageSize = 40;
const collator = new Intl.Collator("en", { sensitivity: "base" });
const formTypes = ["Noun", "Verb", "Adjective", "Adverb", "Phrasal Verb", "Collocation", "Phrase", "Noun Phrase", "Verb Phrase", "Verb pattern", "Preposition", "Word Formation"];
const day = 86400000;
const ratings = { fail: [1, 1], doubt: [2, 3], ok: [3, 7] };

function options(values, defaultLabel = "") {
  return `${defaultLabel ? `<option value="">${defaultLabel}</option>` : ""}${values.map(value =>
    `<option value="${escapeHtml(value)}">${escapeHtml(value)}</option>`).join("")}`;
}

function renderLayout(container) {
  container.innerHTML = `
    <details class="card vocab-add" id="vocab-add">
      <summary>＋ Añadir palabra</summary>
      <form class="practice-form" id="vocab-add-form">
        <p class="muted" id="vocab-access-message" role="status"></p>
        <div class="grid-2">
          <label>Palabra o expresión en inglés <input name="term" lang="en" maxlength="100" required></label>
          <label>Significado en español <input name="meaning" maxlength="240" required></label>
          <label>Tipo
            <select name="type" required>${options(formTypes)}</select>
          </label>
          <label>Tema <input name="topic" list="vocab-topics" maxlength="80" required placeholder="Ej. Education">
            <datalist id="vocab-topics"></datalist>
          </label>
        </div>
        <label>Ejemplo en inglés (opcional) <textarea name="example" lang="en" maxlength="300" rows="2"></textarea></label>
        <button type="submit" class="btn-primary">Guardar palabra</button>
        <p class="form-feedback" id="vocab-form-feedback" role="status"></p>
      </form>
    </details>
    <section class="card" id="vocab-review"></section>
    <section class="card">
      <h3>Tu diccionario B2</h3>
      <div class="practice-form vocab-filters">
        <label>Buscar palabra o traducción <input type="search" id="vocab-search"></label>
        <div class="grid-2">
          <label>Tipo <select id="filter-type"></select></label>
          <label>Tema <select id="filter-topic"></select></label>
        </div>
      </div>
      <p class="muted" id="vocab-result-count" role="status"></p>
      <ul class="attempt-list" id="vocab-results"></ul>
      <button type="button" class="btn-secondary" id="vocab-more" hidden>Mostrar más palabras</button>
    </section>`;

  const form = container.querySelector("#vocab-add-form");
  const save = form.querySelector('[type="submit"]');
  const feedback = form.querySelector("#vocab-form-feedback");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (save.disabled) return;
    const data = Object.fromEntries(new FormData(form));
    const knownTopic = [...form.querySelectorAll("datalist option")]
      .find(option => vocabularyKey(option.value) === vocabularyKey(data.topic));
    if (knownTopic) data.topic = knownTopic.value;
    save.dataset.saving = "true";
    save.disabled = true;
    feedback.textContent = "Guardando…";
    try {
      await addPersonalWord(data);
      form.reset();
      feedback.textContent = "Palabra guardada. Ya está en tu diccionario y en la cola de repaso.";
    } catch (error) {
      feedback.textContent = error.code === "permission-denied"
        ? "Firebase no permite guardar esta palabra. Revisa las reglas publicadas."
        : error.code ? "No se pudo guardar. Comprueba la conexión e inténtalo de nuevo." : error.message;
    } finally {
      delete save.dataset.saving;
      save.disabled = isReadOnlyMode() || personalVocabularyStatus !== "ready";
    }
  });

  const search = container.querySelector("#vocab-search");
  const type = container.querySelector("#filter-type");
  const topic = container.querySelector("#filter-topic");
  const more = container.querySelector("#vocab-more");
  for (const [field, event] of [[search, "input"], [type, "change"], [topic, "change"]]) {
    field.addEventListener(event, () => {
      delete more.dataset.count;
      renderDictionary(container);
    });
  }
  more.addEventListener("click", () => {
    more.dataset.count = Number(more.dataset.count ?? pageSize) + pageSize;
    renderDictionary(container);
  });
}

function renderReview(container, words) {
  const now = Date.now();
  const due = words.filter(word => {
    const progress = userState.vocabProgress[word.id];
    return !progress || progress.nextReview <= now;
  });
  const current = due[0];
  const mastered = words.filter(word => userState.vocabProgress[word.id]?.box >= 3).length;
  const panel = container.querySelector("#vocab-review");
  panel.innerHTML = `
    <div class="card-header">
      <h3>Repaso de vocabulario</h3>
      <span class="pill">${due.length} pendientes · ${mastered}/${words.length} dominadas</span>
    </div>
    ${current ? `<div class="flashcard">
      <span class="pill">${escapeHtml(current.type)} · ${escapeHtml(current.topic)}</span>
      <div class="flashcard-term" lang="en">${escapeHtml(current.term)}</div>
      ${current.example ? `<p class="flashcard-example" lang="en">${escapeHtml(current.example)}</p>` : ""}
      <button id="btn-reveal" class="btn-primary" type="button">Ver significado</button>
      <div id="answer-area" hidden>
        <div class="flashcard-answer">${escapeHtml(current.meaning)}</div>
        <div class="btn-group">
          <button type="button" class="btn-action btn-fail" data-score="fail">No me la sé</button>
          <button type="button" class="btn-action btn-doubt" data-score="doubt">Con dudas</button>
          <button type="button" class="btn-action btn-ok" data-score="ok">Me la sé</button>
        </div>
      </div>
    </div>` : '<p class="muted">Has repasado todas las fichas pendientes.</p>'}`;

  if (!current) return;
  panel.querySelector("#btn-reveal").addEventListener("click", event => {
    event.currentTarget.hidden = true;
    panel.querySelector("#answer-area").hidden = false;
  });
  const buttons = [...panel.querySelectorAll("[data-score]")];
  buttons.forEach(button => button.addEventListener("click", async () => {
    const [box, interval] = ratings[button.dataset.score];
    buttons.forEach(item => { item.disabled = true; });
    await updateProgress(state => ({
      vocabProgress: { ...state.vocabProgress, [current.id]: { box, nextReview: Date.now() + interval * day } }
    }));
    buttons.forEach(item => { item.disabled = false; });
  }));
}

function renderDictionary(container) {
  const query = vocabularyKey(container.querySelector("#vocab-search").value);
  const type = container.querySelector("#filter-type").value;
  const topic = container.querySelector("#filter-topic").value;
  const more = container.querySelector("#vocab-more");
  const limit = Number(more.dataset.count ?? pageSize);
  const words = [...personalVocabulary, ...vocabularyList].filter(word =>
    (!type || word.type === type) && (!topic || word.topic === topic) &&
    (!query || [word.term, word.meaning].some(value => vocabularyKey(value).includes(query))));
  container.querySelector("#vocab-result-count").textContent = words.length
    ? `Mostrando ${Math.min(limit, words.length)} de ${words.length} palabras`
    : "No se han encontrado palabras.";
  container.querySelector("#vocab-results").innerHTML = words.slice(0, limit).map(word => {
    const box = userState.vocabProgress[word.id]?.box || 0;
    const status = box >= 3 ? "Dominada" : box ? "Repasando" : "Nueva";
    const source = word.id.startsWith("personal-") ? "Personal" : word.source;
    return `<li class="attempt-row">
      <div class="attempt-heading">
        <div>
          <strong lang="en">${escapeHtml(word.term)}</strong>
          <p class="muted">${[word.type, word.topic, source].filter(Boolean).map(escapeHtml).join(" · ")}</p>
        </div>
        <span class="pill">${status}</span>
      </div>
      <p>${escapeHtml(word.meaning)}</p>
      ${word.example ? `<p class="muted" lang="en">${escapeHtml(word.example)}</p>` : ""}
    </li>`;
  }).join("");
  more.hidden = limit >= words.length;
}

function updateOptions(select, html) {
  if (select.dataset.options === html) return;
  const selected = select.value;
  select.innerHTML = html;
  select.dataset.options = html;
  if ([...select.options].some(option => option.value === selected)) select.value = selected;
}

export function renderVocabSection(container) {
  if (!container.querySelector("#vocab-add-form")) renderLayout(container);
  const words = [...personalVocabulary, ...vocabularyList];
  const types = [...new Set(words.map(word => word.type).filter(Boolean))].sort(collator.compare);
  const topics = [...new Set(words.map(word => word.topic).filter(Boolean))].sort(collator.compare);
  updateOptions(container.querySelector("#filter-type"), options(types, "Todos los tipos"));
  updateOptions(container.querySelector("#filter-topic"), options(topics, "Todos los temas"));
  container.querySelector("#vocab-topics").innerHTML = options(topics);
  const save = container.querySelector("#vocab-add-form [type=submit]");
  save.disabled = Boolean(save.dataset.saving) || isReadOnlyMode() || personalVocabularyStatus !== "ready";
  container.querySelector("#vocab-access-message").textContent = personalVocabularyStatus === "error"
    ? "No se pudo conectar con el vocabulario personal. Comprueba que se han publicado las reglas nuevas."
    : personalVocabularyStatus === "loading" ? "Conectando con tu vocabulario personal…" : "";
  renderReview(container, words);
  renderDictionary(container);
}
