import * as CANNON from 'cannon-es';
import {
  ICE_FRICTION,
  RESTITUTION,
  CONTACT_STIFFNESS,
  FIXED_DT,
  SHEET_LENGTH,
  SHEET_WIDTH,
} from './constants';

/** 氷用マテリアル */
export const iceMaterial = new CANNON.Material('ice');
/** ストーン（ランダムオブジェクト）用マテリアル */
export const stoneMaterial = new CANNON.Material('stone');

/** 氷-ストーン接触材質（反発0.8、摩擦は後から動的変更） */
export const iceStoneContact = new CANNON.ContactMaterial(iceMaterial, stoneMaterial, {
  friction: ICE_FRICTION,
  restitution: RESTITUTION,
  contactEquationStiffness: CONTACT_STIFFNESS,
  contactEquationRelaxation: 2,
});

/** ストーン同士の接触材質 */
export const stoneStoneContact = new CANNON.ContactMaterial(stoneMaterial, stoneMaterial, {
  friction: 0.01,
  restitution: RESTITUTION,
  contactEquationStiffness: CONTACT_STIFFNESS,
  contactEquationRelaxation: 2,
});

/**
 * 物理ワールドを作成（重力・ブロードフェーズ・固定タイムステップ用）
 */
export function createWorld(): CANNON.World {
  const world = new CANNON.World();
  world.gravity.set(0, -9.82, 0);
  world.broadphase = new CANNON.SAPBroadphase(world);
  world.allowSleep = true;
  world.defaultContactMaterial.contactEquationStiffness = CONTACT_STIFFNESS;
  world.defaultContactMaterial.contactEquationRelaxation = 2;
  world.addContactMaterial(iceStoneContact);
  world.addContactMaterial(stoneStoneContact);
  return world;
}

/** 固定タイムステップでワールドを1ステップ進める */
export function stepWorld(world: CANNON.World, dt: number = FIXED_DT): void {
  world.step(dt);
}

/** シート（氷床）の静的剛体を作成。Y=0 に無限平面として配置 */
export function createSheetBody(world: CANNON.World): CANNON.Body {
  const groundShape = new CANNON.Plane();
  const groundBody = new CANNON.Body({
    mass: 0,
    type: CANNON.Body.STATIC,
    material: iceMaterial,
    shape: groundShape,
  });
  groundBody.position.set(0, 0, 0);
  world.addBody(groundBody);
  return groundBody;
}

const WALL_HALF_HEIGHT = 2;
const WALL_THICKNESS = 0.5;

/** シート外にストーンが出ないよう四方に壁を追加（内側の面がシート境界） */
export function createBoundaryWalls(world: CANNON.World): void {
  const wallMaterial = new CANNON.Material('wall');
  world.addContactMaterial(
    new CANNON.ContactMaterial(wallMaterial, stoneMaterial, {
      friction: 0.3,
      restitution: 0.2,
      contactEquationStiffness: CONTACT_STIFFNESS,
      contactEquationRelaxation: 2,
    })
  );

  const addWall = (
    x: number,
    z: number,
    hx: number,
    hy: number,
    hz: number
  ) => {
    const shape = new CANNON.Box(new CANNON.Vec3(hx, hy, hz));
    const body = new CANNON.Body({
      mass: 0,
      type: CANNON.Body.STATIC,
      material: wallMaterial,
      shape,
    });
    body.position.set(x, hy, z);
    world.addBody(body);
  };

  const ht = WALL_THICKNESS / 2;
  const halfLen = SHEET_LENGTH / 2 + WALL_THICKNESS;
  const halfW = SHEET_WIDTH / 2 + WALL_THICKNESS;

  addWall(-SHEET_WIDTH / 2 - ht, SHEET_LENGTH / 2, ht, WALL_HALF_HEIGHT, halfLen);
  addWall(SHEET_WIDTH / 2 + ht, SHEET_LENGTH / 2, ht, WALL_HALF_HEIGHT, halfLen);
  addWall(0, -ht, halfW, WALL_HALF_HEIGHT, ht);
  addWall(0, SHEET_LENGTH + ht, halfW, WALL_HALF_HEIGHT, ht);
}
