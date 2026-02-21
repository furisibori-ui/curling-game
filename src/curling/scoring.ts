import * as CANNON from 'cannon-es';
import { HOUSE_OUTER_RADIUS, HACK_DISTANCE } from './constants';
import type { CurlingStone } from './randomObject';

const BUTTON_X = 0;
const BUTTON_Z = HACK_DISTANCE;

/**
 * ハウス内かどうか（外径円の内側）
 */
export function isInHouse(body: CANNON.Body): boolean {
  const d = Math.sqrt(
    (body.position.x - BUTTON_X) ** 2 + (body.position.z - BUTTON_Z) ** 2
  );
  return d <= HOUSE_OUTER_RADIUS;
}

/**
 * ボタンまでの距離
 */
export function distanceToButton(body: CANNON.Body): number {
  return Math.sqrt(
    (body.position.x - BUTTON_X) ** 2 + (body.position.z - BUTTON_Z) ** 2
  );
}

/**
 * 全ストーンが静止しているか
 */
export function allStonesStopped(stones: CurlingStone[]): boolean {
  return stones.every((s) => s.body.sleepState === CANNON.Body.SLEEPING);
}

export type ScoreResult = { red: number; yellow: number };

/**
 * カーリングルールに基づくエンド得点
 * ボタンに最も近いストーンのチームが、相手の最内側より内側にある自チームの個数だけ得点
 */
export function calculateEndScore(stones: CurlingStone[]): ScoreResult {
  const inHouse = stones.filter((s) => isInHouse(s.body));
  if (inHouse.length === 0) return { red: 0, yellow: 0 };

  const byDistance = [...inHouse].sort(
    (a, b) => distanceToButton(a.body) - distanceToButton(b.body)
  );
  const closest = byDistance[0];
  const winningTeam = closest.team;
  const opponentStones = byDistance.filter((s) => s.team !== winningTeam);
  const opponentClosestDist =
    opponentStones.length > 0
      ? Math.min(...opponentStones.map((s) => distanceToButton(s.body)))
      : Infinity;

  let score = 0;
  for (const s of byDistance) {
    if (s.team !== winningTeam) continue;
    if (distanceToButton(s.body) < opponentClosestDist) score++;
  }

  return winningTeam === 'red' ? { red: score, yellow: 0 } : { red: 0, yellow: score };
}
