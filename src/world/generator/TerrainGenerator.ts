import { createNoise2D } from 'simplex-noise'
import { CHUNK_SIZE } from '@/config/constants'
import { Chunk } from '@/world/Chunk'
import { STONE, DIRT, GRASS_BLOCK, BEDROCK } from '@/world/blocks'

// 可复现的伪随机数
function mulberry32(seed: number) {
    return function () {
        seed |= 0; seed = (seed + 0x6D2B79F5) | 0
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296
    }
}

// 地形高度范围（暂时不随世界高度放大，只扩展了可建造的竖直空间）
const MIN_TERRAIN_HEIGHT = 2
const MAX_TERRAIN_HEIGHT = 14

export class TerrainGenerator {
    private noise2D: (x: number, y: number) => number

    constructor(seed = 1337) {
        this.noise2D = createNoise2D(mulberry32(seed))
    }

    /** 世界坐标 → 地面高度 (MIN_TERRAIN_HEIGHT..MAX_TERRAIN_HEIGHT) */
    heightAt(wx: number, wz: number): number {
        let h = 8
        h += this.noise2D(wx * 0.02, wz * 0.02) * 6   // 大丘陵
        h += this.noise2D(wx * 0.08, wz * 0.08) * 2   // 细节
        return Math.max(MIN_TERRAIN_HEIGHT, Math.min(MAX_TERRAIN_HEIGHT, Math.floor(h)))
    }

    /** 把地形填进一个 chunk（只填属于这一层的高度范围） */
    fillChunk(chunk: Chunk): void {
        const baseX = chunk.cx * CHUNK_SIZE
        const baseY = chunk.cy * CHUNK_SIZE
        const baseZ = chunk.cz * CHUNK_SIZE

        // 整层都在地面之上：直接跳过，省掉 noise 计算
        if (baseY > MAX_TERRAIN_HEIGHT) return

        for (let x = 0; x < CHUNK_SIZE; x++) {
            for (let z = 0; z < CHUNK_SIZE; z++) {
                const h = this.heightAt(baseX + x, baseZ + z)
                // 这一层完全在地面之上时整列都是空气
                if (h < baseY) continue

                for (let ly = 0; ly < CHUNK_SIZE; ly++) {
                    const y = baseY + ly
                    if (y > h) break

                    let id: number;
                    if (y === 0) id = BEDROCK
                    else if (y === h) id = GRASS_BLOCK
                    else if (y >= h - 3) id = DIRT
                    else id = STONE
                    chunk.set(x, ly, z, id)
                }
            }
        }
    }
}