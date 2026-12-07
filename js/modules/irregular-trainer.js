import { irregularVerbs } from "../../data/irregular-verbs.js";
import { userState, saveStateToCloud, isReadOnlyMode } from "../store.js";

const LOCAL_KEY = "b2_irregular_verbs_progress_v1";

let filterMode = "all"; // "all" | "review" | "mastered"
let currentIndex = 0;
let isRevealed = false;

function getProgressMap() {
  if (userState.irregularProgress && Object.keys(userState.irregularProgress).length > 0) {
    return userState.irregularProgress;
  }
  if (!userState.irregularProgress) {
    try {
      const saved = JSON.parse(localStorage.getItem(LOCAL_KEY) || "{}");
      userState.irregularProgress = saved;
    } catch {
      userState.irregularProgress = {};
    }
  }
  return userState.irregularProgress;
}

async function saveProgressMap(map) {
  if (isReadOnlyMode()) return;
  userState.irregularProgress = map;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(map));
  } catch {
    // Ignorar errores de almacenamiento si el navegador restringe localStorage
  }
  await saveStateToCloud();
}

function getDeck() {
  const progress = getProgressMap();

  if (filterMode === "review") {
    return irregularVerbs.filter(v => progress[v.id]?.status === "review");
  }
  if (filterMode === "mastered") {
    return irregularVerbs.filter(v => progress[v.id]?.status === "mastered");
  }

  // En "Todos", prioriza los de repaso y los aún no dominados
  const reviewList = irregularVerbs.filter(v => progress[v.id]?.status === "review");
  const unseenOrActive = irregularVerbs.filter(v => !progress[v.id]?.status);
  const combined = [...reviewList, ...unseenOrActive];
  return combined.length > 0 ? combined : irregularVerbs;
}

async function markVerb(verbId, known, container) {
  if (isReadOnlyMode()) return;

  const progress = { ...getProgressMap() };
  const prev = progress[verbId] || { attempts: 0 };

  progress[verbId] = {
    status: known ? "mastered" : "review",
    box: known ? 3 : 1,
    attempts: prev.attempts + 1,
    updatedAt: Date.now()
  };

  await saveProgressMap(progress);
  isRevealed = false;

  const nextDeck = getDeck();
  if (currentIndex >= nextDeck.length) {
    currentIndex = 0;
  }

  renderIrregularSection(container);
}

export function renderIrregularSection(container) {
  const progress = getProgressMap();
  const readOnly = isReadOnlyMode();

  const reviewCount = irregularVerbs.filter(v => progress[v.id]?.status === "review").length;
  const masteredCount = irregularVerbs.filter(v => progress[v.id]?.status === "mastered").length;

  const deck = getDeck();
  if (currentIndex >= deck.length) currentIndex = 0;
  const verb = deck[currentIndex];

  container.innerHTML = `
    <div class="iv-toolbar" style="display:flex; gap:8px; flex-wrap:wrap; align-items:center; margin-bottom:16px;">
      <button class="sub-btn ${filterMode === "all" ? "active" : ""}" id="iv-tab-all">
        Todos (${irregularVerbs.length})
      </button>
      <button class="sub-btn ${filterMode === "review" ? "active" : ""}" id="iv-tab-review">
        ❌ Para repasar (${reviewCount})
      </button>
      <button class="sub-btn ${filterMode === "mastered" ? "active" : ""}" id="iv-tab-mastered">
        ✅ Me los sé (${masteredCount})
      </button>
      <button
        class="sub-btn"
        id="iv-reset"
        ${readOnly ? "disabled style='margin-left:auto;opacity:0.4;cursor:not-allowed;'" : "style='margin-left:auto;'"}
      >
        🔄 Reiniciar
      </button>
    </div>

    ${readOnly ? `
      <div class="card" style="padding:12px 16px; margin-bottom:12px; font-size:0.85rem; color:var(--text-muted);">
        🔒 Modo solo lectura: puedes consultar los verbos y ejemplos sin modificar el progreso del alumno.
      </div>
    ` : ""}

    ${!verb ? `
      <div class="card" style="padding:28px; text-align:center;">
        <h3>No hay verbos en esta lista</h3>
        <p>${filterMode === "review"
          ? "¡Genial! No tienes ningún verbo marcado para repasar."
          : "Aún no has marcado verbos como 'Me los sé'."}</p>
      </div>
    ` : `
      <div class="card iv-card" style="padding:24px; border-radius:12px; text-align:center;">
        <div style="display:flex; justify-content:space-between; font-size:0.85rem; opacity:0.75; margin-bottom:12px;">
          <span>Verbo ${currentIndex + 1} de ${deck.length}</span>
          <span>Patrón: <strong>${verb.pattern}</strong></span>
        </div>

        <p style="font-size:0.9rem; opacity:0.75; margin-bottom:6px;">Di en voz alta las 3 formas y el significado:</p>
        <h2 style="font-size:2.1rem; margin:8px 0 18px;">${verb.infinitive}</h2>

        ${!isRevealed ? `
          <div style="display:flex; gap:10px; justify-content:center; flex-wrap:wrap;">
            <button class="btn-primary" id="iv-reveal-btn">Comprobar</button>
            <button class="sub-btn" id="iv-skip-btn">Siguiente →</button>
          </div>
        ` : `
          <div style="margin-top:16px; padding-top:16px; border-top:1px solid rgba(128,128,128,0.25);">
            <p style="font-size:1.3rem; font-weight:700; margin-bottom:6px;">
              ${verb.infinitive} — ${verb.pastSimple} — ${verb.pastParticiple}
            </p>
            <p style="font-size:1.05rem; margin-bottom:10px;">
              <strong>Significado:</strong> ${verb.meaning}
            </p>
            <p style="font-style:italic; opacity:0.85; margin-bottom:20px;">
              "${verb.example}"
            </p>

            <div style="display:flex; gap:12px; justify-content:center; flex-wrap:wrap;">
              <button
                id="iv-no-btn"
                ${readOnly ? "disabled" : ""}
                style="background:#dc2626; color:#fff; border:none; padding:10px 18px; border-radius:8px; cursor:${readOnly ? "not-allowed" : "pointer"}; opacity:${readOnly ? "0.4" : "1"}; font-weight:600;"
              >
                ← No me lo sé (Repasar)
              </button>
              <button
                id="iv-yes-btn"
                ${readOnly ? "disabled" : ""}
                style="background:#16a34a; color:#fff; border:none; padding:10px 18px; border-radius:8px; cursor:${readOnly ? "not-allowed" : "pointer"}; opacity:${readOnly ? "0.4" : "1"}; font-weight:600;"
              >
                Me lo sé →
              </button>
            </div>
          </div>
        `}
      </div>
    `}
  `;

  document.getElementById("iv-tab-all")?.addEventListener("click", () => {
    filterMode = "all";
    currentIndex = 0;
    isRevealed = false;
    renderIrregularSection(container);
  });

  document.getElementById("iv-tab-review")?.addEventListener("click", () => {
    filterMode = "review";
    currentIndex = 0;
    isRevealed = false;
    renderIrregularSection(container);
  });

  document.getElementById("iv-tab-mastered")?.addEventListener("click", () => {
    filterMode = "mastered";
    currentIndex = 0;
    isRevealed = false;
    renderIrregularSection(container);
  });

  document.getElementById("iv-reset")?.addEventListener("click", async () => {
    if (readOnly) return;
    await saveProgressMap({});
    currentIndex = 0;
    isRevealed = false;
    renderIrregularSection(container);
  });

  document.getElementById("iv-reveal-btn")?.addEventListener("click", () => {
    isRevealed = true;
    renderIrregularSection(container);
  });

  document.getElementById("iv-skip-btn")?.addEventListener("click", () => {
    isRevealed = false;
    currentIndex = (currentIndex + 1) % deck.length;
    renderIrregularSection(container);
  });

  document.getElementById("iv-no-btn")?.addEventListener("click", async () => {
    await markVerb(verb.id, false, container);
  });

  document.getElementById("iv-yes-btn")?.addEventListener("click", async () => {
    await markVerb(verb.id, true, container);
  });
}
