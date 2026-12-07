import { vocabularyList } from "../../data/vocabulary.js";
import { userState, saveStateToCloud } from "../store.js";

const DAILY_LIMIT = 10; // Palabras diarias a repasar

export function renderVocabSection(container) {
  const now = Date.now();

  // Filtrar palabras que toca repasar hoy (nuevas o fecha cumplida)
  const dueWords = vocabularyList.filter(word => {
    const progress = userState.vocabProgress[word.id];
    if (!progress) return true; // Nunca vista
    return progress.nextReview <= now;
  });

  const todayBatch = dueWords.slice(0, DAILY_LIMIT);
  const masteredCount = Object.values(userState.vocabProgress).filter(p => p.box >= 3).length;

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
    const currentBox = userState.vocabProgress[current.id]?.box || 1;

    html += `
      <div class="flashcard">
        <span class="pill">${current.type} · ${current.topic} (Nivel ${currentBox}/3)</span>
        <div class="flashcard-term">${current.term}</div>
        <p class="flashcard-example">"${current.example}"</p>
        
        <button id="btn-reveal" class="btn-primary">👁️ Ver significado</button>
        
        <div id="answer-area" class="hidden">
          <div class="flashcard-answer">${current.meaning}</div>
          <p style="font-size: 0.85rem; color: var(--text-muted); margin-bottom: 10px;">¿La sabías sin dudar?</p>
          <div class="btn-group">
            <button class="btn-action btn-fail" data-score="fail">❌ No me la sé (Mañana)</button>
            <button class="btn-action btn-doubt" data-score="doubt">⚠️ Con dudas (En 3 días)</button>
            <button class="btn-action btn-ok" data-score="ok">✅ Me la sé (En 7 días)</button>
          </div>
        </div>
      </div>
    </div>`;
  }

  // Lista completa con estado actual
  html += `
    <div class="card">
      <h4>📚 Tu Diccionario B2 (${vocabularyList.length} términos)</h4>
      <div style="margin-top: 10px;">
        ${vocabularyList.map(w => {
          const box = userState.vocabProgress[w.id]?.box || 0;
          const status = box >= 3 ? "✅ Dominada" : box > 0 ? "🔄 Repasando" : "🆕 Nueva";
          return `
            <div style="padding: 8px 0; border-bottom: 1px solid var(--border-color); display:flex; justify-content:space-between; align-items:center;">
              <div>
                <strong>${w.term}</strong> <small style="color:var(--text-muted);">(${w.type})</small><br>
                <small>${w.meaning}</small>
              </div>
              <span class="pill">${status}</span>
            </div>
          `;
        }).join("")}
      </div>
    </div>
  `;

  container.innerHTML = html;

  // Eventos interactivos
  const btnReveal = document.getElementById("btn-reveal");
  if (btnReveal) {
    btnReveal.addEventListener("click", () => {
      btnReveal.classList.add("hidden");
      document.getElementById("answer-area").classList.remove("hidden");
    });

    document.querySelectorAll("[data-score]").forEach(btn => {
      btn.addEventListener("click", async (e) => {
        const result = e.target.dataset.score;
        const wordId = todayBatch[0].id;
        const dayMs = 24 * 60 * 60 * 1000;

        let newBox = 1;
        let nextTime = now + dayMs; // 1 día

        if (result === "doubt") {
          newBox = 2;
          nextTime = now + (3 * dayMs);
        } else if (result === "ok") {
          newBox = 3;
          nextTime = now + (7 * dayMs);
        }

        userState.vocabProgress[wordId] = { box: newBox, nextReview: nextTime };
        await saveStateToCloud();
        renderVocabSection(container);
      });
    });
  }
}