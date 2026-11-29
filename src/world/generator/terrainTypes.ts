import type { Chunk } from '../Chunk'

export type TerrainVersion = 'legacy' | 'mcpe-0.11-v1'

export interface ChunkTerrain {
    fillChunk(chunk: Chunk): void
}
