/**
 * MCPE 0.11.0 物理常数（单位：格 / tick，20 tick = 1 秒）。
 *
 * 出处见 `mcpe_constants.md`：
 * - 重力 / 阻尼：`Mob::travel`
 * - 行走 / 飞行速度：`Player::DEFAULT_WALK_SPEED` / `DEFAULT_FLY_SPEED`
 * - 跳跃初速：`Mob::jumpFromGround`（vtable 槽位未反编译，沿用 Java 的 0.42）
 * - 疾跑：0.11.0 没有，按普通移动的 1.5 倍取
 */

/** 重力：每 tick 从垂直速度里减掉的值 */
export const GRAVITY = 0.08
/** 垂直阻尼：重力扣完后乘这个数 */
export const VERTICAL_DRAG = 0.98
/** 空气水平阻尼（不在地面时） */
export const AIR_DRAG = 0.91
/** 普通方块摩擦（草/土/石都是 0.6） */
export const BLOCK_FRICTION = 0.6
/** 地面水平阻尼 = 方块摩擦 × 空气阻尼 */
export const GROUND_DRAG = BLOCK_FRICTION * AIR_DRAG

/** 行走加速度（每 tick 加到水平速度上的量） */
export const WALK_ACCEL = 0.1
/** 疾跑倍率：0.11.0 无疾跑，暂按 1.5 倍行走 */
export const SPRINT_MULTIPLIER = 1.5
export const SPRINT_ACCEL = WALK_ACCEL * SPRINT_MULTIPLIER
/** 飞行水平加速度 */
export const FLY_ACCEL = 0.05
/** 疾跑飞行的水平加速度 */
export const FLY_SPRINT_ACCEL = FLY_ACCEL * SPRINT_MULTIPLIER
/** 飞行时的水平阻尼（有输入） */
export const FLY_DRAG = AIR_DRAG
/** 飞行悬停：没有水平输入时额外乘这个数，停得更快 */
export const FLY_IDLE_DRAG = 0.75

/** 飞行升降：每 tick 加到垂直速度上的量 */
export const FLY_VERTICAL_ACCEL = 0.15
/** 飞行垂直阻尼 */
export const FLY_VERTICAL_DRAG = 0.6

/** 跳跃初速（Java 1.12 口径，MCPE 的槽位函数未导出） */
export const JUMP_VELOCITY = 0.42
/** 下落终速：0.08 × 0.98 / (1 − 0.98) */
export const MAX_FALL_SPEED = 3.92

/** 玩家碰撞箱 / 眼高 */
export const PLAYER_WIDTH = 0.6
export const PLAYER_HEIGHT = 1.8
export const EYE_HEIGHT = 1.62
