import { CHUNK_SIZE } from '@/config/constants'
import { Chunk } from '@/world/Chunk'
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

    private key(cx: number, cz: number) {
        return `${cx},${cz}`
    }

    private posKey(x: number, y: number, z: number) {
        return `${x},${y},${z}`
    }

    getChunk(cx: number, cz: number): Chunk | undefined {
        return this.chunks.get(this.key(cx, cz))
    }

    getOrCreateChunk(cx: number, cz: number): Chunk {
        const k = this.key(cx, cz)
        let c = this.chunks.get(k)
        if (!c) {
            // 注意这里 cy 暂时写死 0，如果以后有纵向多区块，需要改
            c = new Chunk(cx, 0, cz)
            this.chunks.set(k, c)
        }
        return c
    }

    // 【新增】卸载区块，释放内存
    removeChunk(cx: number, cz: number): void {
        const k = this.key(cx, cz)
        const chunk = this.chunks.get(k)
        if (chunk) {
            // 如果需要，这里可以清理 chunk 内部的数据结构
            this.chunks.delete(k)
        }
    }

    getBlock(wx: number, wy: number, wz: number): number {
        const cx = Math.floor(wx / CHUNK_SIZE)
        const cz = Math.floor(wz / CHUNK_SIZE)
        const c = this.chunks.get(this.key(cx, cz))
        if (!c) return 0
        return c.get(wx - cx * CHUNK_SIZE, wy, wz - cz * CHUNK_SIZE)
    }

    setBlock(wx: number, wy: number, wz: number, id: number, cause: BlockChangeCause = 'auto'): boolean {
        const cx = Math.floor(wx / CHUNK_SIZE)
        const cz = Math.floor(wz / CHUNK_SIZE)
        const c = this.chunks.get(this.key(cx, cz))
        if (!c) return false

        const lx = wx - cx * CHUNK_SIZE
        const lz = wz - cz * CHUNK_SIZE
        if (lx < 0 || lx >= CHUNK_SIZE || wy < 0 || wy >= 16 || lz < 0 || lz >= CHUNK_SIZE) return false

        const oldId = c.get(lx, wy, lz)
        if (oldId === id) return false

        c.set(lx, wy, lz, id)

        // 【关键】把当前区块标脏
        this.dirtyChunks.add(this.key(cx, cz))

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
        
        // 为了防止修改边缘方块导致邻居区块破洞，把邻近的区块也标脏
        const cx = Math.floor(wx / CHUNK_SIZE)
        const cz = Math.floor(wz / CHUNK_SIZE)
        const lx = wx - cx * CHUNK_SIZE
        const lz = wz - cz * CHUNK_SIZE
        if (lx === 0) this.dirtyChunks.add(this.key(cx - 1, cz))
        if (lx === 15) this.dirtyChunks.add(this.key(cx + 1, cz))
        if (lz === 0) this.dirtyChunks.add(this.key(cx, cz - 1))
        if (lz === 15) this.dirtyChunks.add(this.key(cx, cz + 1))
    }
}
