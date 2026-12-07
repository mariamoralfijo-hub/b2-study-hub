import { initCloudSync, setSyncKey, userState, isReadOnlyMode } from "./store.js";
import { renderVocabSection } from "./modules/vocab-trainer.js";
import { renderGrammarSection } from "./modules/grammar-view.js";
import { renderExamTab, renderProfessorSummary } from "./modules/exam-tracker.js";
import { renderIrregularSection } from "./modules/irregular-trainer.js";
import { vocabularyList } from "../data/vocabulary.js";

let activeTab = "cuaderno";
let activeSubTab = "vocab"; // vocab | grammar

const contentEl = document.getElementById("app-content");

function updateGlobalStats() {
  const mastered = Object.values(userState.vocabProgress || {}).filter(p => p.box >= 3).length;
  const totalWritings = Object.values(userState.writingsCount || {}).reduce((a, b) => a + b, 0);
  document.getElementById("global-stats").textContent = `${mastered} palabras dominadas · ${totalWritings} writings`;

  // Cálculo aproximado de progreso global hacia el examen
  const vocabRatio = vocabularyList.length > 0 ? (mastered / vocabularyList.length) * 50 : 0;
  const writingRatio = Math.min((totalWritings / 20) * 50, 50); // Meta: 20 writings en 6 meses
  document.getElementById("global-progress").style.width = `${Math.max(5, vocabRatio + writingRatio)}%`;
}

function renderCurrentView() {
  if (isReadOnlyMode()) {
    renderProfessorSummary(contentEl);
    return;
  }

  updateGlobalStats();

  if (activeTab === "cuaderno") {
    contentEl.innerHTML = `
      <div class="sub-nav">
        <button class="sub-btn ${activeSubTab === "vocab" ? "active" : ""}" id="sub-vocab">🧠 Vocabulary Trainer</button>
        <button class="sub-btn ${activeSubTab === "grammar" ? "active" : ""}" id="sub-grammar">📘 Grammar & Errores</button>
      </div>
      <div id="cuaderno-body"></div>
    `;

    document.getElementById("sub-vocab").addEventListener("click", () => {
      activeSubTab = "vocab";
      renderCurrentView();
    });
    document.getElementById("sub-grammar").addEventListener("click", () => {
      activeSubTab = "grammar";
      renderCurrentView();
    });

    const body = document.getElementById("cuaderno-body");
    if (activeSubTab === "vocab") renderVocabSection(body);
    else renderGrammarSection(body);
  } else if (activeTab === "irregular") {
    renderIrregularSection(contentEl);
  } else {
    renderExamTab(activeTab, contentEl);
  }
}

// Eventos de navegación principal
document.querySelectorAll(".nav-btn").forEach(btn => {
  btn.addEventListener("click", (e) => {
    document.querySelectorAll(".nav-btn").forEach(b => b.classList.remove("active"));
    e.currentTarget.classList.add("active");
    activeTab = e.currentTarget.dataset.tab;
    renderCurrentView();
  });
});

// Guardar clave de sincronización inicial
document.getElementById("save-sync-key").addEventListener("click", () => {
  const val = document.getElementById("sync-key-input").value;
  if (val.trim().length >= 4) {
    document.getElementById("pin-modal").classList.add("hidden");
    setSyncKey(val);
  }
});

// Arrancar app y suscribirse a cambios en tiempo real de Firebase
renderCurrentView();
initCloudSync(() => {
  renderCurrentView();
});
