import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import { threeToCannon, ShapeType } from 'three-to-cannon';
import { STONE_MASS } from './constants';
import { stoneMaterial } from './physicsWorld';

export type TeamId = 'red' | 'yellow';

export interface CurlingStone {
  body: CANNON.Body;
  mesh: THREE.Mesh;
  team: TeamId;
  id: number;
}

const GEOMETRY_FACTORY: Array<() => THREE.BufferGeometry> = [
  () => new THREE.BoxGeometry(0.25, 0.12, 0.25),
  () => new THREE.SphereGeometry(0.15, 24, 20),
  () => new THREE.CylinderGeometry(0.14, 0.14, 0.12, 24),
  () => new THREE.ConeGeometry(0.14, 0.2, 24),
  () => new THREE.CylinderGeometry(0.08, 0.16, 0.14, 24),
  () => new THREE.OctahedronGeometry(0.16, 0),
  () => new THREE.TorusGeometry(0.12, 0.05, 12, 24),
  () => new THREE.BoxGeometry(0.2, 0.15, 0.3),
];

const TEAM_COLORS: Record<TeamId, number> = {
  red: 0xc44b4b,
  yellow: 0xe6c84b,
};

/**
 * ジオメトリの重心を原点に合わせる（正規化）
 */
function centerGeometry(geometry: THREE.BufferGeometry): void {
  geometry.computeBoundingBox();
  const bbox = geometry.boundingBox!;
  const center = new THREE.Vector3();
  bbox.getCenter(center);
  geometry.translate(-center.x, -center.y, -center.z);
}

/**
 * ランダムなプリミティブ形状のメッシュと物理ボディを生成
 * 質量は常に STONE_MASS、Y軸回転のみ許可（転倒防止）
 */
export function createRandomStone(
  world: CANNON.World,
  scene: THREE.Scene,
  team: TeamId,
  id: number,
  position: CANNON.Vec3
): CurlingStone {
  const pick = GEOMETRY_FACTORY[Math.floor(Math.random() * GEOMETRY_FACTORY.length)]();
  const geometry = pick.clone();
  centerGeometry(geometry);

  const material = new THREE.MeshStandardMaterial({
    color: TEAM_COLORS[team],
    metalness: 0.3,
    roughness: 0.6,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);

  const result = threeToCannon(mesh, { type: ShapeType.HULL });
  if (!result?.shape) {
    throw new Error('Failed to create physics shape');
  }
  const { shape, offset, orientation } = result;

  const body = new CANNON.Body({
    mass: STONE_MASS,
    material: stoneMaterial,
  });
  body.addShape(shape, offset ?? undefined, orientation ?? undefined);
  body.position.copy(position);
  body.linearDamping = 0;
  body.angularDamping = 0.01;
  body.angularFactor.set(0, 1, 0);
  body.sleepSpeedLimit = 0.2;
  body.sleepTimeLimit = 0.5;
  world.addBody(body);

  return { body, mesh, team, id };
}
