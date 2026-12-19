import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { collection, getFirestore, doc, onSnapshot, runTransaction, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { firebaseConfig } from "./firebase-config.js";
import { vocabularyKey, vocabularyList } from "../data/vocabulary.js";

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
export let personalVocabulary = [];
export let personalVocabularyStatus = "loading";
export let session = { signedIn: false, ready: false, role: null, studentId: null, status: "Conectando…" };

let notify;
let stopAccess;
let stopStudent;
let stopVocabulary;
let studentRef;
let accessConfirmed = false;
let generation = 0;

function clearVocabulary() {
  stopVocabulary?.();
  stopVocabulary = undefined;
  personalVocabulary = [];
  personalVocabularyStatus = "loading";
}

function publish(changes, refresh = false) {
  session = { ...session, ...changes };
  notify(refresh);
}

export function isReadOnlyMode() {
  return !session.ready || session.role !== "student";
}

const studentIdentifier = /^[a-z0-9_-]{1,60}$/;
const teacherIdentifier = /^[a-z0-9_-]{1,60}\.profesor$/;
const mariaStudentAccount = "maria_b2_cambridge.alumno";
const mariaTeacherAccount = "maria_b2_cambridge.profesor";
const accountEmails = new Map([
  [mariaStudentAccount, "maria_b2@studyhub.alumn"],
  [mariaTeacherAccount, "maria_b2@studyhub.teacher"]
]);
const accountAliases = new Map([
  ...Array.from(accountEmails, ([account, email]) => [email, account]),
  ["maria_b2_profesor", mariaTeacherAccount]
]);

function accountForIdentifier(key) {
  const cleanKey = key.trim().toLowerCase();
  const alias = accountAliases.get(cleanKey);
  if (alias) return alias;
  if (teacherIdentifier.test(cleanKey)) return cleanKey;
  if (studentIdentifier.test(cleanKey)) return `${cleanKey}.alumno`;
  return null;
}

export function needsPassword(key) {
  return accountForIdentifier(key) !== null;
}

export async function connectWithKey(key, password = "") {
  const cleanKey = key.trim();
  const complete = /^([a-z0-9_-]{1,60})\.(alumno|profesor)\.([A-Za-z0-9_-]{1,128})$/.exec(cleanKey);
  let account;
  let secret;
  if (complete) {
    const [, id, role, value] = complete;
    account = `${id}.${role}`;
    secret = value;
  } else {
    account = accountForIdentifier(cleanKey);
    if (!account) throw new Error("Introduce tu identificador, correo de acceso o clave completa.");
    if (!password) throw new Error("Introduce tu contraseña de Firebase.");
    secret = password;
  }

  const email = accountEmails.get(account) ?? `${account}@access.studyhub.invalid`;
  try {
    await signInWithEmailAndPassword(auth, email, secret);
  } catch (error) {
    const messages = {
      "auth/network-request-failed": "No se pudo conectar con Firebase. Inténtalo de nuevo.",
      "auth/operation-not-allowed": "Activa Correo electrónico/contraseña en Firebase Authentication.",
      "auth/too-many-requests": "Firebase bloqueó temporalmente los intentos. Espera y vuelve a probar.",
      "auth/unauthorized-domain": "Autoriza el dominio de Study Hub en Firebase Authentication.",
      "auth/user-disabled": "La cuenta está desactivada en Firebase Authentication."
    };
    throw new Error(messages[error.code] ?? "Firebase no pudo validar la cuenta y la contraseña. Comprueba los datos en Authentication.");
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
    clearVocabulary();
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
        clearVocabulary();
        stopStudent = undefined;
        studentRef = undefined;
        userState = normalizeState();
        publish({ ready: false, role: null, studentId: null, status: "Clave sin acceso asignado" });
        return;
      }

      const sameAccess = studentRef?.id === access.studentId && session.role === access.role;
      if (accessConfirmed && sameAccess && stopStudent) return;
      stopStudent?.();
      clearVocabulary();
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
      stopVocabulary = onSnapshot(collection(ref, "personal_vocabulary"), { includeMetadataChanges: true }, words => {
        if (current !== generation || studentRef !== ref ||
            words.metadata.fromCache || words.metadata.hasPendingWrites) return;
        personalVocabulary = words.docs.map(item => ({ ...item.data(), id: item.id }))
          .sort((a, b) => b.createdAt.toMillis() - a.createdAt.toMillis());
        personalVocabularyStatus = "ready";
        if (session.ready) notify(true);
      }, () => {
        if (current !== generation || studentRef !== ref) return;
        personalVocabulary = [];
        personalVocabularyStatus = "error";
        if (session.ready) notify(true);
      });
    }, () => {
      if (current !== generation) return;
      accessConfirmed = false;
      stopStudent?.();
      clearVocabulary();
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

export async function addPersonalWord(fields) {
  const ref = studentRef;
  if (isReadOnlyMode() || !ref) throw new Error("Conecta como alumna para añadir vocabulario.");
  const term = fields.term.trim();
  const meaning = fields.meaning.trim();
  const type = fields.type.trim();
  const topic = fields.topic.trim();
  const example = fields.example.trim();
  if (!term || term.length > 100 || !meaning || meaning.length > 240 ||
      !type || type.length > 60 || !topic || topic.length > 80 || example.length > 300) {
    throw new Error("Revisa la palabra, el significado y el tema.");
  }

  if (term.includes("/") || /\s+vs\.?\s+/i.test(term)) {
    throw new Error("Escribe una sola palabra o expresión por ficha.");
  }

  const key = vocabularyKey(term);
  const typeKey = vocabularyKey(type);
  if (vocabularyList.some(word => vocabularyKey(word.type) === typeKey &&
      [word.term, word.term.replace(/\([^)]*\)/g, "")].some(form => vocabularyKey(form) === key))) {
    throw new Error("Esa entrada ya está en el diccionario con el mismo tipo.");
  }

  const id = `personal-${encodeURIComponent(JSON.stringify([key, typeKey]))}`;
  if (id.length > 1450) throw new Error("Escribe una palabra o una expresión más corta.");
  const wordRef = doc(ref, "personal_vocabulary", id);
  const current = generation;
  await runTransaction(db, async transaction => {
    const existing = await transaction.get(wordRef);
    if (current !== generation || ref !== studentRef || isReadOnlyMode()) {
      throw new Error("La sesión de estudio ha cambiado.");
    }
    if (existing.exists()) throw new Error("Ya guardaste esa entrada con el mismo tipo.");
    transaction.set(wordRef, { term, meaning, type, topic, example, createdAt: serverTimestamp() });
  });
}
