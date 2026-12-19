import { writingNames } from "./practice-log.js";
import { writingPdfInfo, saveWritingPdf, downloadWritingPdf, removeWritingPdf } from "../writing-pdf-store.js";

export function renderWritingPdf() {
  return `<section class="card" id="writing-pdf">
    <h3>Mis estructuras de Writing</h3>
    <p class="muted">Guarda un PDF por tipo de texto (máx. 5 MiB por archivo).</p>
    <form class="practice-form">
      <label>Tipo de texto
        <select name="writingType">${Object.entries(writingNames).map(([id, title]) =>
          `<option value="${id}">${title}</option>`).join("")}</select>
      </label>
      <p class="muted" data-file-info role="status"></p>
      <label>Estructura en PDF <input type="file" name="writingFile" accept=".pdf,application/pdf" required></label>
      <div class="attempt-actions">
        <button class="btn-primary" type="submit">Guardar PDF</button>
        <button class="btn-secondary" type="button" data-preview hidden>Ver PDF</button>
        <button class="btn-secondary" type="button" data-download hidden>Descargar PDF</button>
        <button class="btn-secondary" type="button" data-remove hidden>Quitar PDF</button>
      </div>
      <a data-preview-link target="_blank" rel="noopener noreferrer" hidden>Abrir PDF en otra pestaña</a>
      <p class="form-feedback" data-feedback role="status"></p>
    </form>
  </section>`;
}

export function bindWritingPdf(container) {
  const form = container.querySelector("#writing-pdf form");
  const type = form.elements.writingType;
  const input = form.elements.writingFile;
  const submit = form.querySelector('[type="submit"]');
  const preview = form.querySelector("[data-preview]");
  const previewLink = form.querySelector("[data-preview-link]");
  const download = form.querySelector("[data-download]");
  const remove = form.querySelector("[data-remove]");
  const info = form.querySelector("[data-file-info]");
  const feedback = form.querySelector("[data-feedback]");
  let currentFile;
  let request = 0;
  let busy = false;
  let fileLoaded = false;
  let fallbackUrl;

  function clearPreviewLink() {
    if (fallbackUrl) URL.revokeObjectURL(fallbackUrl);
    fallbackUrl = undefined;
    previewLink.removeAttribute("href");
    previewLink.hidden = true;
  }

  async function loadFile() {
    const current = ++request;
    currentFile = null;
    fileLoaded = false;
    clearPreviewLink();
    preview.hidden = true;
    download.hidden = true;
    remove.hidden = true;
    submit.disabled = true;
    info.textContent = "Buscando tu PDF…";
    try {
      const file = await writingPdfInfo(type.value);
      if (current !== request || !form.isConnected) return;
      currentFile = file;
      fileLoaded = true;
      info.textContent = file?.name ?? "Aún no tienes un PDF para este tipo de texto.";
      submit.textContent = file ? "Reemplazar PDF" : "Guardar PDF";
      preview.hidden = !file;
      download.hidden = !file;
      remove.hidden = !file;
      submit.disabled = busy;
    } catch (error) {
      if (current !== request || !form.isConnected) return;
      info.textContent = error.code === "permission-denied"
        ? "Firebase no permite consultar los PDF. Comprueba que se han publicado las reglas nuevas."
        : "No se pudo consultar el PDF. Cambia de tipo de texto o recarga la sección.";
    }
  }

  async function perform(action, message, refresh = false) {
    if (busy) return;
    busy = true;
    [type, input, submit, preview, download, remove].forEach(field => { field.disabled = true; });
    feedback.textContent = "Procesando…";
    try {
      const actionMessage = await action();
      if (!form.isConnected) return;
      feedback.textContent = actionMessage ?? message;
      if (refresh) {
        input.value = "";
        await loadFile();
      }
    } catch (error) {
      feedback.textContent = error.code ? "No se pudo completar la operación en Firebase." : error.message;
    } finally {
      busy = false;
      [type, input, preview, download, remove].forEach(field => { field.disabled = false; });
      submit.disabled = !fileLoaded;
    }
  }

  type.addEventListener("change", () => {
    input.value = "";
    feedback.textContent = "";
    loadFile();
  });
  form.addEventListener("submit", event => {
    event.preventDefault();
    if (currentFile && !confirm("¿Reemplazar el PDF guardado para este tipo de Writing?")) return;
    perform(() => saveWritingPdf(type.value, input.files[0]), "PDF guardado.", true);
  });
  preview.addEventListener("click", () => perform(async () => {
    clearPreviewLink();
    // Open during the click so the browser allows the new tab while Firebase loads the file.
    const tab = window.open("about:blank", "_blank");
    if (tab) {
      tab.opener = null;
      tab.document.title = "Study Hub · PDF";
      tab.document.body.textContent = "Abriendo tu PDF…";
    }

    try {
      const { blob } = await downloadWritingPdf(type.value);
      if (!form.isConnected) {
        tab?.close();
        return;
      }
      if (tab?.closed) return "Cerraste la pestaña del PDF.";
      const url = URL.createObjectURL(blob);
      if (!tab) {
        fallbackUrl = url;
        previewLink.href = url;
        previewLink.hidden = false;
        previewLink.focus();
        window.setTimeout(() => {
          if (fallbackUrl === url) clearPreviewLink();
        }, 120000);
        return "Pulsa «Abrir PDF en otra pestaña».";
      }

      try {
        tab.location.replace(url);
      } catch (error) {
        URL.revokeObjectURL(url);
        throw error;
      }
      const checkTab = window.setInterval(() => {
        if (!tab.closed) return;
        window.clearInterval(checkTab);
        URL.revokeObjectURL(url);
      }, 10000);
    } catch (error) {
      tab?.close();
      throw error;
    }
  }, "PDF abierto."));
  download.addEventListener("click", () => perform(async () => {
    const { name, blob } = await downloadWritingPdf(type.value);
    if (!form.isConnected) return;
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }, "Descarga preparada."));
  remove.addEventListener("click", () => {
    if (confirm("¿Quitar este PDF de tus estructuras?")) {
      perform(() => removeWritingPdf(type.value), "PDF quitado.", true);
    }
  });
  loadFile();
}
