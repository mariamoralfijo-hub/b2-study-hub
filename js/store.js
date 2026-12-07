import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getFirestore, doc, setDoc, onSnapshot } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyCGvrT68Gk2ueeP-qZnc9zTXk7lrjzd8JE",
  authDomain: "b2-study-hub.firebaseapp.com",
  projectId: "b2-study-hub",
  storageBucket: "b2-study-hub.firebasestorage.app",
  messagingSenderId: "782281610821",
  appId: "1:782281610821:web:fe95b3ab210abbbf722b52c",
  measurementId: "G-7DB0N1BBL9"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

// Clave de acceso de solo lectura para tu profesor (apunta a tu progreso)
const PROFESSOR_ACCESS = {
  profe_maria_b2: "maria_b2_cambridge"
};

// Estado por defecto del alumno
export let userState = {
  vocabProgress: {}, // { "voc-1": { box: 1, nextReview: 1712345678 } }
  irregularProgress: {}, // { "iv-1": { status: "mastered" | "review", box: 1 | 3 } }
  writingsCount: { essay: 0, review: 0, report: 0, email: 0, article: 0 },
  examScores: { reading: "", listening: "" },
  errorLog: [] // ["Confundí 'despite' con 'although' en clase"]
};

let onStateChangeCallback = null;
let syncKey = localStorage.getItem("b2_sync_key") || "";

function normalizeKey(rawKey) {
  return (rawKey || "").trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
}

export function isReadOnlyMode() {
  return Boolean(PROFESSOR_ACCESS[syncKey]);
}

export function getTargetStudentKey() {
  return PROFESSOR_ACCESS[syncKey] || syncKey;
}

export function getSyncKey() {
  return syncKey;
}

export function setSyncKey(newKey) {
  const cleanKey = normalizeKey(newKey);
  if (!cleanKey) return;

  syncKey = cleanKey;
  // Si es clave de profesor, no sobrescribimos la clave principal guardada si ya existía,
  // o guardamos la sesión activa para el navegador actual
  localStorage.setItem("b2_sync_key", syncKey);
  initCloudSync(onStateChangeCallback);
}

export function initCloudSync(callback) {
  onStateChangeCallback = callback;
  const indicator = document.querySelector("#sync-indicator .dot");
  const syncText = document.getElementById("sync-text");

  if (!syncKey) {
    document.getElementById("pin-modal").classList.remove("hidden");
    return;
  }

  const targetKey = getTargetStudentKey();
  const readOnly = isReadOnlyMode();
  const docRef = doc(db, "b2_students", targetKey);

  // Escucha en tiempo real: cualquier cambio en móvil o PC actualiza la pantalla al instante
  onSnapshot(docRef, (docSnap) => {
    if (indicator) {
      indicator.className = readOnly ? "dot syncing" : "dot online";
    }
    if (syncText) {
      syncText.textContent = readOnly ? "Solo lectura (Profesor)" : "Conectado";
    }

    if (docSnap.exists()) {
      userState = {
        ...userState,
        ...docSnap.data(),
        writingsCount: {
          ...userState.writingsCount,
          ...(docSnap.data().writingsCount || {})
        },
        examScores: {
          ...userState.examScores,
          ...(docSnap.data().examScores || {})
        }
      };
    } else if (!readOnly) {
      saveStateToCloud(); // Crea el documento inicial si es la primera vez del alumno
    }

    if (onStateChangeCallback) onStateChangeCallback();
  }, (error) => {
    console.error("Error Firebase:", error);
    if (indicator) indicator.className = "dot error";
    if (syncText) syncText.textContent = "Sin conexión";
  });
}

export async function saveStateToCloud() {
  if (!syncKey || isReadOnlyMode()) return;

  const targetKey = getTargetStudentKey();
  const syncText = document.getElementById("sync-text");
  if (syncText) syncText.textContent = "Guardando...";

  try {
    const docRef = doc(db, "b2_students", targetKey);
    await setDoc(docRef, userState, { merge: true });
    if (syncText) syncText.textContent = "Conectado";
  } catch (e) {
    console.error("Error guardando:", e);
    if (syncText) syncText.textContent = "Error al guardar";
  }
}
