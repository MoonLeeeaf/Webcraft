import { CHUNK_SIZE, WORLD_HEIGHT } from '@/config/constants'
import { registry } from './BlockRegistry'
import type { Chunk } from './Chunk'
import type { World } from './World'

const SIZE = CHUNK_SIZE
const AREA = SIZE ** 2
const VOLUME = SIZE ** 3
const MAX = 15
const DIRECTIONS = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]] as const
const index = (x: number, y: number, z: number) => x + y * SIZE + z * AREA
const key = (c: Chunk) => `${c.cx},${c.cy},${c.cz}`

interface SectionLight {
    values: Uint8Array
    queued: Uint8Array
}

/** Sky and block levels share a byte. Updates relax both fields locally until stable. */
export class VoxelLighting {
    private sections = new WeakMap<Chunk, SectionLight>()
    private jobs: { chunk: Chunk, light: SectionLight, cell: number }[] = []
    private head = 0

    constructor(private world: World) {}

    install(chunk: Chunk) {
        this.sections.set(chunk, { values: new Uint8Array(VOLUME).fill(0xf0), queued: new Uint8Array(VOLUME) })
        if (!chunk.isEmpty) {
            for (let i = 0; i < VOLUME; i++) this.enqueue(chunk, i)
        }
        this.touchBorders(chunk, false)
    }

    remove(chunk: Chunk) {
        this.sections.delete(chunk)
        this.touchBorders(chunk, true)
    }

    private touchBorders(chunk: Chunk, removed: boolean) {
        for (const [dx, dy, dz] of DIRECTIONS) {
            const other = this.world.getChunk(chunk.cx + dx, chunk.cy + dy, chunk.cz + dz)
            if (!other) continue
            for (let a = 0; a < SIZE; a++) for (let b = 0; b < SIZE; b++) {
                const x = dx ? (dx > 0 ? SIZE - 1 : 0) : a
                const y = dy ? (dy > 0 ? SIZE - 1 : 0) : dx ? a : b
                const z = dz ? (dz > 0 ? SIZE - 1 : 0) : b
                if (!removed) this.enqueue(chunk, index(x, y, z))
                this.enqueue(other, index(x - dx * (SIZE - 1), y - dy * (SIZE - 1), z - dz * (SIZE - 1)))
            }
        }
    }

    changed(chunk: Chunk, x: number, y: number, z: number) {
        this.enqueue(chunk, index(x, y, z))
    }

    private enqueue(chunk: Chunk, cell: number) {
        const light = this.sections.get(chunk)
        if (!light || light.queued[cell]) return
        light.queued[cell] = 1
        this.jobs.push({ chunk, light, cell })
    }

    private at(chunk: Chunk, x: number, y: number, z: number): Chunk | undefined {
        if (x >= 0 && y >= 0 && z >= 0 && x < SIZE && y < SIZE && z < SIZE) return chunk
        return this.world.getChunk(chunk.cx + Math.floor(x / SIZE), chunk.cy + Math.floor(y / SIZE), chunk.cz + Math.floor(z / SIZE))
    }

    sample(x: number, y: number, z: number): number {
        if (y >= WORLD_HEIGHT) return 0xf0
        if (y < 0) return 0
        const cx = Math.floor(x / SIZE), cy = Math.floor(y / SIZE), cz = Math.floor(z / SIZE)
        const chunk = this.world.getChunk(cx, cy, cz)
        return (chunk && this.sections.get(chunk)?.values[index(x - cx * SIZE, y - cy * SIZE, z - cz * SIZE)]) ?? 0xf0
    }

    process(budget = 20000) {
        while (budget-- > 0 && this.head < this.jobs.length) {
            const { chunk, light, cell } = this.jobs[this.head++]
            if (this.sections.get(chunk) !== light) continue
            light.queued[cell] = 0
            const x = cell % SIZE, y = Math.floor(cell / SIZE) % SIZE, z = Math.floor(cell / AREA)
            const block = registry.get(chunk.get(x, y, z))
            let sky = 0, emitted = block?.lightEmission ?? 0
            if (!block?.blocksLight(chunk.getBlockData(x, y, z))) {
                for (const [dx, dy, dz] of DIRECTIONS) {
                    const nx = x + dx, ny = y + dy, nz = z + dz
                    const other = this.at(chunk, nx, ny, nz)
                    // At the loading frontier only the space above can supply direct sky.
                    const value = other ? this.sections.get(other)!.values[index(nx & (SIZE - 1), ny & (SIZE - 1), nz & (SIZE - 1))] : dy === 1 ? 0xf0 : 0
                    const neighborSky = value >> 4
                    sky = Math.max(sky, dy === 1 && neighborSky === MAX ? MAX : neighborSky - 1)
                    emitted = Math.max(emitted, (value & MAX) - 1)
                }
            }
            const value = sky << 4 | emitted
            if (light.values[cell] === value) continue
            light.values[cell] = value
            if (!chunk.isEmpty) this.world.dirtyChunks.add(key(chunk))
            for (const [dx, dy, dz] of DIRECTIONS) {
                const nx = x + dx, ny = y + dy, nz = z + dz
                const other = this.at(chunk, nx, ny, nz)
                if (!other) continue
                this.enqueue(other, index(nx & (SIZE - 1), ny & (SIZE - 1), nz & (SIZE - 1)))
                if (other !== chunk && !other.isEmpty) this.world.dirtyChunks.add(key(other))
            }
        }
        if (this.head === this.jobs.length) { this.jobs.length = 0; this.head = 0 }
        else if (this.head >= 16384) { this.jobs = this.jobs.slice(this.head); this.head = 0 }
    }
}

/** Linear vertex intensity; the output color space handles display gamma. */
export function lightBrightness(light: number, shade = 1, emission = 0): number {
    const level = Math.max(light >> 4, light & MAX, emission)
    return Math.max(0.035 + 0.965 * (level / MAX) ** 2, 0) * (emission === MAX ? 1 : shade)
}
