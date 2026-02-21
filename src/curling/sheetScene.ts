import * as THREE from 'three';
import {
  SHEET_LENGTH,
  SHEET_WIDTH,
  HACK_DISTANCE,
  HOUSE_RADII,
} from './constants';

const BUTTON_Z = HACK_DISTANCE;

/**
 * 氷シートのメッシュ（見た目のみ、物理は physicsWorld の Plane）
 */
export function createSheetMesh(): THREE.Mesh {
  const geometry = new THREE.PlaneGeometry(SHEET_WIDTH, SHEET_LENGTH);
  const material = new THREE.MeshStandardMaterial({
    color: 0xe8f4fc,
    roughness: 0.9,
    metalness: 0.05,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(0, 0, SHEET_LENGTH / 2);
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * ハウス（同心円4本：外・中・内・ボタン）
 */
export function createHouseGroup(): THREE.Group {
  const group = new THREE.Group();
  const ringMaterial = new THREE.MeshBasicMaterial({
    color: 0x1a1a2e,
    side: THREE.DoubleSide,
  });
  const lineMaterial = new THREE.LineBasicMaterial({ color: 0x1a1a2e });

  for (let i = 0; i < HOUSE_RADII.length; i++) {
    const r = HOUSE_RADII[i];
    const curve = new THREE.EllipseCurve(0, 0, r, r, 0, 2 * Math.PI, false, 0);
    const points = curve.getPoints(64);
    const pts = points.map((p) => new THREE.Vector3(p.x, 0.002, p.y));
    const line = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(pts),
      lineMaterial
    );
    line.rotation.x = -Math.PI / 2;
    line.position.z = BUTTON_Z;
    group.add(line);
  }

  const buttonGeometry = new THREE.RingGeometry(0, 0.08, 32);
  const buttonMesh = new THREE.Mesh(buttonGeometry, ringMaterial);
  buttonMesh.rotation.x = -Math.PI / 2;
  buttonMesh.position.set(0, 0.003, BUTTON_Z);
  group.add(buttonMesh);

  return group;
}

/**
 * ハック位置の目印（投擲線）
 */
export function createHackLine(): THREE.Line {
  const points = [
    new THREE.Vector3(-SHEET_WIDTH / 2, 0.005, 0),
    new THREE.Vector3(SHEET_WIDTH / 2, 0.005, 0),
  ];
  const geometry = new THREE.BufferGeometry().setFromPoints(points);
  const material = new THREE.LineBasicMaterial({ color: 0x333355 });
  return new THREE.Line(geometry, material);
}
