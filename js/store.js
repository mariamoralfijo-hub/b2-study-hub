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

// Estado por defecto del alumno
export let userState = {
  vocabProgress: {}, // { "voc-1": { box: 1, nextReview: 1712345678 } }
  writingsCount: { essay: 0, review: 0, report: 0, email: 0, article: 0 },
  examScores: { reading: "", listening: "" },
  errorLog: [] // ["Confundí 'despite' con 'although' en clase"]
};

let onStateChangeCallback = null;
let syncKey = localStorage.getItem("b2_sync_key") || "";

export function getSyncKey() {
  return syncKey;
}

export function setSyncKey(newKey) {
  syncKey = newKey.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "");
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

  const docRef = doc(db, "b2_students", syncKey);

  // Escucha en tiempo real: cualquier cambio en móvil o PC actualiza la pantalla al instante
  onSnapshot(docRef, (docSnap) => {
    indicator.className = "dot online";
    syncText.textContent = "Conectado";

    if (docSnap.exists()) {
      userState = { ...userState, ...docSnap.data() };
    } else {
      saveStateToCloud(); // Crea el documento inicial si es la primera vez
    }
    if (onStateChangeCallback) onStateChangeCallback();
  }, (error) => {
    console.error("Error Firebase:", error);
    indicator.className = "dot error";
    syncText.textContent = "Sin conexión";
  });
}

export async function saveStateToCloud() {
  if (!syncKey) return;
  const syncText = document.getElementById("sync-text");
  syncText.textContent = "Guardando...";
  try {
    const docRef = doc(db, "b2_students", syncKey);
    await setDoc(docRef, userState, { merge: true });
    syncText.textContent = "Conectado";
  } catch (e) {
    console.error("Error guardando:", e);
  }
}
```[cite: 16, 17]

Guárdalo dentro de la carpeta `js/` con el nombre `store.js` y ya lo tendrás listo para subir a GitHub junto con el resto de carpetas. ¿Vas a subir ya los archivos al repositorio?