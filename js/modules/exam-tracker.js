import { bindWritingPdf, renderWritingPdf } from "./writing-pdfs.js";
import { examData } from "../../data/exam-format.js";
import { writingTemplates } from "../../data/writing-templates.js";
import { bindPracticeForm, formatDuration, renderPracticeForm } from "./practice-log.js";

let activeTimerInterval = null;

export function stopActiveTimer() {
  if (activeTimerInterval) {
    clearInterval(activeTimerInterval);
    activeTimerInterval = null;
  }
}

const timers = new Map();

export function resetTimers() {
  stopActiveTimer();
  timers.clear();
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
        ${formatDuration(initialSeconds)}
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
  const timer = timers.get(sectionKey) ?? { limit: cfg.defaultMinutes * 60, elapsed: 0, started: null };
  timers.set(sectionKey, timer);
  const display = document.getElementById("section-timer-display");
  const toggle = document.getElementById("timer-toggle-btn");
  const elapsedMs = () => timer.elapsed + (timer.started === null ? 0 : performance.now() - timer.started);

  function updateUI() {
    const elapsed = Math.floor(elapsedMs() / 1000);
    const remaining = timer.limit - elapsed;
    display.textContent = remaining < 0 ? `+${formatDuration(-remaining)}` : formatDuration(remaining);
    toggle.textContent = timer.started === null ? "▶ Iniciar / reanudar" : "⏸ Pausar";
  }

  function pause() {
    timer.elapsed = elapsedMs();
    timer.started = null;
    stopActiveTimer();
    updateUI();
  }

  function start() {
    timer.started = performance.now();
    updateUI();
    activeTimerInterval = setInterval(updateUI, 250);
  }

  function reset() {
    pause();
    timer.elapsed = 0;
    updateUI();
  }

  toggle.addEventListener("click", () => {
    if (timer.started === null) start();
    else pause();
  });
  document.getElementById("timer-reset-btn").addEventListener("click", reset);
  document.querySelectorAll("[data-preset-min]").forEach(button => {
    button.addEventListener("click", () => {
      timer.limit = Number(button.dataset.presetMin) * 60;
      reset();
      start();
    });
  });
  if (timer.started !== null) activeTimerInterval = setInterval(updateUI, 250);
  updateUI();
  return () => {
    pause();
    return Math.floor(timer.elapsed / 1000);
  };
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
    ${renderPracticeForm(tabName)}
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

  bindPracticeForm(tabName, container, bindTimerEvents(tabName));
}

function renderWritingSection(container) {
  stopActiveTimer();

  const templates = writingTemplates;
  container.innerHTML = `
    ${renderTimerCard("writing")}
    <section class="card">
      <h3>Writings realizados</h3>
      <div id="writing-counts" class="grid-2"></div>
    </section>
    ${renderWritingPdf()}
    ${renderPracticeForm("writing")}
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

  bindPracticeForm("writing", container, bindTimerEvents("writing"));
  bindWritingPdf(container);
}
