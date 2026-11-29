import type { Chunk } from '../Chunk'

export type TerrainVersion = 'legacy' | 'mcpe-0.11-v1' | 'mcpe-0.11-v2' | 'mcpe-0.11-v3' | 'mcpe-0.11-v4'

export const NEW_WORLD_TERRAIN = 'mcpe-0.11-v4' as const

export interface ChunkTerrain {
    fillChunk(chunk: Chunk): void
}
