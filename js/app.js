import { initializeViewer, resetCamera } from "./viewer.js";
import { importGLB, exportGLB } from "./glbManager.js";

const elements = {
  importButton: document.getElementById("importButton"),
  welcomeImport: document.getElementById("welcomeImport"),
  modelInput: document.getElementById("modelInput"),
  resetCamera: document.getElementById("resetCamera"),
  exportButton: document.getElementById("exportButton"),
  welcome: document.getElementById("welcome"),
  modelInfo: document.getElementById("modelInfo"),
  statusMessage: document.getElementById("statusMessage"),
  statusDot: document.getElementById("statusDot"),
  projectStatus: document.getElementById("projectStatus")
};

let modelLoaded = false;
let busy = false;

function setStatus(message, type = "normal") {
  elements.statusMessage.textContent = message;
  elements.statusDot.className = "status-dot";
  if (type === "ready") elements.statusDot.classList.add("ready");
  if (type === "error") elements.statusDot.classList.add("error");
}

function setBusy(value) {
  busy = value;
  elements.importButton.disabled = value;
  elements.welcomeImport.disabled = value;
  elements.exportButton.disabled = value || !modelLoaded;
  elements.resetCamera.disabled = value || !modelLoaded;
}

function openFilePicker() {
  if (!busy) elements.modelInput.click();
}

elements.importButton.addEventListener("click", openFilePicker);
elements.welcomeImport.addEventListener("click", openFilePicker);

elements.modelInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  setBusy(true);
  setStatus("Carregando modelo…");
  try {
    const info = await importGLB(file);
    modelLoaded = true;
    elements.welcome.hidden = true;
    elements.modelInfo.hidden = false;
    const animationText = info.animationCount ? ` · ${info.animationCount} animação(ões)` : "";
    elements.modelInfo.textContent = `${info.name} · ${info.meshCount} malha(s)${animationText}`;
    elements.projectStatus.textContent = info.name;
    setStatus("Modelo carregado com sucesso.", "ready");
  } catch (error) {
    console.error("Falha ao importar GLB:", error);
    setStatus(error.message || "Não foi possível importar o modelo.", "error");
  } finally {
    elements.modelInput.value = "";
    setBusy(false);
  }
});

elements.resetCamera.addEventListener("click", () => {
  if (modelLoaded) {
    resetCamera();
    setStatus("Visualização enquadrada.", "ready");
  }
});

elements.exportButton.addEventListener("click", async () => {
  if (!modelLoaded || busy) return;
  setBusy(true);
  setStatus("Preparando arquivo GLB…");
  try {
    const result = await exportGLB("DFS_Model.glb");
    const sizeMB = (result.bytes / (1024 * 1024)).toFixed(2);
    setStatus(`Exportação concluída · ${sizeMB} MB`, "ready");
  } catch (error) {
    console.error("Falha ao exportar GLB:", error);
    setStatus(error.message || "Não foi possível exportar o modelo.", "error");
  } finally {
    setBusy(false);
  }
});

try {
  initializeViewer();
  setStatus("Visualizador pronto. Importe um arquivo GLB.", "ready");
} catch (error) {
  console.error("Falha ao inicializar visualizador:", error);
  setStatus(error.message || "Falha ao iniciar o visualizador 3D.", "error");
  elements.importButton.disabled = true;
  elements.welcomeImport.disabled = true;
}