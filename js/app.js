import { connectWithKey, disconnect, initCloudSync, needsPassword, session } from "./store.js";
import { renderVocabSection } from "./modules/vocab-trainer.js";
import { renderGrammarSection } from "./modules/grammar-view.js";
import { renderExamTab, resetTimers, stopActiveTimer } from "./modules/exam-tracker.js";
import { progressStats, refreshPracticeHistory } from "./modules/practice-log.js";
import { renderProfessorTab } from "./modules/professor-view.js";
import { renderIrregularSection } from "./modules/irregular-trainer.js";

const content = document.getElementById("app-content");
const nav = document.getElementById("main-nav");
const roadmap = document.querySelector(".roadmap-bar");
const syncText = document.getElementById("sync-text");
const sessionButton = document.getElementById("change-session");
const progressMessage = document.getElementById("progress-message");
const login = document.getElementById("pin-modal");
const loginForm = document.getElementById("login-form");
const loginInput = document.getElementById("sync-key-input");
const passwordInput = document.getElementById("access-password-input");
const passwordField = document.getElementById("access-password-field");
const visibilityButtons = loginForm.querySelectorAll("[data-password-toggle]");

const studentTabs = [
  ["cuaderno", "Cuaderno"], ["reading", "Reading & UoE"], ["writing", "Writing"],
  ["listening", "Listening"], ["speaking", "Speaking"], ["irregular", "Irregular Verbs"]
];
const teacherTabs = [["diagnostico", "Diagnóstico"], ["writing", "Writing"], ["cuaderno", "Cuaderno / Vocabulario"]];
let activeTab = "cuaderno";
let activeSubTab = "vocab";
let renderedRole;
let renderedStudent;

function updateGlobalStats({ mastered, vocabularyTotal, totalWritings }) {
  document.getElementById("global-stats").textContent = `${mastered.length} palabras dominadas · ${totalWritings} writings`;
  const vocabRatio = vocabularyTotal ? mastered.length / vocabularyTotal * 50 : 0;
  const writingRatio = Math.min(totalWritings / 20, 1) * 50;
  document.getElementById("global-progress").style.width = `${vocabRatio + writingRatio}%`;
}

function renderView(refresh = false) {
  const stats = progressStats();
  updateGlobalStats(stats);
  if (session.role === "teacher") {
    renderProfessorTab(activeTab, content, stats);
    return;
  }
  if (activeTab === "cuaderno") {
    const existingBody = content.querySelector("#cuaderno-body");
    if (refresh && activeSubTab === "vocab" && existingBody?.querySelector("#vocab-add-form")) {
      renderVocabSection(existingBody);
      return;
    }
    const draft = refresh ? content.querySelector("#new-error-input")?.value : undefined;
    content.innerHTML = `
      <div class="sub-nav">
        <button class="sub-btn ${activeSubTab === "vocab" ? "active" : ""}" id="sub-vocab">Vocabulary Trainer</button>
        <button class="sub-btn ${activeSubTab === "grammar" ? "active" : ""}" id="sub-grammar">Grammar & Errores</button>
      </div>
      <div id="cuaderno-body"></div>`;
    document.getElementById("sub-vocab").onclick = () => {
      activeSubTab = "vocab";
      renderView();
    };
    document.getElementById("sub-grammar").onclick = () => {
      activeSubTab = "grammar";
      renderView();
    };
    const body = document.getElementById("cuaderno-body");
    if (activeSubTab === "vocab") renderVocabSection(body);
    else {
      renderGrammarSection(body);
      if (draft) body.querySelector("#new-error-input").value = draft;
    }
  } else if (activeTab === "irregular") {
    renderIrregularSection(content);
  } else if (refresh && content.querySelector("#practice-form")) {
    refreshPracticeHistory(activeTab, content);
  } else {
    renderExamTab(activeTab, content);
  }
}

function renderNavigation() {
  const tabs = session.role === "teacher" ? teacherTabs : studentTabs;
  nav.innerHTML = tabs.map(([tab, title]) => `<button class="nav-btn ${tab === activeTab ? "active" : ""}"
    data-tab="${tab}" ${tab === activeTab ? 'aria-current="page"' : ""}>${title}</button>`).join("");
}

nav.addEventListener("click", event => {
  const button = event.target.closest("[data-tab]");
  if (!session.ready || !button || button.dataset.tab === activeTab) return;
  stopActiveTimer();
  activeTab = button.dataset.tab;
  renderNavigation();
  nav.querySelector(".active").focus();
  renderView();
});

function setPasswordVisible(button, visible) {
  const field = document.getElementById(button.dataset.passwordToggle);
  field.type = visible ? "text" : "password";
  button.setAttribute("aria-pressed", String(visible));
}

visibilityButtons.forEach(button => {
  button.addEventListener("click", () => {
    setPasswordVisible(button, button.getAttribute("aria-pressed") !== "true");
  });
});

function updatePasswordField() {
  const showPassword = needsPassword(loginInput.value);
  passwordField.hidden = !showPassword;
  passwordInput.required = showPassword;
  passwordInput.disabled = !showPassword;
  if (!showPassword) {
    passwordInput.value = "";
    setPasswordVisible(passwordField.querySelector("[data-password-toggle]"), false);
  }
  return showPassword;
}

loginInput.addEventListener("input", updatePasswordField);

loginForm.addEventListener("submit", async event => {
  event.preventDefault();
  const feedback = document.getElementById("login-feedback");
  const button = document.getElementById("save-sync-key");
  const requiresPassword = updatePasswordField();
  feedback.textContent = "";
  if (requiresPassword && !passwordInput.reportValidity()) return;

  button.disabled = true;
  loginInput.readOnly = true;
  passwordInput.readOnly = true;
  try {
    await connectWithKey(loginInput.value, passwordInput.value);
    loginForm.reset();
    updatePasswordField();
    visibilityButtons.forEach(toggle => setPasswordVisible(toggle, false));
  } catch (error) {
    feedback.textContent = error.message;
  } finally {
    button.disabled = false;
    loginInput.readOnly = false;
    passwordInput.readOnly = false;
  }
});

sessionButton.addEventListener("click", async () => {
  try {
    await disconnect();
  } catch {
    syncText.textContent = "No se pudo cerrar la sesión";
  }
});

initCloudSync(refresh => {
  syncText.textContent = session.status;
  document.querySelector("#sync-indicator .dot").className = session.ready && session.role === "student"
    ? "dot online" : "dot syncing";
  document.getElementById("connection-feedback").textContent = session.ready && !session.status.startsWith("Conectado") &&
    session.role === "student" ? session.status : "";
  login.classList.toggle("hidden", session.signedIn || session.status !== "Sin sesión");
  sessionButton.hidden = !session.signedIn;
  content.hidden = !session.ready;
  nav.hidden = !session.ready;
  roadmap.hidden = !session.ready;
  progressMessage.hidden = session.ready || session.status === "Sin sesión";
  progressMessage.textContent = session.status;

  if (renderedRole !== session.role || renderedStudent !== session.studentId) {
    renderedRole = session.role;
    renderedStudent = session.studentId;
    activeTab = session.role === "teacher" ? "diagnostico" : "cuaderno";
    activeSubTab = "vocab";
    content.replaceChildren();
    resetTimers();
    renderNavigation();
  }

  if (session.ready && refresh) renderView(true);
});
