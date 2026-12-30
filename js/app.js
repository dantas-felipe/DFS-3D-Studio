import { initializeViewer, resetCamera, setTransformMode, clearSelection, selectObject, getModelParts, getSelectedObject, getModelGroups, getModelHierarchy, createModelGroup, ungroupModelGroup } from "./viewer.js?v=20261230-10";
import { importGLB, exportGLB } from "./glbManager.js";
import { createPrimitive } from "./primitiveFactory.js?v=20261230-11";

const elements = {
  importButton: document.getElementById("importButton"),
  welcomeImport: document.getElementById("welcomeImport"),
  modelInput: document.getElementById("modelInput"),
  primitiveType: document.getElementById("primitiveType"),
  primitiveX: document.getElementById("primitiveX"),
  primitiveY: document.getElementById("primitiveY"),
  primitiveZ: document.getElementById("primitiveZ"),
  addPrimitive: document.getElementById("addPrimitive"),
  partName: document.getElementById("partName"),
  renamePart: document.getElementById("renamePart"),
  duplicatePart: document.getElementById("duplicatePart"),
  mirrorAxis: document.getElementById("mirrorAxis"),
  mirrorPart: document.getElementById("mirrorPart"),
  deletePart: document.getElementById("deletePart"),
  createGroup: document.getElementById("createGroup"),
  groupsList: document.getElementById("groupsList"),
  hierarchyList: document.getElementById("hierarchyList"),
  ungroupButton: document.getElementById("ungroupButton"),
  materialColor: document.getElementById("materialColor"),
  materialRoughness: document.getElementById("materialRoughness"),
  materialMetalness: document.getElementById("materialMetalness"),
  materialOpacity: document.getElementById("materialOpacity"),
  roughnessValue: document.getElementById("roughnessValue"),
  metalnessValue: document.getElementById("metalnessValue"),
  opacityValue: document.getElementById("opacityValue"),
  applyMaterial: document.getElementById("applyMaterial"),
  resetMaterial: document.getElementById("resetMaterial"),
  resetCamera: document.getElementById("resetCamera"),
  moveMode: document.getElementById("moveMode"),
  rotateMode: document.getElementById("rotateMode"),
  scaleMode: document.getElementById("scaleMode"),
  clearSelection: document.getElementById("clearSelection"),
  selectionInfo: document.getElementById("selectionInfo"),
  partsList: document.getElementById("partsList"),
  positionX: document.getElementById("positionX"),
  positionY: document.getElementById("positionY"),
  positionZ: document.getElementById("positionZ"),
  rotationX: document.getElementById("rotationX"),
  rotationY: document.getElementById("rotationY"),
  rotationZ: document.getElementById("rotationZ"),
  scaleX: document.getElementById("scaleX"),
  scaleY: document.getElementById("scaleY"),
  scaleZ: document.getElementById("scaleZ"),
  applyTransform: document.getElementById("applyTransform"),
  resetTransform: document.getElementById("resetTransform"),
  exportButton: document.getElementById("exportButton"),
  generateFromImage: document.getElementById("generateFromImage"),
  welcome: document.getElementById("welcome"),
  modelInfo: document.getElementById("modelInfo"),
  statusMessage: document.getElementById("statusMessage"),
  statusDot: document.getElementById("statusDot"),
  projectStatus: document.getElementById("projectStatus")
};
const transformInputs = [
  elements.positionX, elements.positionY, elements.positionZ,
  elements.rotationX, elements.rotationY, elements.rotationZ,
  elements.scaleX, elements.scaleY, elements.scaleZ
];
let modelLoaded = false;
let busy = false;
let partEntries = [];
let selectedPart = null;
let materialEditObject = null;
let materialBaseline = null;
let materialPreviewPending = false;
const groupingSelection = new Set();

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
  elements.addPrimitive.disabled = value;
  elements.exportButton.disabled = value || !modelLoaded;
  elements.resetCamera.disabled = value || !modelLoaded;
  for (const button of [elements.moveMode, elements.rotateMode, elements.scaleMode]) {
    button.disabled = value || !modelLoaded || !selectedPart;
  }
  elements.clearSelection.disabled = value || !selectedPart;
  elements.renamePart.disabled = value || !selectedPart;
  elements.duplicatePart.disabled = value || !selectedPart;
  elements.mirrorAxis.disabled = value || !selectedPart;
  elements.mirrorPart.disabled = value || !selectedPart;
  elements.deletePart.disabled = value || !selectedPart;
  elements.createGroup.disabled = value || groupingSelection.size < 2;
  elements.ungroupButton.disabled = value || !selectedPart?.userData?.dfsGroup;
  elements.partName.disabled = value || !selectedPart;
  for (const control of [elements.materialColor, elements.materialRoughness, elements.materialMetalness, elements.materialOpacity, elements.applyMaterial, elements.resetMaterial]) control.disabled = value || !selectedPart || getMaterials(selectedPart).length === 0;
  transformInputs.forEach((input) => { input.disabled = value || !modelLoaded; });
  elements.applyTransform.disabled = value || !modelLoaded;
  elements.resetTransform.disabled = value || !selectedPart;
}
function openFilePicker() {
  if (!busy) elements.modelInput.click();
}
function formatNumber(value) {
  return Number.isFinite(value) ? String(Number(value.toFixed(4))) : "0";
}
function refreshTransformFields(object) {
  if (!object) return;
  const values = [
    object.position.x, object.position.y, object.position.z,
    THREE_DEG(object.rotation.x), THREE_DEG(object.rotation.y), THREE_DEG(object.rotation.z),
    object.scale.x, object.scale.y, object.scale.z
  ];
  transformInputs.forEach((input, index) => { input.value = formatNumber(values[index]); });
}
function updateSelection(object) {
  if (materialEditObject && materialEditObject !== object) restoreMaterialBaseline();
  selectedPart = object || null;
  const hasSelection = Boolean(object);
  const selectedEntry = partEntries.find((entry) => entry.object === object);
  elements.selectionInfo.textContent = hasSelection
    ? (selectedEntry?.label || object.name || "Peça sem nome")
    : "Nenhuma peça selecionada";
  elements.partName.value = hasSelection ? (object.name || "") : "";
  elements.clearSelection.disabled = !hasSelection || busy;
  elements.renamePart.disabled = !hasSelection || busy;
  elements.duplicatePart.disabled = !hasSelection || busy;
  elements.mirrorAxis.disabled = !hasSelection || busy;
  elements.mirrorPart.disabled = !hasSelection || busy;
  elements.deletePart.disabled = !hasSelection || busy;
  elements.partName.disabled = !hasSelection || busy;
  elements.ungroupButton.disabled = !object?.userData?.dfsGroup || busy;
  const hasEditableMaterial = hasSelection && getMaterials(object).length > 0;
  for (const control of [elements.materialColor, elements.materialRoughness, elements.materialMetalness, elements.materialOpacity, elements.applyMaterial, elements.resetMaterial]) {
    control.disabled = !hasEditableMaterial || busy;
  }
  for (const button of [elements.moveMode, elements.rotateMode, elements.scaleMode]) {
    button.disabled = !modelLoaded || !hasSelection || busy;
  }
  transformInputs.forEach((input) => { input.disabled = !modelLoaded || busy; });
  elements.applyTransform.disabled = !modelLoaded || busy;
  elements.resetTransform.disabled = !hasSelection || busy;
  if (hasSelection) {
    refreshTransformFields(object);
    if (hasEditableMaterial && materialEditObject !== object) beginMaterialEdit(object);
    setStatus(object.userData?.dfsGroup ? "Grupo selecionado. As transformações serão aplicadas ao conjunto." : "Peça selecionada. Transforme visualmente ou informe valores numéricos.", "ready");
  }
  for (const button of elements.partsList.querySelectorAll(".part-item")) {
    const isSelected = Number(button.dataset.partIndex) >= 0 && partEntries[Number(button.dataset.partIndex)]?.object === object;
    button.classList.toggle("selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  }
  for (const button of elements.groupsList.querySelectorAll(".group-item")) {
    const isSelected = button.textContent === object?.name && object?.userData?.dfsGroup === true;
    button.classList.toggle("selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  }
  for (const button of elements.hierarchyList.querySelectorAll(".hierarchy-item")) {
    const isSelected = button._dfsObject === object;
    button.classList.toggle("selected", isSelected);
    button.setAttribute("aria-pressed", String(isSelected));
  }
}
function getMaterialTargets(object) {
  if (!object) return [];
  const targets = [];
  object.traverse((child) => {
    if (child.material) targets.push(child);
  });
  return targets;
}
function getMaterials(object) {
  return getMaterialTargets(object).flatMap((target) =>
    Array.isArray(target.material) ? target.material : [target.material]
  );
}
function refreshMaterialFields(object) {
  const material = getMaterials(object)[0];
  if (!material) {
    elements.materialColor.value = "#ffffff";
    elements.materialRoughness.value = "0.5";
    elements.materialMetalness.value = "0";
    elements.materialOpacity.value = "1";
  } else {
    elements.materialColor.value = material.color?.getHexString ? "#" + material.color.getHexString() : "#ffffff";
    elements.materialRoughness.value = String(Number.isFinite(material.roughness) ? material.roughness : 0.5);
    elements.materialMetalness.value = String(Number.isFinite(material.metalness) ? material.metalness : 0);
    elements.materialOpacity.value = String(Number.isFinite(material.opacity) ? material.opacity : 1);
  }
  updateMaterialLabels();
}
function beginMaterialEdit(object) {
  materialEditObject = object;
  materialBaseline = getMaterialTargets(object).map((target) => ({
    object: target,
    wasArray: Array.isArray(target.material),
    materials: (Array.isArray(target.material) ? target.material : [target.material]).map((material) => material.clone())
  }));
  materialPreviewPending = false;
  refreshMaterialFields(object);
}
function restoreMaterialBaseline() {
  if (materialEditObject && materialBaseline?.length) {
    for (const entry of materialBaseline) {
      entry.object.material = entry.wasArray
        ? entry.materials.map((material) => material.clone())
        : entry.materials[0].clone();
    }
  }
  materialEditObject = null;
  materialBaseline = null;
  materialPreviewPending = false;
}
function updateMaterialLabels() {
  elements.roughnessValue.textContent = Number(elements.materialRoughness.value).toFixed(2);
  elements.metalnessValue.textContent = Number(elements.materialMetalness.value).toFixed(2);
  elements.opacityValue.textContent = Number(elements.materialOpacity.value).toFixed(2);
}
function previewSelectedMaterial() {
  const object = getSelectedObject();
  if (!object) return;
  if (materialEditObject !== object) beginMaterialEdit(object);
  if (!materialBaseline?.length) {
    setStatus("O grupo ou peça selecionada não possui materiais editáveis.", "error");
    return;
  }
  for (const entry of materialBaseline) {
    const materials = entry.materials.map((base) => {
      const material = base.clone();
      if (material.color) material.color.set(elements.materialColor.value);
      if ("roughness" in material) material.roughness = Number(elements.materialRoughness.value);
      if ("metalness" in material) material.metalness = Number(elements.materialMetalness.value);
      material.opacity = Number(elements.materialOpacity.value);
      material.transparent = material.opacity < 1;
      material.depthWrite = !material.transparent;
      material.needsUpdate = true;
      return material;
    });
    entry.object.material = entry.wasArray ? materials : materials[0];
  }
  materialPreviewPending = true;
  setStatus(object.userData?.dfsGroup
    ? "Pré-visualização ativa em todas as peças do grupo. Toque em Aplicar material para confirmar."
    : "Pré-visualização ativa. Toque em Aplicar material para confirmar.", "normal");
}
function applySelectedMaterial() {
  const object = getSelectedObject();
  if (!object || !materialPreviewPending) return;
  materialBaseline = getMaterialTargets(object).map((target) => ({
    object: target,
    wasArray: Array.isArray(target.material),
    materials: (Array.isArray(target.material) ? target.material : [target.material]).map((material) => material.clone())
  }));
  materialPreviewPending = false;
  setStatus(object.userData?.dfsGroup
    ? "Material confirmado para todas as peças do grupo."
    : "Material confirmado para a peça selecionada.", "ready");
}
function resetSelectedMaterial() {
  if (!getSelectedObject()) return;
  elements.materialColor.value = "#9aa8b9";
  elements.materialRoughness.value = "0.5";
  elements.materialMetalness.value = "0";
  elements.materialOpacity.value = "1";
  updateMaterialLabels();
  previewSelectedMaterial();
}
function renderPartsList() {
  partEntries = getModelParts();
  elements.partsList.replaceChildren();
  if (!partEntries.length) {
    const empty = document.createElement("div");
    empty.className = "parts-empty";
    empty.textContent = "Nenhuma malha editável encontrada.";
    elements.partsList.append(empty);
    renderGroupsList();
    renderHierarchy();
    elements.createGroup.disabled = true;
    return;
  }
  partEntries.forEach((entry, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "part-item";
    button.dataset.partIndex = String(index);
    button.textContent = entry.label;
    button.setAttribute("aria-pressed", "false");
    button.addEventListener("click", () => selectObject(entry.object));
    const row = document.createElement("div");
    row.className = "part-row";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "group-part-check";
    checkbox.checked = groupingSelection.has(entry.object);
    checkbox.setAttribute("aria-label", "Incluir " + entry.label + " no grupo");
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) groupingSelection.add(entry.object);
      else groupingSelection.delete(entry.object);
      elements.createGroup.disabled = groupingSelection.size < 2 || busy;
    });
    row.append(checkbox, button);
    elements.partsList.append(row);
  });
  renderGroupsList();
  renderHierarchy();
  elements.createGroup.disabled = groupingSelection.size < 2 || busy;
}
function renderHierarchy() {
  const roots = getModelHierarchy();
  elements.hierarchyList.replaceChildren();
  if (!roots.length) {
    const empty = document.createElement("div");
    empty.className = "parts-empty";
    empty.textContent = "A cena ainda não possui objetos.";
    elements.hierarchyList.append(empty);
    return;
  }
  const appendNode = (node, depth = 0) => {
    const object = node.object;
    const row = document.createElement("div");
    row.className = "hierarchy-row";
    row.style.paddingLeft = (depth * 12) + "px";
    const visibility = document.createElement("input");
    visibility.type = "checkbox";
    visibility.className = "hierarchy-visibility";
    visibility.checked = object.visible;
    visibility.title = object.visible ? "Ocultar objeto" : "Mostrar objeto";
    visibility.setAttribute("aria-label", (object.visible ? "Ocultar " : "Mostrar ") + (object.name || "objeto"));
    visibility.addEventListener("change", () => {
      object.visible = visibility.checked;
      visibility.title = object.visible ? "Ocultar objeto" : "Mostrar objeto";
      setStatus(object.visible ? "Objeto visível na cena." : "Objeto ocultado; ele não será incluído na exportação GLB.", "ready");
    });
    const button = document.createElement("button");
    button.type = "button";
    button.className = "part-item hierarchy-item" + (object === selectedPart ? " selected" : "");
    button.textContent = (object.isGroup ? "▣ " : object.isMesh || object.isSkinnedMesh ? "◈ " : "◇ ") + (object.name || (object.isGroup ? "Grupo sem nome" : "Objeto sem nome"));
    button.setAttribute("aria-pressed", String(object === selectedPart));
    button._dfsObject = object;
    button.addEventListener("click", () => selectObject(object));
    row.append(visibility, button);
    elements.hierarchyList.append(row);
    node.children.forEach((child) => appendNode(child, depth + 1));
  };
  roots.forEach((node) => appendNode(node));
}
function renderGroupsList() {
  const groups = getModelGroups();
  elements.groupsList.replaceChildren();
  if (!groups.length) {
    const empty = document.createElement("div");
    empty.className = "parts-empty";
    empty.textContent = "Nenhum grupo criado.";
    elements.groupsList.append(empty);
    return;
  }
  groups.forEach((group) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "part-item group-item" + (group === selectedPart ? " selected" : "");
    button.textContent = group.name || "Grupo";
    button.setAttribute("aria-pressed", String(group === selectedPart));
    button.addEventListener("click", () => selectObject(group));
    elements.groupsList.append(button);
  });
}
function createSelectedGroup() {
  const chosen = [...groupingSelection].filter((object) => object.parent);
  if (chosen.length < 2) {
    setStatus("Marque pelo menos duas peças na lista.", "error");
    return;
  }
  if (materialPreviewPending) {
    setStatus("Confirme o material antes de agrupar as peças.", "error");
    return;
  }
  try {
    const group = createModelGroup(chosen, "Grupo " + (getModelGroups().length + 1));
    groupingSelection.clear();
    renderPartsList();
    selectObject(group);
    updateSceneSummary();
    setStatus("Grupo criado. Agora você pode transformar o conjunto inteiro.", "ready");
  } catch (error) {
    setStatus(error.message, "error");
  }
}
function ungroupSelected() {
  const group = getSelectedObject();
  if (!group?.userData?.dfsGroup) return;
  try {
    ungroupModelGroup(group);
    groupingSelection.clear();
    renderPartsList();
    updateSceneSummary();
    setStatus("Grupo desfeito. As peças foram preservadas na cena.", "ready");
  } catch (error) {
    setStatus(error.message, "error");
  }
}
function activateMode(mode) {
  if (!modelLoaded || !selectedPart) return;
  setTransformMode(mode);
  const map = { translate: elements.moveMode, rotate: elements.rotateMode, scale: elements.scaleMode };
  for (const [key, button] of Object.entries(map)) {
    button.setAttribute("aria-pressed", String(key === mode));
  }
  setStatus(mode === "translate" ? "Modo mover ativado." : mode === "rotate" ? "Modo rotacionar ativado." : "Modo escalar ativado.", "ready");
}
function readFinite(input, label) {
  const normalized = input.value.trim().replace(",", ".");
  const value = Number(normalized);
  if (!normalized || !Number.isFinite(value)) throw new Error(`Valor inválido no campo ${label}.`);
  return value;
}
function applyNumericTransform() {
  const object = getSelectedObject();
  if (!object) {
    setStatus("Selecione uma peça antes de aplicar os valores.", "error");
    return;
  }
  try {
    const values = transformInputs.map((input, index) => readFinite(input, transformInputs[index].parentElement.firstChild.textContent.trim()));
    const scaleValues = values.slice(6, 9);
    if (scaleValues.some((value) => Math.abs(value) < 0.000001)) {
      throw new Error("Os valores de escala não podem ser zero. Valores negativos são permitidos para espelhamento.");
    }
    object.position.set(values[0], values[1], values[2]);
    object.rotation.set(THREE_RAD(values[3]), THREE_RAD(values[4]), THREE_RAD(values[5]));
    object.scale.set(scaleValues[0], scaleValues[1], scaleValues[2]);
    object.updateMatrix();
    object.updateMatrixWorld(true);
    refreshTransformFields(object);
    setStatus("Transformação numérica aplicada.", "ready");
  } catch (error) {
    setStatus(error.message, "error");
  }
}
function resetSelectedTransform() {
  const object = getSelectedObject();
  if (!object) return;
  object.position.set(0, 0, 0);
  object.rotation.set(0, 0, 0);
  object.scale.set(1, 1, 1);
  object.updateMatrix();
  object.updateMatrixWorld(true);
  refreshTransformFields(object);
  setStatus("Transformação da peça redefinida.", "ready");
}
function updateSceneSummary() {
  const count = getModelParts().length;
  modelLoaded = count > 0;
  elements.modelInfo.hidden = !modelLoaded;
  elements.modelInfo.textContent = modelLoaded ? "Cena 3D · " + count + " peça(s)" : "";
  elements.projectStatus.textContent = modelLoaded ? "Cena 3D" : "Nenhum modelo carregado";
  setBusy(false);
}
function renameSelectedPart() {
  if (!selectedPart) return;
  const name = elements.partName.value.trim();
  if (!name) {
    setStatus("Digite um nome válido para a peça.", "error");
    return;
  }
  selectedPart.name = name;
  renderPartsList();
  updateSelection(selectedPart);
  setStatus("Peça renomeada para " + name + ".", "ready");
}
function duplicateSelectedPart() {
  if (!selectedPart || !selectedPart.parent) return;
  const source = selectedPart;
  const duplicate = source.clone(true);
  duplicate.name = (source.name || "Peça") + " - cópia";
  duplicate.position.x += 0.5;
  source.parent.add(duplicate);
  duplicate.updateMatrix();
  duplicate.updateMatrixWorld(true);
  renderPartsList();
  selectObject(duplicate);
  updateSceneSummary();
  setStatus("Cópia criada. Você pode movê-la para montar o modelo.", "ready");
}
function mirrorSelectedPart() {
  if (!selectedPart || !selectedPart.parent) return;
  if (materialPreviewPending) {
    setStatus("Confirme o material antes de criar a cópia espelhada.", "error");
    return;
  }
  const source = selectedPart;
  const axis = elements.mirrorAxis.value;
  const duplicate = source.clone(true);
  duplicate.name = (source.name || "Peça") + " - espelhada";
  duplicate.position[axis] = -source.position[axis];
  duplicate.scale[axis] = -source.scale[axis];
  source.parent.add(duplicate);
  duplicate.updateMatrix();
  duplicate.updateMatrixWorld(true);
  renderPartsList();
  selectObject(duplicate);
  updateSceneSummary();
  setStatus("Cópia espelhada criada no eixo " + axis.toUpperCase() + ". Ajuste a posição se necessário.", "ready");
}
function deleteSelectedPart() {
  if (!selectedPart || !selectedPart.parent) return;
  if (!window.confirm("Excluir a peça selecionada? Esta ação não pode ser desfeita.")) return;
  const target = selectedPart;
  groupingSelection.clear();
  clearSelection();
  target.parent.remove(target);
  renderPartsList();
  updateSceneSummary();
  setStatus("Peça excluída da cena.", "ready");
}
function THREE_DEG(radians) { return radians * 180 / Math.PI; }
function THREE_RAD(degrees) { return degrees * Math.PI / 180; }

elements.addPrimitive.addEventListener("click", () => {
  try {
    const dimensions = [elements.primitiveX, elements.primitiveY, elements.primitiveZ].map((input, index) => {
      const normalized = input.value.trim().replace(",", ".");
      const value = Number(normalized);
      if (!normalized || !Number.isFinite(value) || value <= 0) {
        throw new Error(`Informe uma dimensão positiva válida no eixo ${["X", "Y", "Z"][index]}.`);
      }
      return value;
    });
    const object = createPrimitive(elements.primitiveType.value, dimensions);
    modelLoaded = getModelParts().length > 0;
    renderPartsList();
    // Sincroniza explicitamente os controles após a criação da primeira malha.
    setBusy(false);
    elements.exportButton.disabled = !modelLoaded;
    elements.resetCamera.disabled = !modelLoaded;
    elements.welcome.hidden = true;
    elements.modelInfo.hidden = false;
    elements.modelInfo.textContent = "Cena criada · " + partEntries.length + " peça(s)";
    elements.projectStatus.textContent = "Cena 3D";
    resetCamera();
    selectObject(object);
    setStatus(object.name + " adicionada à cena.", "ready");
  } catch (error) {
    setStatus(error.message || "Não foi possível criar a peça.", "error");
  }
});

elements.generateFromImage.addEventListener("click", () => {
  window.open("https://huggingface.co/spaces/microsoft/TRELLIS.2", "_blank", "noopener,noreferrer");
  setStatus("Gerador TRELLIS.2 aberto em outra aba. Após baixar o GLB, importe-o neste estúdio.", "ready");
});
elements.importButton.addEventListener("click", openFilePicker);
elements.welcomeImport.addEventListener("click", openFilePicker);
elements.modelInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;
  setBusy(true);
  setStatus("Carregando modelo…");
  try {
    const info = await importGLB(file);
    groupingSelection.clear();
    clearSelection();
    modelLoaded = true;
    renderPartsList();
    elements.welcome.hidden = true;
    elements.modelInfo.hidden = false;
    const animationText = info.animationCount ? ` · ${info.animationCount} animação(ões)` : "";
    elements.modelInfo.textContent = `${info.name} · ${info.meshCount} malha(s)${animationText}`;
    elements.projectStatus.textContent = info.name;
    setStatus("Modelo carregado com sucesso. Toque em uma peça para selecioná-la.", "ready");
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
elements.moveMode.addEventListener("click", () => activateMode("translate"));
elements.rotateMode.addEventListener("click", () => activateMode("rotate"));
elements.scaleMode.addEventListener("click", () => activateMode("scale"));
elements.clearSelection.addEventListener("click", () => {
  clearSelection();
  elements.selectionInfo.textContent = "Nenhuma peça selecionada";
  elements.clearSelection.disabled = true;
  setStatus("Seleção removida.", "ready");
});
elements.applyTransform.addEventListener("click", applyNumericTransform);
elements.renamePart.addEventListener("click", renameSelectedPart);
elements.partName.addEventListener("keydown", (event) => {
  if (event.key === "Enter") renameSelectedPart();
});
elements.duplicatePart.addEventListener("click", duplicateSelectedPart);
elements.mirrorPart.addEventListener("click", mirrorSelectedPart);
elements.createGroup.addEventListener("click", createSelectedGroup);
elements.ungroupButton.addEventListener("click", ungroupSelected);
elements.deletePart.addEventListener("click", deleteSelectedPart);
elements.resetTransform.addEventListener("click", resetSelectedTransform);
elements.materialColor.addEventListener("input", previewSelectedMaterial);
elements.materialRoughness.addEventListener("input", () => { updateMaterialLabels(); previewSelectedMaterial(); });
elements.materialMetalness.addEventListener("input", () => { updateMaterialLabels(); previewSelectedMaterial(); });
elements.materialOpacity.addEventListener("input", () => { updateMaterialLabels(); previewSelectedMaterial(); });
elements.applyMaterial.addEventListener("click", applySelectedMaterial);
elements.resetMaterial.addEventListener("click", resetSelectedMaterial);
elements.exportButton.addEventListener("click", async () => {
  if (!modelLoaded || busy) return;
  if (materialPreviewPending) {
    setStatus("Confirme ou descarte a pré-visualização do material antes de exportar.", "error");
    return;
  }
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
  initializeViewer(updateSelection);
  setStatus("Visualizador pronto. Importe um arquivo GLB.", "ready");
} catch (error) {
  console.error("Falha ao inicializar visualizador:", error);
  setStatus(error.message || "Falha ao iniciar o visualizador 3D.", "error");
  elements.importButton.disabled = true;
  elements.welcomeImport.disabled = true;
}