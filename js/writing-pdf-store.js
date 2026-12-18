import { Bytes, doc, getDocFromServer, getFirestore, runTransaction, writeBatch } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";
import { session } from "./store.js";

const types = ["essay", "review", "report", "email", "article"];
const chunkSize = 640 * 1024;
const maxChunks = 8;
const maxBytes = chunkSize * maxChunks;

function documentFor(type) {
  if (!session.ready || session.role !== "student" || !session.studentId) {
    throw new Error("Conecta con tu cuenta de alumna para acceder a las estructuras.");
  }
  if (!types.includes(type)) throw new Error("Selecciona un tipo de Writing.");
  return doc(getFirestore(), "b2_students", session.studentId, "writing_pdfs", type);
}

function checkSession(ref) {
  if (!session.ready || session.role !== "student" || session.studentId !== ref.parent.parent.id) {
    throw new Error("La sesión de estudio ha cambiado.");
  }
}

function chunkRef(ref, index) {
  return doc(ref, "chunks", String(index));
}

export async function writingPdfInfo(type) {
  const ref = documentFor(type);
  const snapshot = await getDocFromServer(ref);
  checkSession(ref);
  return snapshot.exists() ? snapshot.data() : null;
}

export async function saveWritingPdf(type, file) {
  const ref = documentFor(type);
  if (!file || !/.+\.pdf$/i.test(file.name)) throw new Error("Selecciona un archivo PDF.");
  if (!file.size || file.size > maxBytes) throw new Error("El PDF debe ocupar como máximo 5 MiB.");
  const content = new Uint8Array(await file.arrayBuffer());
  const header = new TextDecoder().decode(content.subarray(0, 8));
  if (!header.startsWith("%PDF-")) throw new Error("El archivo seleccionado no parece un PDF.");
  checkSession(ref);

  const chunkCount = Math.ceil(content.length / chunkSize);
  const name = file.name.length > 200 ? `${file.name.slice(0, 196)}.pdf` : file.name;
  const batch = writeBatch(ref.firestore);
  batch.set(ref, { name, size: content.length, chunkCount });
  for (let index = 0; index < maxChunks; index++) {
    const chunk = chunkRef(ref, index);
    if (index < chunkCount) {
      batch.set(chunk, { data: Bytes.fromUint8Array(content.subarray(index * chunkSize, (index + 1) * chunkSize)) });
    } else {
      batch.delete(chunk);
    }
  }
  await batch.commit();
}

export async function downloadWritingPdf(type) {
  const ref = documentFor(type);
  const file = await runTransaction(ref.firestore, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error("Ese tipo de Writing ya no tiene un PDF guardado.");
    const { name, size, chunkCount } = snapshot.data();
    if (!Number.isInteger(chunkCount) || chunkCount < 1 || chunkCount > maxChunks) {
      throw new Error("No se pudo reconstruir el PDF.");
    }
    const chunks = await Promise.all(Array.from({ length: chunkCount }, async (_, index) => {
      const chunk = await transaction.get(chunkRef(ref, index));
      const data = chunk.data()?.data;
      if (!data) throw new Error("Falta una parte del archivo. Vuelve a subir el PDF.");
      return data.toUint8Array();
    }));
    const blob = new Blob(chunks, { type: "application/pdf" });
    if (blob.size !== size) throw new Error("El archivo está incompleto. Vuelve a subir el PDF.");
    return { name, blob };
  });
  checkSession(ref);
  return file;
}

export async function removeWritingPdf(type) {
  const ref = documentFor(type);
  const batch = writeBatch(ref.firestore);
  batch.delete(ref);
  for (let index = 0; index < maxChunks; index++) batch.delete(chunkRef(ref, index));
  await batch.commit();
}
