import { CHUNK_SIZE, WORLD_HEIGHT } from '@/config/constants'
import { AIR, DIRT, GRASS_BLOCK, LAVA, STONE, WATER } from '../blocks'
import { TerrainRandom } from './PerlinOctaves'

type Pocket = { x: number; y: number; z: number; radius: number; height: number }
type Ground = (x: number, z: number) => Uint32Array
const RANGE = 8
const span = (RANGE - 1) * CHUNK_SIZE

/** LargeCaveFeature-style paths are seeded per origin chunk, not per target chunk. */
export class McpeCaveCarver {
    private readonly xSalt: number
    private readonly zSalt: number
    private readonly origins = new Map<string, Pocket[]>()
    private readonly masks = new Map<string, Uint8Array>()

    constructor(private readonly seed: number) {
        const random = new TerrainRandom(seed)
        this.xSalt = ((random.next() >>> 2) * 2 + 1) | 0
        this.zSalt = ((random.next() >>> 2) * 2 + 1) | 0
    }

    private paths(cx: number, cz: number): Pocket[] {
        const key = `${cx},${cz}`
        const cached = this.origins.get(key)
        if (cached) return cached
        const random = new TerrainRandom(this.seed ^ (Math.imul(cx, this.xSalt) + Math.imul(cz, this.zSalt)))
        const next = (n: number) => random.next() % n
        const unit = () => random.next() / 2 ** 32
        const pockets: Pocket[] = []
        const a = next(40), b = next(a + 1), count = next(b + 1)
        if (next(15) === 0) for (let i = 0; i < count; i++) {
            const x = cx * CHUNK_SIZE + next(CHUNK_SIZE)
            const y = next(next(120) + 8)
            const z = cz * CHUNK_SIZE + next(CHUNK_SIZE)
            let tunnels = 1
            if (next(4) === 0) {
                const radius = 2.5 + unit() * 5
                pockets.push({ x, y, z, radius, height: radius / 2 })
                tunnels += next(4)
            }
            for (let j = 0; j < tunnels; j++) {
                const yaw = unit() * Math.PI * 2
                const pitch = (unit() - 0.5) * 0.25
                let width = unit() * 2 + unit()
                if (next(10) === 0) width *= unit() * unit() * 3 + 1
                this.tunnel(pockets, random.next(), x, y, z, yaw, pitch, width)
            }
        }
        if (this.origins.size >= 2048) this.origins.delete(this.origins.keys().next().value!)
        this.origins.set(key, pockets)
        return pockets
    }

    private tunnel(out: Pocket[], seed: number, x: number, y: number, z: number,
        yaw: number, pitch: number, width: number, start = 0, end?: number) {
        const random = new TerrainRandom(seed), unit = () => random.next() / 2 ** 32
        const length = end ?? span - random.next() % (span / 4)
        const fork = (length >> 2) + random.next() % (length >> 1)
        const pitchDrag = random.next() % 6 === 0 ? 0.92 : 0.7
        let yawDrift = 0, pitchDrift = 0
        for (let i = start; i < length; i++) {
            const radius = 1.5 + Math.sin(Math.PI * i / length) * width
            const horizontal = Math.cos(pitch)
            x += Math.cos(yaw) * horizontal
            y += Math.sin(pitch)
            z += Math.sin(yaw) * horizontal
            pitch = pitch * pitchDrag + pitchDrift * 0.1
            yaw += yawDrift * 0.1
            pitchDrift = pitchDrift * 0.9 + (unit() - unit()) * unit() * 2
            yawDrift = yawDrift * 0.75 + (unit() - unit()) * unit() * 4
            if (i === fork && width > 1) {
                for (const side of [-1, 1]) {
                    const branchWidth = 0.5 + unit() * 0.5
                    this.tunnel(out, random.next(), x, y, z, yaw + side * Math.PI / 2, pitch / 3, branchWidth, i, length)
                }
                return
            }
            if (random.next() % 4 !== 0) out.push({ x, y, z, radius, height: radius })
        }
    }

    private mask(cx: number, cz: number): Uint8Array {
        const key = `${cx},${cz}`
        const cached = this.masks.get(key)
        if (cached) return cached
        const mask = new Uint8Array(CHUNK_SIZE ** 2 * WORLD_HEIGHT)
        const bx = cx * CHUNK_SIZE, bz = cz * CHUNK_SIZE
        for (let ox = cx - RANGE; ox <= cx + RANGE; ox++) for (let oz = cz - RANGE; oz <= cz + RANGE; oz++) {
            for (const { x, y, z, radius, height } of this.paths(ox, oz)) {
                const minX = Math.max(0, Math.floor(x - radius) - bx), maxX = Math.min(CHUNK_SIZE, Math.ceil(x + radius) - bx)
                const minZ = Math.max(0, Math.floor(z - radius) - bz), maxZ = Math.min(CHUNK_SIZE, Math.ceil(z + radius) - bz)
                if (minX >= maxX || minZ >= maxZ) continue
                const minY = Math.max(1, Math.floor(y - height)), maxY = Math.min(120, Math.ceil(y + height))
                for (let lx = minX; lx < maxX; lx++) for (let lz = minZ; lz < maxZ; lz++) {
                    const horizontal = ((bx + lx + 0.5 - x) / radius) ** 2 + ((bz + lz + 0.5 - z) / radius) ** 2
                    if (horizontal >= 1) continue
                    const at = (lx + lz * CHUNK_SIZE) * WORLD_HEIGHT
                    for (let ly = minY; ly < maxY; ly++) {
                        const vertical = (ly + 0.5 - y) / height
                        if (vertical > -0.7 && horizontal + vertical * vertical < 1) mask[at + ly] = 1
                    }
                }
            }
        }
        if (this.masks.size >= 64) this.masks.delete(this.masks.keys().next().value!)
        this.masks.set(key, mask)
        return mask
    }

    column(x: number, z: number, ground: Ground): Uint32Array {
        const base = ground(x, z)
        const cx = Math.floor(x / CHUNK_SIZE), cz = Math.floor(z / CHUNK_SIZE)
        const at = ((x - cx * CHUNK_SIZE) + (z - cz * CHUNK_SIZE) * CHUNK_SIZE) * WORLD_HEIGHT
        const mask = this.mask(cx, cz)
        let result = base
        for (let y = 119; y > 0; y--) {
            if (!mask[at + y] || (base[y] !== STONE && base[y] !== DIRT && base[y] !== GRASS_BLOCK)) continue
            // Test the uncarved terrain, so ocean/river protection is independent of load order.
            if (base[y + 1] === WATER || base[y - 1] === WATER || ground(x - 1, z)[y] === WATER ||
                ground(x + 1, z)[y] === WATER || ground(x, z - 1)[y] === WATER || ground(x, z + 1)[y] === WATER) continue
            if (result === base) result = base.slice()
            result[y] = y <= 9 ? LAVA : AIR
            if (base[y] === GRASS_BLOCK && result[y - 1] === DIRT) result[y - 1] = GRASS_BLOCK
        }
        return result
    }
}
