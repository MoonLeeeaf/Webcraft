import { createNoise2D } from 'simplex-noise'
import { CHUNK_SIZE } from '@/config/constants'
import { Chunk } from '@/world/Chunk'
import { STONE, DIRT, GRASS_BLOCK } from '@/world/blocks'

// 可复现的伪随机数
function mulberry32(seed: number) {
    return function () {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

export class TerrainGenerator {
    private noise2D: (x: number, y: number) => number

    constructor(seed = 1337) {
        this.noise2D = createNoise2D(mulberry32(seed))
    }

    /** 世界坐标 → 地面高度 (0..15) */
    heightAt(wx: number, wz: number): number {
        let h = 8
        h += this.noise2D(wx * 0.02, wz * 0.02) * 6   // 大丘陵
        h += this.noise2D(wx * 0.08, wz * 0.08) * 2   // 细节
        return Math.max(2, Math.min(14, Math.floor(h)))
    }

    /** 把地形填进一个 chunk */
    fillChunk(chunk: Chunk): void {
        const baseX = chunk.cx * CHUNK_SIZE
        const baseZ = chunk.cz * CHUNK_SIZE

        for (let x = 0; x < CHUNK_SIZE; x++) {
            for (let z = 0; z < CHUNK_SIZE; z++) {
                const h = this.heightAt(baseX + x, baseZ + z)
                for (let y = 0; y <= h; y++) {
                    let id: number;
                    if (y === h) id = GRASS_BLOCK
                    else if (y >= h - 3) id = DIRT
                    else id = STONE
                    chunk.set(x, y, z, id)
                }
            }
        }
    }
}