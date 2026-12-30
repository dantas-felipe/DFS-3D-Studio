import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { TransformControls } from "three/addons/controls/TransformControls.js";

export const modelRoot = new THREE.Group();
let scene, camera, renderer, controls, transformControls, resizeObserver;
let animationFrame = 0;
let initialized = false;
let selectedObject = null;
let pointerStart = null;
let selectionCallback = () => {};

export function initializeViewer(onSelectionChange = () => {}) {
  if (initialized) return;
  selectionCallback = onSelectionChange;
  const viewport = document.getElementById("viewport");
  if (!viewport) throw new Error("Área do visualizador não encontrada.");
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x202936);
  camera = new THREE.PerspectiveCamera(45, 1, 0.01, 10000);
  camera.position.set(4, 3, 5);
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  viewport.prepend(renderer.domElement);

  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.screenSpacePanning = true;
  controls.minDistance = 0.02;
  controls.maxDistance = 10000;

  scene.add(new THREE.HemisphereLight(0xdceaff, 0x4b5360, 2.0));
  const keyLight = new THREE.DirectionalLight(0xffffff, 2.4);
  keyLight.position.set(5, 8, 6);
  scene.add(keyLight);
  const fillLight = new THREE.DirectionalLight(0xa9c9ff, 1.0);
  fillLight.position.set(-6, 3, -5);
  scene.add(fillLight);
  const grid = new THREE.GridHelper(20, 40, 0x596779, 0x3a4655);
  grid.position.y = -0.001;
  scene.add(grid);
  scene.add(modelRoot);

  transformControls = new TransformControls(camera, renderer.domElement);
  transformControls.setSize(0.8);
  scene.add(transformControls.getHelper());
  transformControls.addEventListener("dragging-changed", (event) => {
    controls.enabled = !event.value;
  });
  transformControls.addEventListener("objectChange", () => {
    if (selectedObject) selectionCallback(selectedObject);
  });

  renderer.domElement.addEventListener("pointerdown", handlePointerDown);
  renderer.domElement.addEventListener("pointerup", handlePointerUp);
  const resize = () => resizeViewer();
  window.addEventListener("resize", resize, { passive: true });
  if ("ResizeObserver" in window) {
    resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(viewport);
  }
  initialized = true;
  resizeViewer();
  const render = () => {
    animationFrame = requestAnimationFrame(render);
    controls.update();
    renderer.render(scene, camera);
  };
  render();
}

function handlePointerDown(event) {
  pointerStart = { x: event.clientX, y: event.clientY };
}

function handlePointerUp(event) {
  if (!pointerStart || !renderer || transformControls?.dragging) {
    pointerStart = null;
    return;
  }
  const distance = Math.hypot(event.clientX - pointerStart.x, event.clientY - pointerStart.y);
  pointerStart = null;
  if (distance > 5) return;
  const rect = renderer.domElement.getBoundingClientRect();
  const pointer = new THREE.Vector2(
    ((event.clientX - rect.left) / rect.width) * 2 - 1,
    -((event.clientY - rect.top) / rect.height) * 2 + 1
  );
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects(modelRoot.children, true);
  const hit = hits.find((item) => item.object.isMesh || item.object.isSkinnedMesh);
  selectObject(hit?.object || null);
}

export function selectObject(object) {
  selectedObject = object;
  if (transformControls) {
    if (object) transformControls.attach(object);
    else transformControls.detach();
  }
  selectionCallback(object);
}

export function setTransformMode(mode) {
  if (!transformControls) return false;
  if (!["translate", "rotate", "scale"].includes(mode)) return false;
  transformControls.setMode(mode);
  return true;
}

export function clearSelection() {
  selectObject(null);
}

export function getSelectedObject() {
  return selectedObject;
}

export function getModelParts() {
  const parts = [];
  const nameCounts = new Map();
  modelRoot.traverse((object) => {
    if (!object.isMesh && !object.isSkinnedMesh) return;
    const baseName = object.name?.trim() || (object.isSkinnedMesh ? "Malha animada" : "Malha");
    const count = (nameCounts.get(baseName) || 0) + 1;
    nameCounts.set(baseName, count);
    parts.push({ object, label: count === 1 ? baseName : `${baseName} (${count})` });
  });
  return parts;
}

export function resizeViewer() {
  if (!renderer || !camera) return;
  const viewport = document.getElementById("viewport");
  if (!viewport) return;
  const width = Math.max(1, viewport.clientWidth);
  const height = Math.max(1, viewport.clientHeight);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
}

export function resetCamera() {
  if (!camera || !controls) return false;
  const bounds = new THREE.Box3().setFromObject(modelRoot);
  if (bounds.isEmpty()) {
    controls.target.set(0, 0, 0);
    camera.position.set(4, 3, 5);
    camera.near = 0.01;
    camera.far = 10000;
    camera.updateProjectionMatrix();
    controls.update();
    return false;
  }
  const center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3());
  const maxDimension = Math.max(size.x, size.y, size.z, 0.01);
  const fov = THREE.MathUtils.degToRad(camera.fov);
  const distance = (maxDimension / (2 * Math.tan(fov / 2))) * 1.65;
  controls.target.copy(center);
  camera.position.set(center.x + distance * 0.9, center.y + distance * 0.62, center.z + distance * 0.9);
  camera.near = Math.max(maxDimension / 1000, 0.001);
  camera.far = Math.max(maxDimension * 100, distance * 20);
  camera.updateProjectionMatrix();
  controls.minDistance = Math.max(maxDimension * 0.005, 0.001);
  controls.maxDistance = Math.max(maxDimension * 100, 10);
  controls.update();
  return true;
}

export function disposeViewer() {
  if (animationFrame) cancelAnimationFrame(animationFrame);
  resizeObserver?.disconnect();
  controls?.dispose();
  transformControls?.dispose();
  renderer?.dispose();
  initialized = false;
}

export function getModelHierarchy() {
  const buildNode = (object) => ({
    object,
    children: object.children
      .filter((child) => child.isGroup || child.isMesh || child.isSkinnedMesh || child.children.length > 0)
      .map(buildNode)
  });
  return modelRoot.children
    .filter((object) => object.isGroup || object.isMesh || object.isSkinnedMesh || object.children.length > 0)
    .map(buildNode);
}

export function getModelGroups() {
  const groups = [];
  modelRoot.traverse((object) => {
    if (object.isGroup && object.userData?.dfsGroup === true) groups.push(object);
  });
  return groups;
}

export function createModelGroup(objects, name = "Novo grupo") {
  const unique = [...new Set(objects)].filter((object) =>
    object && object !== modelRoot && object.parent && !object.isSkinnedMesh
  );
  if (unique.length < 2) throw new Error("Selecione pelo menos duas peças compatíveis para agrupar.");
  const group = new THREE.Group();
  group.name = name;
  group.userData.dfsGroup = true;
  modelRoot.add(group);
  group.updateMatrixWorld(true);
  for (const object of unique) group.attach(object);
  group.updateMatrixWorld(true);
  return group;
}

export function ungroupModelGroup(group) {
  if (!group?.isGroup || group.userData?.dfsGroup !== true || !group.parent) {
    throw new Error("Selecione um grupo válido para desagrupar.");
  }
  const parent = group.parent;
  const children = [...group.children];
  for (const child of children) parent.attach(child);
  parent.remove(group);
  if (selectedObject === group) selectObject(null);
  return children;
}
