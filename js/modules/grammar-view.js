import { grammarTopics } from "../../data/grammar.js";
import { userState, saveStateToCloud } from "../store.js";

export function renderGrammarSection(container) {
  let html = `
    <div class="card">
      <h3>🚨 Tu Muro de Errores (Feedback de Academia)</h3>
      <p style="font-size:0.85rem; color:var(--text-muted); margin-bottom:10px;">Apunta aquí los fallos que te corrija tu profe para no repetirlos en el examen.</p>
      <div style="display:flex; gap:8px; margin-bottom:12px;">
        <input type="text" id="new-error-input" placeholder="Ej: 'People ARE', nunca 'People IS'..." style="flex:1; padding:8px; border:1px solid var(--border-color); border-radius:8px;">
        <button id="add-error-btn" class="btn-primary">Añadir</button>
      </div>
      <ul style="list-style:none;">
        ${(userState.errorLog || []).map((err, index) => `
          <li style="background: #fef2f2; border-left: 3px solid var(--danger); padding: 8px 12px; margin-bottom: 6px; border-radius: 4px; display:flex; justify-content:space-between;">
            <span>${err}</span>
            <button data-del-error="${index}" style="border:none; background:none; color:var(--danger); cursor:pointer; font-weight:bold;">✕</button>
          </li>
        `).join("")}
      </ul>
    </div>
  `;

  html += grammarTopics.map(topic => `
    <div class="card">
      <h4>📘 ${topic.title}</h4>
      <p style="margin: 8px 0 12px; font-size: 0.95rem;">${topic.summary}</p>
      <div style="background: var(--bg-body); padding: 1rem; border-radius: 8px;">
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
    </div>
  `).join("");

  container.innerHTML = html;

  // Guardar nuevo error en la nube
  document.getElementById("add-error-btn").addEventListener("click", async () => {
    const input = document.getElementById("new-error-input");
    if (!input.value.trim()) return;
    if (!userState.errorLog) userState.errorLog = [];
    userState.errorLog.unshift(input.value.trim());
    input.value = "";
    await saveStateToCloud();
    renderGrammarSection(container);
  });

  // Borrar error
  document.querySelectorAll("[data-del-error]").forEach(btn => {
    btn.addEventListener("click", async (e) => {
      const idx = Number(e.target.dataset.delError);
      userState.errorLog.splice(idx, 1);
      await saveStateToCloud();
      renderGrammarSection(container);
    });
  });

  // Comprobar ejercicio Key Word Transformation
  document.querySelectorAll("[data-check]").forEach(btn => {
    btn.addEventListener("click", (e) => {
      const id = e.target.dataset.check;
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