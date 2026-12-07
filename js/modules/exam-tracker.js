import { examData } from "../../data/exam-format.js";
import { writingTemplates } from "../../data/writing-templates.js";
import { irregularVerbs } from "../../data/irregular-verbs.js";
import { vocabularyList } from "../../data/vocabulary.js";
import { userState, saveStateToCloud, isReadOnlyMode } from "../store.js";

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
  if (tabName === "writing") {
    renderWritingSection(container);
    return;
  }

  const info = examData[tabName];
  if (!info) {
    container.innerHTML = `<div class="card"><p>No hay datos disponibles para esta sección.</p></div>`;
    return;
  }

  let extraTool = "";

  if (tabName === "speaking") {
    extraTool = `
      <div class="card" style="border-top: 4px solid var(--cambridge-navy);">
        <h4>⏱️ Cronómetro Oficial de Speaking</h4>
        <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:10px;">Practica los tiempos reales sin pasarte:</p>
        <div style="font-size: 2rem; font-weight: 800; text-align:center; margin: 10px 0;" id="timer-display">01:00</div>
        <div class="btn-group">
          <button class="btn-primary" data-time="60">Part 2: Turno Largo (1 min)</button>
          <button class="btn-primary" data-time="120">Part 3: Debate (2 min)</button>
          <button class="btn-primary" data-time="60">Part 3: Decisión (1 min)</button>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="card">
      <div class="card-header">
        <h3>${info.title || ""}</h3>
        <span class="pill">${info.weight || ""}</span>
      </div>
      <p><strong>⏱️ Duración:</strong> ${info.time || ""} · <strong>📋 Formato:</strong> ${info.summary || ""}</p>
    </div>
    ${extraTool}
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

  if (tabName === "speaking") {
    let interval;
    document.querySelectorAll("[data-time]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        clearInterval(interval);
        let seconds = Number(e.currentTarget.dataset.time);
        const display = document.getElementById("timer-display");
        interval = setInterval(() => {
          seconds--;
          const m = String(Math.floor(seconds / 60)).padStart(2, "0");
          const s = String(seconds % 60).padStart(2, "0");
          if (display) display.textContent = `${m}:${s}`;
          if (seconds <= 0) {
            clearInterval(interval);
            if (display) display.textContent = "⏰ ¡TIEMPO!";
          }
        }, 1000);
      });
    });
  }
}

function renderWritingSection(container) {
  const counts = userState.writingsCount || { essay: 0, review: 0, report: 0, email: 0, article: 0 };
  const readOnly = isReadOnlyMode();
  const templates = Array.isArray(writingTemplates) ? writingTemplates : [];

  container.innerHTML = `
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
