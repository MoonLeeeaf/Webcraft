import { CHUNK_SIZE, WORLD_HEIGHT } from '@/config/constants'
import type { Chunk } from './Chunk'
import type { World } from './World'
import { registry } from './BlockRegistry'
import { FALLING_LIQUID, LiquidBlock } from './blocks/LiquidBlock'

const SIDES = [[-1, 0], [1, 0], [0, -1], [0, 1]] as const
type Job = { x: number; y: number; z: number; id: number; due: number }

/** Scheduled ticks are transient. Block IDs and levels are the saved state. */
export class LiquidSimulation {
    private time = 0
    private readonly queue = new Map<string, Job>()
    private readonly buckets = Array.from({ length: 31 }, () => new Set<string>())
    private readonly ready = new Set<string>()

    constructor(private world: World) {}

    private liquidAt(x: number, y: number, z: number) {
        const def = registry.get(this.world.getBlock(x, y, z))
        return def instanceof LiquidBlock ? def : undefined
    }

    private schedule(x: number, y: number, z: number) {
        const liquid = this.liquidAt(x, y, z)
        const key = `${x},${y},${z}`
        const pending = this.queue.get(key)
        if (pending && pending.id === liquid?.id) return
        if (pending) this.cancel(key, pending)
        if (!liquid) return
        const due = this.time + liquid.tickDelay
        this.queue.set(key, { x, y, z, id: liquid.id, due })
        this.buckets[due % this.buckets.length].add(key)
    }

    private cancel(key: string, job: Job) {
        this.buckets[job.due % this.buckets.length].delete(key)
        this.ready.delete(key)
        this.queue.delete(key)
    }

    changed(x: number, y: number, z: number) {
        this.schedule(x, y, z)
        this.schedule(x, y - 1, z)
        this.schedule(x, y + 1, z)
        for (const [dx, dz] of SIDES) {
            this.schedule(x + dx, y, z + dz)
            this.schedule(x + dx, y + 1, z + dz)
        }
    }

    install(chunk: Chunk) {
        const bx = chunk.cx * CHUNK_SIZE, by = chunk.cy * CHUNK_SIZE, bz = chunk.cz * CHUNK_SIZE
        if (!chunk.isEmpty) for (let y = 0; y < CHUNK_SIZE; y++) for (let z = 0; z < CHUNK_SIZE; z++) for (let x = 0; x < CHUNK_SIZE; x++) {
            const id = chunk.get(x, y, z)
            const liquid = registry.get(id)
            if (!(liquid instanceof LiquidBlock)) continue
            const wx = bx + x, wy = by + y, wz = bz + z
            if (chunk.getBlockData(x, y, z) !== 0 || (this.canFall(wx, wy, wz, id) && this.world.getBlock(wx, wy - 1, wz) !== id) ||
                (liquid.name === 'lava' && (this.liquidAt(wx, wy - 1, wz)?.name === 'water' || this.liquidAt(wx, wy + 1, wz)?.name === 'water')) ||
                SIDES.some(([dx, dz]) => this.world.isBlockLoaded(wx + dx, wy, wz + dz) && this.world.getBlock(wx + dx, wy, wz + dz) !== id &&
                    (this.world.getBlock(wx + dx, wy, wz + dz) === 0 || this.liquidAt(wx + dx, wy, wz + dz)))) {
                this.schedule(wx, wy, wz)
            }
        }
        for (let a = 0; a < CHUNK_SIZE; a++) for (let b = 0; b < CHUNK_SIZE; b++) {
            this.schedule(bx - 1, by + a, bz + b)
            this.schedule(bx + CHUNK_SIZE, by + a, bz + b)
            this.schedule(bx + a, by + b, bz - 1)
            this.schedule(bx + a, by + b, bz + CHUNK_SIZE)
            this.schedule(bx + a, by - 1, bz + b)
            this.schedule(bx + a, by + CHUNK_SIZE, bz + b)
        }
    }

    remove(chunk: Chunk) {
        if (chunk.isEmpty) return
        const bx = chunk.cx * CHUNK_SIZE, by = chunk.cy * CHUNK_SIZE, bz = chunk.cz * CHUNK_SIZE
        for (let y = 0; y < CHUNK_SIZE; y++) for (let z = 0; z < CHUNK_SIZE; z++) for (let x = 0; x < CHUNK_SIZE; x++) {
            if (!(registry.get(chunk.get(x, y, z)) instanceof LiquidBlock)) continue
            const key = `${bx + x},${by + y},${bz + z}`
            const pending = this.queue.get(key)
            if (!pending) continue
            this.cancel(key, pending)
        }
    }

    tick() {
        this.time++
        const bucket = this.buckets[this.time % this.buckets.length]
        for (const key of bucket) this.ready.add(key)
        bucket.clear()
        let budget = 768
        for (const key of this.ready) {
            if (budget-- === 0) break
            this.ready.delete(key)
            const job = this.queue.get(key)
            this.queue.delete(key)
            if (job && this.world.getBlock(job.x, job.y, job.z) === job.id) this.update(job)
        }
    }

    private canFall(x: number, y: number, z: number, id: number) {
        if (y <= 0) return false
        const below = this.world.getBlock(x, y - 1, z)
        return (below === id && this.world.getBlockData(x, y - 1, z) !== 0) ||
            (below === 0 && this.world.isBlockLoaded(x, y - 1, z))
    }

    private update({ x, y, z, id }: Job) {
        const liquid = this.liquidAt(x, y, z)
        if (!liquid) return
        let level = this.world.getBlockData(x, y, z)
        if (liquid.name === 'lava') {
            const waterTouches = this.liquidAt(x, y + 1, z)?.name === 'water' ||
                SIDES.some(([dx, dz]) => this.liquidAt(x + dx, y, z + dz)?.name === 'water')
            if (waterTouches) {
                this.solidify(x, y, z, level === 0 ? 'obsidian' : 'cobblestone')
                return
            }
            if (this.liquidAt(x, y - 1, z)?.name === 'water') {
                this.solidify(x, y - 1, z, 'stone')
                this.schedule(x, y, z)
                return
            }
        }

        if (level !== 0) {
            let next = 16
            if (this.world.getBlock(x, y + 1, z) === id) next = FALLING_LIQUID
            else {
                let sources = 0
                for (const [dx, dz] of SIDES) {
                    const nx = x + dx, nz = z + dz
                    if (this.world.getBlock(nx, y, nz) !== id) continue
                    const other = this.world.getBlockData(nx, y, nz)
                    if (!other) sources++
                    if (this.canFall(nx, y, nz, id)) continue
                    next = Math.min(next, (other === FALLING_LIQUID ? 0 : other) + liquid.spreadCost)
                }
                const below = this.world.getBlock(x, y - 1, z)
                if (liquid.name === 'water' && sources >= 2 && (registry.isSolid(below) || (below === id && this.world.getBlockData(x, y - 1, z) === 0))) next = 0
                // A missing section may contain the feeder. Don't drain until it returns.
                if ((next > level || level === FALLING_LIQUID) &&
                    ((y + 1 < WORLD_HEIGHT && !this.world.isBlockLoaded(x, y + 1, z)) ||
                    SIDES.some(([dx, dz]) => !this.world.isBlockLoaded(x + dx, y, z + dz)))) return
            }
            if (next >= 9 || (next === 8 && this.world.getBlock(x, y + 1, z) !== id)) {
                this.world.setBlock(x, y, z, 0, 'silent')
                return
            }
            if (next !== level) {
                this.world.setBlock(x, y, z, id, 'silent', next)
                return
            }
        }

        if (y > 0 && !this.world.isBlockLoaded(x, y - 1, z)) return
        if (this.canFall(x, y, z, id)) {
            if (this.world.getBlock(x, y - 1, z) === 0 || this.world.getBlockData(x, y - 1, z) !== FALLING_LIQUID) {
                this.world.setBlock(x, y - 1, z, id, 'silent', FALLING_LIQUID)
            }
            return
        }
        level = (level === FALLING_LIQUID ? 0 : level) + liquid.spreadCost
        if (level >= FALLING_LIQUID) return
        for (const [dx, dz] of SIDES) {
            const nx = x + dx, nz = z + dz
            if (this.world.getBlock(nx, y, nz) === 0) this.world.setBlock(nx, y, nz, id, 'silent', level)
            else if (liquid.name === 'water' && this.liquidAt(nx, y, nz)?.name === 'lava') this.schedule(nx, y, nz)
        }
    }

    private solidify(x: number, y: number, z: number, name: string) {
        const block = registry.getByName(name)
        if (block) this.world.setBlock(x, y, z, block.id, 'silent')
    }
}
