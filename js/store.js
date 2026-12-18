import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, onSnapshot, runTransaction } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

function normalizeState(data = {}) {
  return {
    vocabProgress: data.vocabProgress ?? {},
    irregularProgress: data.irregularProgress ?? {},
    writingsCount: data.writingsCount ?? {},
    examScores: data.examScores ?? {},
    errorLog: Array.isArray(data.errorLog) ? data.errorLog : [],
    attempts: Array.isArray(data.attempts) ? data.attempts : []
  };
}

export let userState = normalizeState();
export let session = { signedIn: false, ready: false, role: null, studentId: null, status: "Conectando…" };

let notify;
let stopAccess;
let stopStudent;
let studentRef;
let accessConfirmed = false;
let generation = 0;

function publish(changes, refresh = false) {
  session = { ...session, ...changes };
  notify(refresh);
}

export function isReadOnlyMode() {
  return !session.ready || session.role !== "student";
}

const studentIdentifier = /^[a-z0-9_-]{1,60}$/;
const privateSecret = /^[A-Za-z0-9_-]{24,128}$/;

export function needsStudentPassword(key) {
  return studentIdentifier.test(key.trim());
}

export async function connectWithKey(key, password = "") {
  const cleanKey = key.trim();
  const complete = /^([a-z0-9_-]{1,60})\.(alumno|profesor)\.([A-Za-z0-9_-]{24,128})$/.exec(cleanKey);
  let account;
  let secret;
  if (complete) {
    const [, id, role, value] = complete;
    account = `${id}.${role}`;
    secret = value;
  } else if (needsStudentPassword(cleanKey)) {
    if (!privateSecret.test(password)) throw new Error("Introduce tu contraseña privada de alumna o alumno.");
    account = `${cleanKey}.alumno`;
    secret = password;
  } else {
    throw new Error("Introduce tu identificador de alumno o una clave de acceso completa.");
  }

  try {
    const email = account === "maria_b2_cambridge.alumno"
      ? "maria_b2@studyhub.alumn"
      : `${account}@access.studyhub.invalid`;
    await signInWithEmailAndPassword(auth, email, secret);
  } catch (error) {
    throw new Error(error.code === "auth/network-request-failed"
      ? "No se pudo conectar con Firebase. Inténtalo de nuevo."
      : "La clave no se pudo validar. Comprueba el acceso con la academia.");
  }
}

export function disconnect() {
  return signOut(auth);
}

export function initCloudSync(callback) {
  notify = callback;
  onAuthStateChanged(auth, user => {
    const current = ++generation;
    stopAccess?.();
    stopStudent?.();
    stopStudent = undefined;
    studentRef = undefined;
    accessConfirmed = false;
    userState = normalizeState();
    publish({
      signedIn: Boolean(user),
      ready: false,
      role: null,
      studentId: null,
      status: user ? "Conectando…" : "Sin sesión"
    });

    if (!user) return;
    stopAccess = onSnapshot(doc(db, "b2_access", user.uid), { includeMetadataChanges: true }, snapshot => {
      if (current !== generation) return;
      if (snapshot.metadata.fromCache) {
        accessConfirmed = false;
        publish({ ready: false, status: "Esperando conexión…" });
        return;
      }

      const access = snapshot.data();
      if (!access || !/^[a-z0-9_-]{1,60}$/.test(access.studentId) ||
          !["student", "teacher"].includes(access.role)) {
        accessConfirmed = false;
        stopStudent?.();
        stopStudent = undefined;
        studentRef = undefined;
        userState = normalizeState();
        publish({ ready: false, role: null, studentId: null, status: "Clave sin acceso asignado" });
        return;
      }

      const sameAccess = studentRef?.id === access.studentId && session.role === access.role;
      if (accessConfirmed && sameAccess && stopStudent) return;
      stopStudent?.();
      accessConfirmed = true;
      const ref = doc(db, "b2_students", access.studentId);
      studentRef = ref;
      const role = access.role;
      publish({ ready: false, role, studentId: ref.id, status: "Cargando progreso…" });
      stopStudent = onSnapshot(ref, { includeMetadataChanges: true }, progress => {
        if (current !== generation || studentRef !== ref) return;
        if (!accessConfirmed || progress.metadata.fromCache || progress.metadata.hasPendingWrites) {
          publish({ ready: false, status: "Esperando datos confirmados…" });
          return;
        }
        userState = normalizeState(progress.data());
        publish({ ready: true, status: role === "teacher" ? "Solo lectura (Profesor)" : "Conectado" }, true);
      }, () => {
        if (current === generation && studentRef === ref) {
          publish({ ready: false, status: "No se pudo consultar el progreso" });
        }
      });
    }, () => {
      if (current !== generation) return;
      accessConfirmed = false;
      stopStudent?.();
      studentRef = undefined;
      publish({ ready: false, role: null, studentId: null, status: "No se pudo comprobar el acceso" });
    });
  });
}

export async function updateProgress(change) {
  if (isReadOnlyMode() || !studentRef) return false;
  const ref = studentRef;
  const current = generation;
  try {
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      if (current !== generation || ref !== studentRef || isReadOnlyMode()) {
        throw new Error("La sesión de estudio ha cambiado.");
      }
      const patch = change(normalizeState(snapshot.data()));
      transaction.set(ref, patch, { mergeFields: Object.keys(patch) });
    });
    return current === generation && ref === studentRef;
  } catch (error) {
    if (current === generation && ref === studentRef) {
      publish({ status: error.message === "El historial ha alcanzado su límite."
        ? error.message
        : "No se guardó el cambio. Vuelve a intentarlo." });
    }
    return false;
  }
}
