import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { GLTFExporter } from "three/addons/exporters/GLTFExporter.js";
import { modelRoot, resetCamera } from "./viewer.js?v=20261230-10";

const loader = new GLTFLoader();
const exporter = new GLTFExporter();

function countMeshes(root) {
  let count = 0;
  root.traverse((object) => {
    if (object.isMesh || object.isSkinnedMesh) count += 1;
  });
  return count;
}

export async function importGLB(file) {
  if (!file) throw new Error("Nenhum arquivo foi selecionado.");
  if (!file.name.toLowerCase().endsWith(".glb")) {
    throw new Error("Formato inválido. Selecione um arquivo .glb.");
  }
  if (file.size === 0) throw new Error("O arquivo selecionado está vazio.");

  const buffer = await file.arrayBuffer();
  const gltf = await new Promise((resolve, reject) => {
    loader.parse(buffer, "", resolve, (error) => {
      reject(error instanceof Error ? error : new Error("Não foi possível interpretar o arquivo GLB."));
    });
  });

  if (!gltf.scene) throw new Error("O arquivo GLB não contém uma cena principal.");
  const meshCount = countMeshes(gltf.scene);
  if (meshCount === 0) throw new Error("Nenhuma malha 3D foi encontrada no arquivo.");

  while (modelRoot.children.length) {
    const child = modelRoot.children[0];
    modelRoot.remove(child);
  }
  gltf.scene.name = gltf.scene.name || file.name.replace(/\.glb$/i, "");
  modelRoot.add(gltf.scene);
  modelRoot.userData.animations = Array.isArray(gltf.animations) ? gltf.animations : [];
  modelRoot.updateMatrixWorld(true);
  resetCamera();

  return {
    name: file.name,
    meshCount,
    animationCount: modelRoot.userData.animations.length,
    size: file.size
  };
}

export async function exportGLB(filename = "DFS_Model.glb") {
  if (!modelRoot.children.length) throw new Error("Importe um modelo antes de exportar.");

  const animations = modelRoot.userData.animations || [];
  const result = await new Promise((resolve, reject) => {
    exporter.parse(
      modelRoot,
      resolve,
      (error) => reject(error instanceof Error ? error : new Error("Falha ao gerar o arquivo GLB.")),
      { binary: true, onlyVisible: true, trs: false, maxTextureSize: 4096, animations }
    );
  });

  if (!(result instanceof ArrayBuffer)) throw new Error("O exportador não retornou um arquivo GLB binário.");
  const blob = new Blob([result], { type: "model/gltf-binary" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename.toLowerCase().endsWith(".glb") ? filename : filename + ".glb";
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2000);
  return { bytes: blob.size, animationCount: animations.length };
}