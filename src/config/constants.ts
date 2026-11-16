export const CHUNK_SIZE = 16
export const CHUNK_PADDED = CHUNK_SIZE + 2
export const WORLD_HEIGHT = 16      // 简化：世界只 1 层 chunk 高

export const TICK_RATE = 30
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
