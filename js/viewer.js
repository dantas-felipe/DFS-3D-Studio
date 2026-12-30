import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

export const modelRoot = new THREE.Group();

let scene;
let camera;
let renderer;
let controls;
let resizeObserver;
let animationFrame = 0;
let initialized = false;

export function initializeViewer() {
  if (initialized) return;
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
  controls.target.set(0, 0, 0);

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
  camera.position.set(
    center.x + distance * 0.9,
    center.y + distance * 0.62,
    center.z + distance * 0.9
  );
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
  renderer?.dispose();
  initialized = false;
}