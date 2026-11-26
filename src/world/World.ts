import { CHUNK_LAYERS, CHUNK_SIZE, WORLD_HEIGHT } from '@/config/constants'
import { Chunk } from '@/world/Chunk'
import { AABB } from '@/world/phys'
import { registry } from './BlockRegistry'
import type { BlockChangeCause } from './blocks/Block'

export interface BlockChange {
    x: number
    y: number
    z: number
    oldId: number
    newId: number
    cause: BlockChangeCause
}

export class World {
    private chunks = new Map<string, Chunk>()
    public changedBlocks: Record<string, number> = {}
    public changesInChunk: Record<string, Record<string, number>> = {}

    // 【新增】记录所有被修改过、需要重建网格的区块 key
    public dirtyChunks = new Set<string>()

    /**
     * 方块变化后的回调（包含连锁反应产生的变化）。
     * 由场景注册，用来驱动音效、粒子等表现层逻辑。
     */
    public onBlockChanged?: (change: BlockChange) => void

    /**
     * onPlace 里撤销放置时记录的位置（cause = 'rollback'）。
     * 用来把“放置失败”归因到外层那次 setBlock 上，和沙子的 silent 数据搬迁区分开。
     */
    private rollbackPos: string | null = null

    private key(cx: number, cy: number, cz: number) {
        return `${cx},${cy},${cz}`
    }

    private posKey(x: number, y: number, z: number) {
        return `${x},${y},${z}`
    }

    getChunk(cx: number, cy: number, cz: number): Chunk | undefined {
        return this.chunks.get(this.key(cx, cy, cz))
    }

    getOrCreateChunk(cx: number, cy: number, cz: number): Chunk {
        const k = this.key(cx, cy, cz)
        let c = this.chunks.get(k)
        if (!c) {
            c = new Chunk(cx, cy, cz)
            this.chunks.set(k, c)
        }
        return c
    }

    // 【新增】卸载区块，释放内存
    removeChunk(cx: number, cy: number, cz: number): void {
        this.chunks.delete(this.key(cx, cy, cz))
    }

    /** 遍历所有已加载区块的坐标（ChunkManager 用来做卸载） */
    *chunkCoords(): IterableIterator<[number, number, number]> {
        for (const key of this.chunks.keys()) {
            const [cx, cy, cz] = key.split(',').map(Number)
            yield [cx, cy, cz]
        }
    }

    getBlock(wx: number, wy: number, wz: number): number {
        if (wy < 0 || wy >= WORLD_HEIGHT) return 0
        const cx = Math.floor(wx / CHUNK_SIZE)
        const cy = Math.floor(wy / CHUNK_SIZE)
        const cz = Math.floor(wz / CHUNK_SIZE)
        const c = this.chunks.get(this.key(cx, cy, cz))
        if (!c) return 0
        return c.get(wx - cx * CHUNK_SIZE, wy - cy * CHUNK_SIZE, wz - cz * CHUNK_SIZE)
    }

    /**
     * 收集与 `box` 重叠的方块碰撞箱。
     * 和原版 `getCollidingBoundingBoxes` 一样，坐标范围外扩一格，
     * 保证刚好贴在边界的方块也会被算进来。
     * 整格 / 非整格由 `Block.getCollisionBoxes` 决定。
     */
    getCollisionBoxes(box: AABB): AABB[] {
        const boxes: AABB[] = []
        const minX = Math.floor(box.x0) - 1
        const maxX = Math.floor(box.x1) + 1
        const minY = Math.max(0, Math.floor(box.y0) - 1)
        const maxY = Math.min(WORLD_HEIGHT - 1, Math.floor(box.y1) + 1)
        const minZ = Math.floor(box.z0) - 1
        const maxZ = Math.floor(box.z1) + 1
        if (maxY < minY) return boxes

        for (let y = minY; y <= maxY; y++) {
            for (let z = minZ; z <= maxZ; z++) {
                for (let x = minX; x <= maxX; x++) {
                    const block = registry.get(this.getBlock(x, y, z))
                    if (!block) continue
                    const blockBoxes = block.getCollisionBoxes(x, y, z)
                    for (const blockBox of blockBoxes) boxes.push(blockBox)
                }
            }
        }
        return boxes
    }

    setBlock(wx: number, wy: number, wz: number, id: number, cause: BlockChangeCause = 'auto'): boolean {
        if (wy < 0 || wy >= WORLD_HEIGHT) return false

        const cx = Math.floor(wx / CHUNK_SIZE)
        const cy = Math.floor(wy / CHUNK_SIZE)
        const cz = Math.floor(wz / CHUNK_SIZE)
        const c = this.chunks.get(this.key(cx, cy, cz))
        if (!c) return false

        const lx = wx - cx * CHUNK_SIZE
        const ly = wy - cy * CHUNK_SIZE
        const lz = wz - cz * CHUNK_SIZE
        if (lx < 0 || lx >= CHUNK_SIZE || lz < 0 || lz >= CHUNK_SIZE) return false

        const oldId = c.get(lx, ly, lz)
        if (oldId === id) return false

        c.set(lx, ly, lz, id)

        // 【关键】把当前区块（以及接壤的邻居）标脏
        this.markDirtyAt(wx, wy, wz)

        if (cause === 'rollback') {
            // 记下位置，外层那次放置要靠它知道“没放成”
            this.rollbackPos = this.posKey(wx, wy, wz)
        }

        if (oldId !== 0) {
            const oldDef = registry.get(oldId)
            if (oldDef) oldDef.onBreak(this, wx, wy, wz)
        }

        let rolledBack = false
        if (id !== 0) {
            const newDef = registry.get(id)
            if (newDef) {
                // 保存/恢复而不是直接清空：onPlace 里可能嵌套放置别的方块
                // （例如双格草长上半段），那些成功放置不应该抹掉本层刚记下的标记
                const savedRollbackPos = this.rollbackPos
                this.rollbackPos = null
                newDef.onPlace(this, wx, wy, wz)
                // onPlace 里如果撤销掉了刚放的方块，这次放置对外就是 rollback
                rolledBack = this.rollbackPos === this.posKey(wx, wy, wz)
                this.rollbackPos = savedRollbackPos
            }
        }

        this.notifyNeighbors(wx, wy, wz)

        // 连锁反应会在这里递归触发，同样会上报，表现层只按“变了什么”反应
        this.onBlockChanged?.({
            x: wx,
            y: wy,
            z: wz,
            oldId,
            newId: id,
            cause: rolledBack ? 'rollback' : cause,
        })

        this.changedBlocks[`${wx},${wy},${wz}`] = id
        const cKey = this.key(cx, cy, cz)
        if (!this.changesInChunk[cKey]) this.changesInChunk[cKey] = {}
        this.changesInChunk[cKey][`${wx},${wy},${wz}`] = id

        return true
    }

    private notifyNeighbors(wx: number, wy: number, wz: number) {
        const dirs = [
            [0, 1, 0], [0, -1, 0],
            [1, 0, 0], [-1, 0, 0],
            [0, 0, 1], [0, 0, -1]
        ]
        for (const d of dirs) {
            const nx = wx + d[0]
            const ny = wy + d[1]
            const nz = wz + d[2]
            const nid = this.getBlock(nx, ny, nz)
            if (nid !== 0) {
                const def = registry.get(nid)
                if (def) def.onNeighborChanged(this, nx, ny, nz)
            }
        }
    }

    /**
     * 把某个方块所在的区块标脏；如果方块贴着区块边界，把接壤的邻居也标脏，
     * 否则邻居的网格不会重建，边缘会出现破洞或残留面。
     */
    private markDirtyAt(wx: number, wy: number, wz: number) {
        const cx = Math.floor(wx / CHUNK_SIZE)
        const cy = Math.floor(wy / CHUNK_SIZE)
        const cz = Math.floor(wz / CHUNK_SIZE)
        const lx = wx - cx * CHUNK_SIZE
        const ly = wy - cy * CHUNK_SIZE
        const lz = wz - cz * CHUNK_SIZE

        this.dirtyChunks.add(this.key(cx, cy, cz))
        if (lx === 0) this.dirtyChunks.add(this.key(cx - 1, cy, cz))
        if (lx === CHUNK_SIZE - 1) this.dirtyChunks.add(this.key(cx + 1, cy, cz))
        if (ly === 0 && cy > 0) this.dirtyChunks.add(this.key(cx, cy - 1, cz))
        if (ly === CHUNK_SIZE - 1 && cy < CHUNK_LAYERS - 1) this.dirtyChunks.add(this.key(cx, cy + 1, cz))
        if (lz === 0) this.dirtyChunks.add(this.key(cx, cy, cz - 1))
        if (lz === CHUNK_SIZE - 1) this.dirtyChunks.add(this.key(cx, cy, cz + 1))
    }

    // 【新增】：导出修改记录
    public exportChangedBlocks(): Record<string, number> {
        return this.changedBlocks
    }

    // 应用存档（仅记录到字典，由 ChunkManager 在生成区块时覆盖）
    public applyChangedBlocks(changes: Record<string, number>) {
        this.changedBlocks = { ...changes }
        this.changesInChunk = {}
        for (const [key, id] of Object.entries(changes)) {
            const [x, y, z] = key.split(',').map(Number)
            const cx = Math.floor(x / CHUNK_SIZE)
            const cy = Math.floor(y / CHUNK_SIZE)
            const cz = Math.floor(z / CHUNK_SIZE)
            const cKey = this.key(cx, cy, cz)
            if (!this.changesInChunk[cKey]) this.changesInChunk[cKey] = {}
            this.changesInChunk[cKey][key] = id
        }
    }
}
