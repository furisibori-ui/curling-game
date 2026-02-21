/**
 * 世界カーリング連盟（WCF）規格に基づくシート寸法（メートル）
 * 物理空間: 1単位 = 1m
 */
export const SHEET_LENGTH = 45.72;   // 150 ft
export const SHEET_WIDTH = 4.75;     // 15 ft 7 in
export const TEE_TO_BACKBOARD = 4.876;  // 16 ft（ティーからバックボード）
export const HACK_DISTANCE = 34.747;    // 114 ft（ハック間＝投擲距離）

/** ハウス同心円の半径（m）外側から */
export const HOUSE_RADII = [1.829, 1.219, 0.61]; // 6ft, 4ft, 2ft
export const HOUSE_OUTER_RADIUS = HOUSE_RADII[0]; // スコア対象の境界

/** ストーン（オブジェクト）の正規化質量（kg） */
export const STONE_MASS = 19;

/** 反発係数（花崗岩ストーン同士の衝突に相当） */
export const RESTITUTION = 0.8;

/** 氷のベース動摩擦係数（ストライベックで動的変更） */
export const ICE_FRICTION = 0.015;

/** 接触剛性（めり込み防止） */
export const CONTACT_STIFFNESS = 1e8;

/** 固定タイムステップ（秒） */
export const FIXED_DT = 1 / 60;

/** カール係数（横方向力の強さ） */
export const CURL_STRENGTH = 0.12;

/** ストライベック: 速度域（m/s）と摩擦乗数 */
export const STRIEBECK = {
  highSpeed: 2.5,   // 以上で湿潤摩擦（低摩擦）
  lowSpeed: 0.3,    // 以下で境界摩擦（高摩擦）
  muLow: 0.006,
  muHigh: 0.016,
};

/** スウィーピングで一時的にかける摩擦係数倍率 */
export const SWEEP_FRICTION_FACTOR = 0.4;
