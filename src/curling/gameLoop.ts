import * as CANNON from 'cannon-es';
import {
  STONE_MASS,
  STRIEBECK,
  CURL_STRENGTH,
  SWEEP_FRICTION_FACTOR,
  FIXED_DT,
} from './constants';
import type { CurlingStone } from './randomObject';

const G = 9.82;
const N = STONE_MASS * G;

/**
 * 速度の大きさに応じた動的摩擦係数（ストライベック曲線の簡易モデル）
 */
function stribeckMu(speed: number): number {
  if (speed >= STRIEBECK.highSpeed) return STRIEBECK.muLow;
  if (speed <= STRIEBECK.lowSpeed) return STRIEBECK.muHigh;
  const t = (speed - STRIEBECK.lowSpeed) / (STRIEBECK.highSpeed - STRIEBECK.lowSpeed);
  return STRIEBECK.muHigh + t * (STRIEBECK.muLow - STRIEBECK.muHigh);
}

/**
 * 氷上ドラッグ（ストライベックに基づく減速力を1ステップ分のインパルスとして適用）
 */
export function applyStribeckDrag(body: CANNON.Body, sweepActive: boolean): void {
  const v = body.velocity;
  const speed = Math.sqrt(v.x * v.x + v.z * v.z);
  if (speed < 0.01) return;
  let mu = stribeckMu(speed);
  if (sweepActive) mu *= SWEEP_FRICTION_FACTOR;
  const ax = (-mu * N * v.x) / (speed * STONE_MASS);
  const az = (-mu * N * v.z) / (speed * STONE_MASS);
  body.velocity.x += ax * FIXED_DT;
  body.velocity.z += az * FIXED_DT;
}

/**
 * カール力（Y軸回転に基づく横方向の偏向）を速度に加算
 */
export function applyCurl(body: CANNON.Body): void {
  const oy = body.angularVelocity.y;
  const vx = body.velocity.x;
  const vz = body.velocity.z;
  const speed = Math.sqrt(vx * vx + vz * vz);
  if (speed < 0.05) return;
  const perpX = -vz / speed;
  const perpZ = vx / speed;
  const curlMag = CURL_STRENGTH * oy * speed * FIXED_DT;
  body.velocity.x += perpX * curlMag;
  body.velocity.z += perpZ * curlMag;
}

/**
 * 全ストーンにストライベック＋カールを適用（スウィーピング対象は currentStone のみ）
 */
export function applyIcePhysics(
  stones: CurlingStone[],
  currentStone: CurlingStone | null,
  sweepActive: boolean
): void {
  for (const s of stones) {
    applyStribeckDrag(s.body, sweepActive && s === currentStone);
    applyCurl(s.body);
  }
}
