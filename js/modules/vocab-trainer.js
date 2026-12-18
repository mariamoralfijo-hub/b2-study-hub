import { vocabularyList } from "../../data/vocabulary.js";
import { userState, updateProgress, isReadOnlyMode } from "../store.js";

const DAILY_LIMIT = 10;

// Estado local de filtros de la vista
let selectedType = "ALL";
let selectedUnit = "ALL";
let selectedTopic = "ALL";

export function renderVocabSection(container) {
  const now = Date.now();
  const readOnly = isReadOnlyMode();
  const vocabProgress = userState.vocabProgress || {};

  const dueWords = vocabularyList.filter(word => {
    const progress = vocabProgress[word.id];
    if (!progress) return true;
    return progress.nextReview <= now;
  });

  const todayBatch = dueWords.slice(0, DAILY_LIMIT);
  const masteredCount = Object.values(vocabProgress).filter(p => p.box >= 3).length;

  // Extraer opciones únicas dinámicamente de tu vocabulary.js
  const types = ["ALL", ...new Set(vocabularyList.map(w => w.type).filter(Boolean))];
  const units = ["ALL", ...new Set(vocabularyList.map(w => w.unit).filter(Boolean))];
  const topics = ["ALL", ...new Set(vocabularyList.map(w => w.topic).filter(Boolean))];

  // Aplicar filtros seleccionados a "Tu Diccionario B2"
  const filteredList = vocabularyList.filter(w => {
    const matchType = selectedType === "ALL" || w.type === selectedType;
    const matchUnit = selectedUnit === "ALL" || w.unit === selectedUnit;
    const matchTopic = selectedTopic === "ALL" || w.topic === selectedTopic;
    return matchType && matchUnit && matchTopic;
  });

  let html = `
    <div class="card">
      <div class="card-header">
        <h3>🎯 Reto Diario de Vocabulario</h3>
        <span class="pill">${dueWords.length} pendientes hoy · ${masteredCount}/${vocabularyList.length} dominadas</span>
      </div>
  `;

  if (todayBatch.length === 0) {
    html += `
      <div style="text-align:center; padding: 2rem 1rem;">
        <p style="font-size: 1.2rem; font-weight: bold; color: var(--success);">🎉 ¡Reto diario completado!</p>
        <p style="color: var(--text-muted); margin-top: 8px;">Has repasado todas las palabras pendientes de hoy. Mañana volverán a salir según tu nivel de retención.</p>
      </div>
    </div>`;
  } else {
    const current = todayBatch[0];
    const currentBox = vocabProgress[current.id]?.box || 1;

    html += `
      <div class="flashcard">
        <span class="pill">${current.type} · ${current.unit || "General"} · ${current.topic} (Nivel ${currentBox}/3)</span>
        <div class="flashcard-term">${current.term}</div>
        <p class="flashcard-example">"${current.example}"</p>
        
        <button id="btn-reveal" class="btn-primary">👁️ Ver significado</button>
        
        <div id="answer-area" class="hidden">
          <div class="flashcard-answer">${current.meaning}</div>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 10px;">
            ${readOnly ? "🔒 Modo solo lectura: puntuación desactivada." : "¿La sabías sin dudar?"}
          </p>
          <div class="btn-group">
            <button class="btn-action btn-fail" data-score="fail" ${readOnly ? "disabled style='opacity:0.4;cursor:not-allowed;'" : ""}>❌ No me la sé (Mañana)</button>
            <button class="btn-action btn-doubt" data-score="doubt" ${readOnly ? "disabled style='opacity:0.4;cursor:not-allowed;'" : ""}>⚠️ Con dudas (En 3 días)</button>
            <button class="btn-action btn-ok" data-score="ok" ${readOnly ? "disabled style='opacity:0.4;cursor:not-allowed;'" : ""}>✅ Me la sé (En 7 días)</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  // Diccionario filtrable por Tipo, Unit y Topic
  html += `
    <div class="card">
      <div class="card-header">
        <h4>📚 Tu Diccionario B2 (${filteredList.length} de ${vocabularyList.length})</h4>
        ${(selectedType !== "ALL" || selectedUnit !== "ALL" || selectedTopic !== "ALL")
          ? `<button id="reset-vocab-filters" style="border:none; background:var(--bg-body); padding:4px 10px; border-radius:6px; cursor:pointer; font-size:0.8rem; font-weight:600;">Limpiar filtros</button>`
          : ""}
      </div>

      <!-- Fila de filtros rápidos por Tipo -->
      <div style="margin-bottom: 10px;">
        <small style="color:var(--text-muted); font-weight:700; display:block; margin-bottom:5px;">Filtrar por tipo:</small>
        <div style="display:flex; gap:6px; flex-wrap:wrap;">
          ${types.map(t => `
            <button
              class="filter-chip ${selectedType === t ? "active" : ""}"
              data-filter-type="${t}"
              style="padding:5px 10px; border-radius:99px; border:1px solid var(--border-color); cursor:pointer; font-size:0.8rem; font-weight:600; background:${selectedType === t ? "var(--cambridge-navy)" : "white"}; color:${selectedType === t ? "white" : "var(--text-main)"};"
            >${t === "ALL" ? "Todos" : t}</button>
          `).join("")}
        </div>
      </div>

      <!-- Selectores por Unit y Topic -->
      <div class="grid-2" style="margin-bottom: 12px; gap: 8px;">
        <div>
          <label style="font-size:0.78rem; color:var(--text-muted); font-weight:700;">Tema del libro (Unit):</label>
          <select id="filter-unit" style="width:100%; padding:6px 8px; border-radius:8px; border:1px solid var(--border-color); background:white; margin-top:3px;">
            ${units.map(u => `<option value="${u}" ${selectedUnit === u ? "selected" : ""}>${u === "ALL" ? "Todas las Units" : u}</option>`).join("")}
          </select>
        </div>
        <div>
          <label style="font-size:0.78rem; color:var(--text-muted); font-weight:700;">Área temática (Topic):</label>
          <select id="filter-topic" style="width:100%; padding:6px 8px; border-radius:8px; border:1px solid var(--border-color); background:white; margin-top:3px;">
            ${topics.map(tp => `<option value="${tp}" ${selectedTopic === tp ? "selected" : ""}>${tp === "ALL" ? "Todos los Topics" : tp}</option>`).join("")}
          </select>
        </div>
      </div>

      <div style="margin-top: 10px;">
        ${filteredList.length === 0
          ? `<p style="color:var(--text-muted); text-align:center; padding:1rem;">No hay palabras con ese filtro todavía.</p>`
          : filteredList.map(w => {
              const box = vocabProgress[w.id]?.box || 0;
              const status = box >= 3 ? "✅ Dominada" : box > 0 ? "🔄 Repasando" : "🆕 Nueva";
              return `
                <div style="padding: 10px 0; border-bottom: 1px solid var(--border-color); display:flex; justify-content:space-between; align-items:flex-start; gap:10px;">
                  <div>
                    <strong>${w.term}</strong>
                    <span class="pill" style="margin-left:6px;">${w.type}</span>
                    ${w.unit ? `<span class="pill" style="background:var(--bg-body); color:var(--text-muted);">${w.unit}</span>` : ""}
                    ${w.topic ? `<span class="pill" style="background:var(--bg-body); color:var(--text-muted);">${w.topic}</span>` : ""}
                    <br>
                    <small style="display:block; margin-top:4px;">${w.meaning}</small>
                    ${w.example ? `<small style="color:var(--text-muted); font-style:italic;">"${w.example}"</small>` : ""}
                  </div>
                  <span class="pill" style="white-space:nowrap;">${status}</span>
                </div>
              `;
            }).join("")
        }
      </div>
    </div>
  `;

  container.innerHTML = html;

  // Eventos de filtros
  document.querySelectorAll("[data-filter-type]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      selectedType = e.currentTarget.dataset.filterType;
      renderVocabSection(container);
    });
  });

  const unitSelect = document.getElementById("filter-unit");
  if (unitSelect) {
    unitSelect.addEventListener("change", (e) => {
      selectedUnit = e.target.value;
      renderVocabSection(container);
    });
  }

  const topicSelect = document.getElementById("filter-topic");
  if (topicSelect) {
    topicSelect.addEventListener("change", (e) => {
      selectedTopic = e.target.value;
      renderVocabSection(container);
    });
  }

  const resetBtn = document.getElementById("reset-vocab-filters");
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      selectedType = "ALL";
      selectedUnit = "ALL";
      selectedTopic = "ALL";
      renderVocabSection(container);
    });
  }

  // Eventos de flashcard
  const btnReveal = document.getElementById("btn-reveal");
  if (btnReveal) {
    btnReveal.addEventListener("click", () => {
      btnReveal.classList.add("hidden");
      document.getElementById("answer-area").classList.remove("hidden");
    });

    document.querySelectorAll("[data-score]").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        if (readOnly) return;
        const result = e.currentTarget.dataset.score;
        const wordId = todayBatch[0].id;
        const dayMs = 24 * 60 * 60 * 1000;

        let newBox = 1;
        let nextTime = now + dayMs;

        if (result === "doubt") {
          newBox = 2;
          nextTime = now + (3 * dayMs);
        } else if (result === "ok") {
          newBox = 3;
          nextTime = now + (7 * dayMs);
        }

        const buttons = [...container.querySelectorAll("[data-score]")];
        buttons.forEach(button => { button.disabled = true; });
        await updateProgress(state => ({
          vocabProgress: { ...state.vocabProgress, [wordId]: { box: newBox, nextReview: nextTime } }
        }));
        buttons.forEach(button => { button.disabled = false; });
      });
    });
  }
}
