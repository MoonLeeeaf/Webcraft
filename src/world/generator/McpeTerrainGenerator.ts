import { CHUNK_SIZE, WORLD_HEIGHT } from '@/config/constants'
import type { Chunk } from '../Chunk'
import { AIR, BEDROCK, COAL_ORE, DIAMOND_ORE, DIRT, GOLD_ORE, GRASS_BLOCK, GRAVEL, IRON_ORE, LEAVES_OAK, LOG_OAK, SAND, SANDSTONE, STONE, WATER } from '../blocks'
import { PerlinOctaves, TerrainRandom } from './PerlinOctaves'
import type { ChunkTerrain, TerrainVersion } from './terrainTypes'
import { BIOME, BIOME_TERRAIN, McpeBiomeSource } from './McpeBiomeSource'
import { McpeCaveCarver } from './McpeCaveCarver'

const SEA = 63
const LEVELS = 17
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(n, hi))

function remember<T>(cache: Map<string, T>, key: string, value: T, capacity: number): T {
    if (cache.size >= capacity) cache.delete(cache.keys().next().value!)
    cache.set(key, value)
    return value
}

/** RandomLevelSource-inspired: 5×17×5 density lattice, surface pass, then decoration. */
export class McpeTerrainGenerator implements ChunkTerrain {
    private readonly min: PerlinOctaves
    private readonly max: PerlinOctaves
    private readonly blend: PerlinOctaves
    private readonly depth: PerlinOctaves
    private readonly climate: PerlinOctaves
    private readonly biomes?: McpeBiomeSource
    private readonly riversAndCoasts: boolean
    private readonly caves?: McpeCaveCarver
    private readonly carvedColumns = new Map<string, Uint32Array>()
    private readonly columns = new Map<string, Uint32Array>()
    private readonly lattice = new Map<string, Float64Array>()

    constructor(private readonly seed: number, version: Exclude<TerrainVersion, 'legacy'> = 'mcpe-0.11-v1') {
        const random = new TerrainRandom(seed)
        this.min = new PerlinOctaves(random, 16)
        this.max = new PerlinOctaves(random, 16)
        this.blend = new PerlinOctaves(random, 8)
        this.depth = new PerlinOctaves(random, 16)
        this.climate = new PerlinOctaves(random, 4)
        this.riversAndCoasts = version === 'mcpe-0.11-v3' || version === 'mcpe-0.11-v4'
        if (version !== 'mcpe-0.11-v1') this.biomes = new McpeBiomeSource(seed, this.riversAndCoasts)
        if (version === 'mcpe-0.11-v4') this.caves = new McpeCaveCarver(seed)
    }

    private hash(x: number, y: number, z: number, salt: number): number {
        let n = this.seed ^ Math.imul(x, 0x1f123bb5) ^ Math.imul(y, 0x5f356495) ^ Math.imul(z, 0x3d20adea) ^ salt
        n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
        n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
        return (n ^ (n >>> 16)) >>> 0
    }

    private biome(x: number, z: number): readonly [number, number] {
        if (this.biomes) {
            const { height, variation } = BIOME_TERRAIN[this.biomes.atGrid(x, z)]
            return [height, variation]
        }
        const n = this.climate.sample(x * 0.046, 0, z * 0.046)
        return n < -2.3 ? [-1, 0.15] : n < -1.2 ? [-0.2, 0.17] : n > 2.6 ? [0.9, 0.62] : [0.15, 0.24]
    }

    private samples(x: number, z: number): Float64Array {
        const key = `${x},${z}`
        const cached = this.lattice.get(key)
        if (cached) return cached
        const center = this.biome(x, z)[0]
        let height = 0, variation = 0, weights = 0
        for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
            const [base, spread] = this.biome(x + dx, z + dz)
            const w = 10 / Math.sqrt(dx * dx + dz * dz + 0.2) / (base + 2) * (base > center ? 0.5 : 1)
            height += base * w; variation += spread * w; weights += w
        }
        let depth = this.depth.sample(x * 200, 0, z * 200) / 8000
        if (depth < 0) depth *= -0.3
        depth = depth * 3 - 2
        depth = depth < 0 ? Math.max(-1, depth * 0.5) * 0.35714 : Math.min(1, depth) * 0.125
        const baseY = 8.5 + ((height / weights * 4 - 1) / 8 + depth * 0.2) * 4.25
        const density = new Float64Array(LEVELS)
        for (let y = 0; y < LEVELS; y++) {
            let falloff = (y - baseY) * 12 / (variation / weights * 0.9 + 0.1)
            if (falloff < 0) falloff *= 4
            const mix = clamp((this.blend.sample(x * 8.5552, y * 4.2776, z * 8.5552) * 0.1 + 1) * 0.5, 0, 1)
            const lo = this.min.sample(x * 684.41, y * 855.52, z * 684.41) / 256
            const hi = this.max.sample(x * 684.41, y * 684.41, z * 684.41) / 512
            const value = lerp(lo, hi, mix) - falloff
            density[y] = y > 13 ? lerp(value, -10, (y - 13) / 3) : value
        }
        return remember(this.lattice, key, density, 2048)
    }

    private ground(x: number, z: number): Uint32Array {
        const key = `${x},${z}`
        const cached = this.columns.get(key)
        if (cached) return cached
        const gx = Math.floor(x / 4), gz = Math.floor(z / 4)
        const tx = x / 4 - gx, tz = z / 4 - gz
        const a = this.samples(gx, gz), b = this.samples(gx + 1, gz)
        const c = this.samples(gx, gz + 1), d = this.samples(gx + 1, gz + 1)
        const column = new Uint32Array(WORLD_HEIGHT)
        const floor = this.hash(x, 0, z, 11) % 4
        const cover = 3 + this.hash(x, 0, z, 15) % 3
        const biome = this.biomes?.atBlock(x, z)
        const riverBed = biome === BIOME.RIVER ? SEA - 4 : undefined
        let depth = -1, sandy = false, rocky = false
        for (let y = WORLD_HEIGHT - 1; y >= 0; y--) {
            const i = y >> 3
            const lower = lerp(lerp(a[i], b[i], tx), lerp(c[i], d[i], tx), tz)
            const upper = lerp(lerp(a[i + 1], b[i + 1], tx), lerp(c[i + 1], d[i + 1], tx), tz)
            if (y <= floor) column[y] = BEDROCK
            else if (riverBed !== undefined) {
                column[y] = y >= SEA ? AIR : y > riverBed ? WATER : y === riverBed ? GRAVEL : y >= riverBed - 2 ? DIRT : STONE
            } else if (lerp(lower, upper, (y & 7) / 8) <= 0) {
                column[y] = y < SEA ? WATER : AIR
                depth = -1
            } else if (depth === -1) {
                depth = 0
                sandy = (!this.riversAndCoasts && y < SEA + 2) || biome === BIOME.BEACH || biome === BIOME.OCEAN || biome === BIOME.DEEP_OCEAN
                rocky = !sandy && (biome === BIOME.STONE_BEACH || (biome === BIOME.HILLS && y >= 88))
                column[y] = sandy ? SAND : rocky ? STONE : GRASS_BLOCK
            } else {
                depth++
                column[y] = !rocky && depth <= cover ? (sandy ? (depth < 3 ? SAND : SANDSTONE) : DIRT) : STONE
            }
        }
        return remember(this.columns, key, column, 8192)
    }

    private finishedGround(x: number, z: number): Uint32Array {
        if (!this.caves) return this.ground(x, z)
        const key = `${x},${z}`
        return this.carvedColumns.get(key) ?? remember(this.carvedColumns, key,
            this.caves.column(x, z, (wx, wz) => this.ground(wx, wz)), 8192)
    }

    private surface(x: number, z: number) {
        const column = this.finishedGround(x, z)
        for (let y = WORLD_HEIGHT - 1; y >= 0; y--) if (column[y] !== AIR) return y
        return 0
    }

    private tree(x: number, z: number) {
        const gx = Math.floor(x / 7), gz = Math.floor(z / 7)
        const h = this.hash(gx, 0, gz, 37)
        if (x !== gx * 7 + (h >>> 8) % 7 || z !== gz * 7 + (h >>> 16) % 7) return
        if (this.biomes ? (h & 255) * 100 >= 256 * BIOME_TERRAIN[this.biomes.atBlock(x, z)].trees : h % 4 === 0) return
        const y = this.surface(x, z)
        if (this.finishedGround(x, z)[y] === GRASS_BLOCK && (Math.abs(x) > 3 || Math.abs(z) > 3)) return { x, y, z, height: 4 + (h >>> 24) % 3 }
    }

    private ore(x: number, y: number, z: number) {
        const gx = Math.floor(x / 4), gy = Math.floor(y / 4), gz = Math.floor(z / 4)
        const h = this.hash(gx, gy, gz, 29)
        const roll = h & 255
        const id = roll < 18 ? COAL_ORE : roll < 29 && gy < 16 ? IRON_ORE : roll < 33 && gy < 8 ? GOLD_ORE : roll === 33 && gy < 4 ? DIAMOND_ORE : STONE
        const dx = (x & 3) - ((h >>> 8) & 3), dy = (y & 3) - ((h >>> 10) & 3), dz = (z & 3) - ((h >>> 12) & 3)
        return dx * dx + dy * dy + dz * dz <= 3 ? id : STONE
    }

    findSpawn() {
        let fallback: { x: number; y: number; z: number } | undefined
        for (let r = 0; r <= 128; r += 4) {
            for (let offset = -r; offset <= r; offset += 4) {
                const ring = r === 0 ? [[0, 0]] : [[-r, offset], [r, offset], [offset, -r], [offset, r]]
                for (const [x, z] of ring) {
                    const y = this.surface(x, z)
                    const ground = this.finishedGround(x, z)[y]
                    if ((ground !== GRASS_BLOCK && ground !== SAND && !(this.biomes && ground === STONE)) || y < SEA) continue
                    const safe = ![x - 2, x - 1, x, x + 1, x + 2].some(tx =>
                        [z - 2, z - 1, z, z + 1, z + 2].some(tz => this.tree(tx, tz)))
                    if (!safe) continue
                    const spawn = { x: x + 0.5, y: y + 1, z: z + 0.5 }
                    fallback ??= spawn
                    if ([[1, 0], [-1, 0], [0, 1], [0, -1]].every(([dx, dz]) => Math.abs(this.surface(x + dx, z + dz) - y) <= 1)) return spawn
                }
            }
        }
        // Trees are intentionally excluded near the origin, so even an ocean spawn starts in air.
        return fallback ?? { x: 0.5, y: this.surface(0, 0) + 2, z: 0.5 }
    }

    fillChunk(chunk: Chunk) {
        const bx = chunk.cx * CHUNK_SIZE, by = chunk.cy * CHUNK_SIZE, bz = chunk.cz * CHUNK_SIZE
        for (let x = 0; x < CHUNK_SIZE; x++) for (let z = 0; z < CHUNK_SIZE; z++) {
            const column = this.finishedGround(bx + x, bz + z)
            for (let y = 0; y < CHUNK_SIZE; y++) {
                const id = column[by + y]
                if (id) chunk.set(x, y, z, id === STONE ? this.ore(bx + x, by + y, bz + z) : id)
            }
        }
        // Include roots just outside this section; decoration never writes to neighboring chunks.
        for (let x = bx - 2; x < bx + CHUNK_SIZE + 2; x++) for (let z = bz - 2; z < bz + CHUNK_SIZE + 2; z++) {
            const tree = this.tree(x, z)
            if (!tree || tree.y + tree.height + 1 < by || tree.y >= by + CHUNK_SIZE) continue
            for (let y = tree.y + tree.height - 2; y <= tree.y + tree.height + 1; y++) {
                const radius = y >= tree.y + tree.height ? 1 : 2
                for (let dx = -radius; dx <= radius; dx++) for (let dz = -radius; dz <= radius; dz++) {
                    if (Math.abs(dx) === radius && Math.abs(dz) === radius && (this.hash(x + dx, y, z + dz, 53) & 1)) continue
                    if (chunk.get(x + dx - bx, y - by, z + dz - bz) === AIR) chunk.set(x + dx - bx, y - by, z + dz - bz, LEAVES_OAK)
                }
            }
            for (let y = tree.y + 1; y <= tree.y + tree.height; y++) {
                const old = chunk.get(x - bx, y - by, z - bz)
                if (old === AIR || old === LEAVES_OAK) chunk.set(x - bx, y - by, z - bz, LOG_OAK)
            }
        }
    }
}
