import { escapeHtml } from "./practice-log.js";
import { grammarTopics } from "../../data/grammar.js";
import { userState, updateProgress, isReadOnlyMode } from "../store.js";

let selectedGrammarUnit = "ALL";

export function renderGrammarSection(container) {
  const units = ["ALL", ...new Set(grammarTopics.map(g => g.unit).filter(Boolean))];
  const filteredTopics = grammarTopics.filter(g => selectedGrammarUnit === "ALL" || g.unit === selectedGrammarUnit);
  const readOnly = isReadOnlyMode();

  let html = `
    <div class="card">
      <h3>🚨 Tu Muro de Errores (Feedback de Academia)</h3>
      <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:10px;">
        ${readOnly
          ? "🔒 Modo solo lectura: estás consultando el muro de errores del alumno."
          : "Apunta aquí los fallos que te corrija tu profe para no repetirlos en el examen."}
      </p>
      <div class="error-entry">
        <input
          type="text"
          id="new-error-input" aria-label="Nuevo error de academia" maxlength="360"
          placeholder="Ej: En non-defining relative clauses no se usa 'that'..."
          ${readOnly ? "disabled" : ""}
          style="flex:1; padding:8px; border:1px solid var(--border-color); border-radius:8px; ${readOnly ? "opacity:0.6;cursor:not-allowed;" : ""}"
        >
        <button
          id="add-error-btn"
          class="btn-primary"
          ${readOnly ? "disabled style='opacity:0.4;cursor:not-allowed;'" : ""}
        >Añadir</button>
      </div>
      <ul style="list-style:none;">
        ${(userState.errorLog || []).map((err, index) => `
          <li style="background: #fef2f2; border-left: 3px solid var(--danger); padding: 8px 12px; margin-bottom: 6px; border-radius: 4px; display:flex; justify-content:space-between; gap:8px;">
            <span>${escapeHtml(err)}</span>
            ${readOnly ? "" : `<button aria-label="Borrar error" data-del-error="${index}" style="border:none; background:none; color:var(--danger); cursor:pointer; font-weight:bold;">✕</button>`}
          </li>
        `).join("")}
      </ul>
    </div>

    <div class="card">
      <div class="card-header">
        <h3>📘 Apuntes de Gramática por Tema</h3>
        <select id="grammar-unit-filter" style="padding:6px 10px; border-radius:8px; border:1px solid var(--border-color); background:white;">
          ${units.map(u => `<option value="${u}" ${selectedGrammarUnit === u ? "selected" : ""}>${u === "ALL" ? "Todos los temas" : u}</option>`).join("")}
        </select>
      </div>
    </div>
  `;

  html += filteredTopics.map(topic => {
    const notesHtml = Array.isArray(topic.notes)
      ? topic.notes.map(n => `
          <div style="margin-bottom: 12px; padding-left: 10px; border-left: 2px solid var(--cambridge-teal);">
            ${n.heading ? `<div style="font-weight:700; color:var(--cambridge-navy); margin-bottom:3px;">${n.heading}</div>` : ""}
            ${n.rule ? `<p style="font-size:0.92rem; margin-bottom:4px;">${n.rule}</p>` : ""}
            ${Array.isArray(n.examples) && n.examples.length > 0
              ? `<ul style="padding-left:1.1rem; font-size:0.88rem; color:var(--text-muted);">
                  ${n.examples.map(ex => `<li>${ex}</li>`).join("")}
                 </ul>`
              : ""}
          </div>
        `).join("")
      : `<p style="margin: 8px 0 12px; font-size: 0.95rem;">${topic.summary || ""}</p>`;

    const challengeHtml = topic.challenge ? `
      <div style="background: var(--bg-body); padding: 1rem; border-radius: 8px; margin-top: 10px;">
        <span class="pill">Mini-Reto Part 4</span>
        <p style="margin: 8px 0; font-weight: 600;">${topic.challenge.prompt}</p>
        <div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px;">
          <span>${topic.challenge.prefix}</span>
          <input type="text" id="input-${topic.id}" placeholder="2 a 5 palabras..." style="padding:6px; border:1px solid var(--border-color); border-radius:6px;">
          <span>${topic.challenge.suffix}</span>
          <button class="btn-primary" data-check="${topic.id}" style="padding:6px 12px;">Comprobar</button>
        </div>
        <p id="feedback-${topic.id}" style="margin-top:8px; font-weight:600; font-size:0.9rem;"></p>
      </div>
    ` : "";

    return `
      <div class="card">
        <div class="card-header">
          <h4>${topic.title}</h4>
          ${topic.unit ? `<span class="pill">${topic.unit}</span>` : ""}
        </div>
        <div style="margin-top: 8px;">${notesHtml}</div>
        ${challengeHtml}
      </div>
    `;
  }).join("");

  container.innerHTML = html;

  const unitFilter = document.getElementById("grammar-unit-filter");
  if (unitFilter) {
    unitFilter.addEventListener("change", (e) => {
      selectedGrammarUnit = e.target.value;
      renderGrammarSection(container);
    });
  }

  document.getElementById("add-error-btn")?.addEventListener("click", async () => {
    if (readOnly) return;
    const input = document.getElementById("new-error-input");
    if (!input || !input.value.trim()) return;
    const note = input.value.trim();
    const button = document.getElementById("add-error-btn");
    button.disabled = true;
    const saved = await updateProgress(state => ({ errorLog: [note, ...state.errorLog] }));
    button.disabled = false;
    const currentInput = container.querySelector("#new-error-input");
    if (saved && currentInput?.value.trim() === note) currentInput.value = "";
  });

  document.querySelectorAll("[data-del-error]").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      if (readOnly) return;
      const idx = Number(e.currentTarget.dataset.delError);
      const original = userState.errorLog[idx];
      btn.disabled = true;
      await updateProgress(state => {
        if (state.errorLog[idx] !== original) throw new Error("El muro ha cambiado");
        return { errorLog: state.errorLog.filter((_, position) => position !== idx) };
      });
      btn.disabled = false;
    });
  });

  document.querySelectorAll("[data-check]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const id = e.currentTarget.dataset.check;
      const topic = grammarTopics.find(t => t.id === id);
      const userAns = document.getElementById(`input-${id}`).value.trim().toLowerCase();
      const feedback = document.getElementById(`feedback-${id}`);

      if (userAns === topic.challenge.answer.toLowerCase()) {
        feedback.style.color = "var(--success)";
        feedback.textContent = "✅ ¡Exacto! 2 puntos de Cambridge asegurados.";
      } else {
        feedback.style.color = "var(--danger)";
        feedback.textContent = `❌ Casi. La respuesta exacta es: "${topic.challenge.answer}"`;
      }
    });
  });
}
