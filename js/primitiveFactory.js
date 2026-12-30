import * as THREE from "three";
import { modelRoot } from "./viewer.js?v=20261230-10";

const LABELS = {
  box: "Cubo",
  sphere: "Esfera",
  cylinder: "Cilindro",
  cone: "Cone",
  plane: "Plano"
};

function nextName(label) {
  let highest = 0;
  modelRoot.traverse((object) => {
    const match = object.name.match(new RegExp("^" + label + " (\\d+)$"));
    if (match) highest = Math.max(highest, Number(match[1]));
  });
  return `${label} ${String(highest + 1).padStart(3, "0")}`;
}

export function createPrimitive(type, dimensions = [1, 1, 1]) {
  const [width, height, depth] = dimensions;
  if (!LABELS[type]) throw new Error("Forma geométrica não reconhecida.");
  if (![width, height, depth].every((value) => Number.isFinite(value) && value > 0)) {
    throw new Error("As dimensões precisam ser números positivos.");
  }

  let geometry;
  switch (type) {
    case "box":
      geometry = new THREE.BoxGeometry(1, 1, 1);
      break;
    case "sphere":
      geometry = new THREE.SphereGeometry(0.5, 32, 24);
      break;
    case "cylinder":
      geometry = new THREE.CylinderGeometry(0.5, 0.5, 1, 32);
      break;
    case "cone":
      geometry = new THREE.ConeGeometry(0.5, 1, 32);
      break;
    case "plane":
      geometry = new THREE.PlaneGeometry(1, 1);
      break;
    default:
      throw new Error("Forma geométrica não suportada.");
  }

  const material = new THREE.MeshStandardMaterial({
    color: 0x8ba6c7,
    roughness: 0.68,
    metalness: 0.08
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = nextName(LABELS[type]);
  if (type === "plane") {
    mesh.scale.set(width, 1, depth);
    mesh.rotation.x = -Math.PI / 2;
  } else {
    mesh.scale.set(width, height, depth);
  }
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  modelRoot.add(mesh);
  mesh.updateMatrix();
  modelRoot.updateMatrixWorld(true);
  return mesh;
}
