import { examData } from "../../data/exam-format.js";
import { writingTemplates } from "../../data/writing-templates.js";
import { irregularVerbs } from "../../data/irregular-verbs.js";
import { vocabularyList } from "../../data/vocabulary.js";
import { userState, saveStateToCloud, isReadOnlyMode } from "../store.js";

let activeTimerInterval = null;

function stopActiveTimer() {
  if (activeTimerInterval) {
    clearInterval(activeTimerInterval);
    activeTimerInterval = null;
  }
}

function formatSeconds(totalSec) {
  const safe = Math.max(0, Number(totalSec) || 0);
  const mins = String(Math.floor(safe / 60)).padStart(2, "0");
  const secs = String(safe % 60).padStart(2, "0");
  return `${mins}:${secs}`;
}

function getDefaultTimerConfig(sectionKey) {
  switch (sectionKey) {
    case "writing":
      return {
        defaultMinutes: 80,
        title: "Cronómetro de Simulacro — Writing",
        presets: [
          { label: "Examen completo (80 min)", minutes: 80 },
          { label: "1 Writing suelto (40 min)", minutes: 40 }
        ]
      };
    case "reading":
      return {
        defaultMinutes: 75,
        title: "Cronómetro de Simulacro — Reading & Use of English",
        presets: [
          { label: "Bloque completo (75 min)", minutes: 75 },
          { label: "Use of English (35 min)", minutes: 35 }
        ]
      };
    case "listening":
      return {
        defaultMinutes: 40,
        title: "Cronómetro de Simulacro — Listening",
        presets: [
          { label: "Listening completo (40 min)", minutes: 40 },
          { label: "Bloque corto (15 min)", minutes: 15 }
        ]
      };
    case "speaking":
    default:
      return {
        defaultMinutes: 14,
        title: "Cronómetro de Speaking — B2 First",
        presets: [
          { label: "Part 2: Fotos (1 min)", minutes: 1 },
          { label: "Part 3: Debate (2 min)", minutes: 2 },
          { label: "Part 3: Decisión (1 min)", minutes: 1 },
          { label: "Bloque completo (14 min)", minutes: 14 }
        ]
      };
  }
}

function renderTimerCard(sectionKey) {
  const cfg = getDefaultTimerConfig(sectionKey);
  const initialSeconds = cfg.defaultMinutes * 60;

  return `
    <div class="card" style="border-left: 4px solid var(--cambridge-navy);">
      <div class="card-header">
        <h4>⏱️ ${cfg.title}</h4>
        <span class="pill">Simulacro</span>
      </div>
      <div style="font-size: 2.2rem; font-weight: 800; text-align: center; margin: 12px 0; letter-spacing: 1px;" id="section-timer-display">
        ${formatSeconds(initialSeconds)}
      </div>
      <div class="btn-group" style="justify-content: center; margin-bottom: 12px;">
        <button class="btn-primary" id="timer-toggle-btn">▶ Iniciar</button>
        <button class="btn-secondary" id="timer-reset-btn">↺ Reiniciar</button>
      </div>
      <div style="display: flex; flex-wrap: wrap; gap: 6px; justify-content: center;">
        ${cfg.presets.map(p => `
          <button class="pill" style="cursor: pointer; border: none;" data-preset-min="${p.minutes}">
            ${p.label}
          </button>
        `).join("")}
      </div>
    </div>
  `;
}

function bindTimerEvents(sectionKey) {
  stopActiveTimer();

  const cfg = getDefaultTimerConfig(sectionKey);
  let baseSeconds = cfg.defaultMinutes * 60;
  let remainingSeconds = baseSeconds;
  let isRunning = false;

  const displayEl = document.getElementById("section-timer-display");
  const toggleBtn = document.getElementById("timer-toggle-btn");
  const resetBtn = document.getElementById("timer-reset-btn");

  function updateUI() {
    if (displayEl) {
      displayEl.textContent = remainingSeconds <= 0 ? "⏰ ¡TIEMPO!" : formatSeconds(remainingSeconds);
    }
    if (toggleBtn) {
      toggleBtn.textContent = isRunning ? "⏸ Pausar" : "▶ Iniciar";
    }
  }

  function pause() {
    isRunning = false;
    stopActiveTimer();
    updateUI();
  }

  function start() {
    if (isRunning) return;
    if (remainingSeconds <= 0) {
      remainingSeconds = baseSeconds;
    }
    isRunning = true;
    updateUI();

    activeTimerInterval = setInterval(() => {
      remainingSeconds--;
      if (remainingSeconds <= 0) {
        remainingSeconds = 0;
        pause();
        return;
      }
      updateUI();
    }, 1000);
  }

  function reset(newMinutes = null) {
    pause();
    if (typeof newMinutes === "number" && newMinutes > 0) {
      baseSeconds = newMinutes * 60;
    }
    remainingSeconds = baseSeconds;
    updateUI();
  }

  if (toggleBtn) {
    toggleBtn.addEventListener("click", () => {
      if (isRunning) pause();
      else start();
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => reset());
  }

  document.querySelectorAll("[data-preset-min]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const mins = Number(e.currentTarget.dataset.presetMin);
      if (mins > 0) {
        reset(mins);
        start();
      }
    });
  });

  updateUI();
}

function getShortWritingName(tpl) {
  if (typeof tpl?.name === "string" && tpl.name.trim()) {
    if (tpl.name.includes(":")) {
      const afterColon = tpl.name.split(":")[1].trim();
      if (afterColon) return afterColon;
    }
    return tpl.name.trim();
  }
  return tpl?.id || "Writing";
}

function cleanStepText(step) {
  return String(step || "")
    .replace(/^\s*\d+[\.\)]\s*/g, "")
    .replace(/^\s*\d+[\.\)]\s*/g, "")
    .trim();
}

function getTemplateConnectors(tpl) {
  const raw = Array.isArray(tpl?.connectors) && tpl.connectors.length > 0
    ? tpl.connectors
    : Array.isArray(tpl?.linkers) && tpl.linkers.length > 0
      ? tpl.linkers
      : Array.isArray(tpl?.usefulLanguage)
        ? tpl.usefulLanguage
        : [];

  return raw.map(item => String(item || "").trim()).filter(Boolean);
}

export function renderExamTab(tabName, container) {
  stopActiveTimer();

  if (tabName === "writing") {
    renderWritingSection(container);
    return;
  }

  const info = examData[tabName];
  if (!info) {
    container.innerHTML = `<div class="card"><p>No hay datos disponibles para esta sección.</p></div>`;
    return;
  }

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>${info.title || ""}</h3>
        <span class="pill">${info.weight || ""}</span>
      </div>
      <p><strong>⏱️ Duración:</strong> ${info.time || ""} · <strong>📋 Formato:</strong> ${info.summary || ""}</p>
    </div>
    ${renderTimerCard(tabName)}
    ${(info.parts || []).map(p => `
      <div class="card">
        <div class="card-header">
          <h4>${p.name || ""}</h4>
          <span class="pill">${p.questions || ""}</span>
        </div>
        <p style="font-size:0.9rem; margin-bottom:6px;"><strong>Qué evalúan:</strong> ${p.focus || ""}</p>
        <p style="font-size:0.9rem; color:var(--cambridge-teal);"><strong>💡 Consejo de examinador:</strong> ${p.tip || ""}</p>
      </div>
    `).join("")}
  `;

  bindTimerEvents(tabName);
}

function renderWritingSection(container) {
  stopActiveTimer();

  const counts = userState.writingsCount || { essay: 0, review: 0, report: 0, email: 0, article: 0 };
  const readOnly = isReadOnlyMode();
  const templates = Array.isArray(writingTemplates) ? writingTemplates : [];

  container.innerHTML = `
    ${renderTimerCard("writing")}

    <div class="card">
      <div class="card-header">
        <h3>✍️ Contador de Writings Realizados</h3>
        <span class="pill">20% del examen · 1h 20m</span>
      </div>
      ${readOnly ? `<p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:10px;">🔒 Modo solo lectura: puedes consultar los contadores y plantillas sin modificar el progreso.</p>` : ""}
      <div class="grid-2">
        ${templates.map(tpl => `
          <div class="counter-box">
            <span><strong>${getShortWritingName(tpl)}</strong></span>
            <div class="counter-controls">
              <button data-w-dec="${tpl.id}" ${readOnly ? "disabled style='opacity:0.4;cursor:not-allowed;'" : ""}>-</button>
              <strong>${counts[tpl.id] || 0}</strong>
              <button data-w-inc="${tpl.id}" ${readOnly ? "disabled style='opacity:0.4;cursor:not-allowed;'" : ""}>+</button>
            </div>
          </div>
        `).join("")}
      </div>
    </div>

    ${templates.map(tpl => {
      const steps = Array.isArray(tpl.structure) ? tpl.structure : [];
      const connectors = getTemplateConnectors(tpl);

      return `
        <div class="card">
          <div class="card-header">
            <h4>${tpl.name || getShortWritingName(tpl)}</h4>
            <span class="pill">${tpl.meta || ""}</span>
          </div>
          <ol style="padding-left: 1.2rem; margin: 10px 0; font-size:0.92rem;">
            ${steps.map(step => `<li style="margin-bottom:6px;">${cleanStepText(step)}</li>`).join("")}
          </ol>
          <div style="background:var(--cambridge-light); padding:8px 12px; border-radius:8px; font-size:0.85rem;">
            <strong>Conectores y expresiones B2:</strong> ${connectors.length > 0 ? connectors.join(" · ") : "Añade conectores en writing-templates.js"}
          </div>
        </div>
      `;
    }).join("")}
  `;

  bindTimerEvents("writing");

  document.querySelectorAll("[data-w-inc]").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      if (readOnly) return;
      const id = e.currentTarget.dataset.wInc;
      if (!userState.writingsCount) userState.writingsCount = {};
      userState.writingsCount[id] = (userState.writingsCount[id] || 0) + 1;
      await saveStateToCloud();
      renderWritingSection(container);
    });
  });

  document.querySelectorAll("[data-w-dec]").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      if (readOnly) return;
      const id = e.currentTarget.dataset.wDec;
      if (!userState.writingsCount) userState.writingsCount = {};
      if ((userState.writingsCount[id] || 0) > 0) {
        userState.writingsCount[id]--;
        await saveStateToCloud();
        renderWritingSection(container);
      }
    });
  });
}

export function renderProfessorSummary(container) {
  stopActiveTimer();

  const vocabProgress = userState.vocabProgress || {};
  const masteredVocab = Object.values(vocabProgress).filter(p => p.box >= 3).length;

  const irrProgress = userState.irregularProgress || {};
  const masteredVerbs = irregularVerbs.filter(v => irrProgress[v.id]?.status === "mastered");
  const reviewVerbs = irregularVerbs.filter(v => irrProgress[v.id]?.status === "review");

  const counts = userState.writingsCount || { essay: 0, review: 0, report: 0, email: 0, article: 0 };
  const totalWritings = Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);
  const errors = Array.isArray(userState.errorLog) ? userState.errorLog : [];

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>👩‍🏫 Resumen de Seguimiento — B2 First</h3>
        <span class="pill">Solo lectura</span>
      </div>
      <p style="font-size:0.9rem; color:var(--text-muted); margin-bottom:14px;">
        Vista resumida del avance de la alumna en tiempo real. No se permite modificar ni borrar datos.
      </p>

      <div class="grid-2" style="gap:10px;">
        <div class="counter-box">
          <span><strong>Vocabulario dominado</strong></span>
          <strong>${masteredVocab} / ${vocabularyList.length}</strong>
        </div>
        <div class="counter-box">
          <span><strong>Writings realizados</strong></span>
          <strong>${totalWritings}</strong>
        </div>
        <div class="counter-box">
          <span><strong>Irregular verbs dominados</strong></span>
          <strong>${masteredVerbs.length} / ${irregularVerbs.length}</strong>
        </div>
        <div class="counter-box">
          <span><strong>Irregular verbs a repasar</strong></span>
          <strong>${reviewVerbs.length}</strong>
        </div>
      </div>
    </div>

    <div class="card">
      <h4>✍️ Desglose de Writings</h4>
      <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:10px;">
        ${writingTemplates.map(tpl => `
          <span class="pill">${getShortWritingName(tpl)}: ${counts[tpl.id] || 0}</span>
        `).join("")}
      </div>
    </div>

    <div class="card">
      <h4>⚠️ Verbos Irregulares Marcados para Repasar (${reviewVerbs.length})</h4>
      ${reviewVerbs.length === 0
        ? `<p style="font-size:0.9rem; color:var(--text-muted); margin-top:8px;">Sin verbos pendientes de repaso ahora mismo.</p>`
        : `<p style="font-size:0.9rem; margin-top:8px;">${reviewVerbs.map(v => `<strong>${v.infinitive}</strong> (${v.pastSimple} / ${v.pastParticiple})`).join(" · ")}</p>`
      }
    </div>

    <div class="card">
      <h4>🚨 Muro de Errores (${errors.length})</h4>
      ${errors.length === 0
        ? `<p style="font-size:0.9rem; color:var(--text-muted); margin-top:8px;">No hay errores registrados todavía.</p>`
        : `<ul style="padding-left:1.2rem; margin-top:8px; font-size:0.9rem;">
            ${errors.map(err => `<li style="margin-bottom:6px;">${err}</li>`).join("")}
           </ul>`
      }
    </div>
  `;
}
