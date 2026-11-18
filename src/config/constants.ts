export const CHUNK_SIZE = 16
export const CHUNK_PADDED = CHUNK_SIZE + 2

// 世界总高度（格）。纵向按 CHUNK_SIZE 分层，必须是 CHUNK_SIZE 的整数倍。
export const WORLD_HEIGHT = 128
// 纵向 chunk 层数（cy 的合法范围是 0..CHUNK_LAYERS-1）
export const CHUNK_LAYERS = WORLD_HEIGHT / CHUNK_SIZE

// 逻辑帧率与原版一致（MCPE / Java 都是 20 tick/s），物理常数按 tick 计算
export const TICK_RATE = 20
export const TICK_MS = 1000 / TICK_RATE
export const MAX_DT = 250

// 方块 ID
export const BLOCK = {
  AIR: 0,
  STONE: 1,
  DIRT: 2,
  GRASS: 3,
  SAND: 4,
} as const

// 位掩码（现在还用不上，后面光照/材质扩展会用到）
export const ID_MASK = 0x1FF
export const SOLID_BIT = 1 << 13
export const OPAQUE_BIT = 1 << 14
