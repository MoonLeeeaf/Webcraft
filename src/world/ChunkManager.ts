import * as THREE from 'three'
import { World } from './World'
import { TerrainGenerator } from './generator/TerrainGenerator'
import { meshChunk } from './mesher/greedy'
import { Renderer } from '@/render/Renderer'
import { CHUNK_LAYERS, CHUNK_SIZE } from '@/config/constants'
import { Chunk } from './Chunk'
import { unpackChunk, type PackedChunk } from '@/save/ChunkCodec'

interface ChunkTask {
    cx: number
    cy: number
    cz: number
}

export class ChunkManager {
    private world: World
    private gen: TerrainGenerator
    private renderer: Renderer
    private meshes = new Map<string, THREE.Group>()

    // 视距（以区块为单位）
    private renderDistance = 4 // 4 意味着 9x9 的区块范围

    // 加载与卸载队列
    private loadQueue: ChunkTask[] = []
    private unloadQueue: string[] = []
    private requiredChunks = new Set<string>()
    private loading = new Set<string>()
    private failedLoads = new Map<string, number>()
    paused = false

    private lastPlayerCX = Infinity
    private lastPlayerCZ = Infinity

    constructor(world: World, gen: TerrainGenerator, renderer: Renderer, private readChunk: (key: string) => Promise<PackedChunk | undefined>) {
        this.world = world
        this.gen = gen
        this.renderer = renderer
    }

    private key(cx: number, cy: number, cz: number) {
        return `${cx},${cy},${cz}`
    }

    // 获取或生成单个区块的网格并加入场景（供主循环调用）
    private async loadChunk({ cx, cy, cz }: ChunkTask) {
        const key = this.key(cx, cy, cz)
        this.loading.add(key)
        try {
            const saved = this.world.getPendingChunk(key) ?? await this.readChunk(key)
            if (!this.requiredChunks.has(key)) return
            if (this.paused) { this.loadQueue.unshift({ cx, cy, cz }); return }
            const chunk = new Chunk(cx, cy, cz)
            if (saved) unpackChunk(saved, chunk)
            else this.gen.fillChunk(chunk)
            this.world.installChunk(chunk, !saved)
            this.markBordersDirty(cx, cy, cz)
            this.failedLoads.delete(key)
        } catch (error) {
            console.error(`Could not load chunk ${key}:`, error)
            if (this.requiredChunks.has(key) && !this.world.getChunk(cx, cy, cz)) {
                this.failedLoads.set(key, Date.now() + 2000)
                this.loadQueue.push({ cx, cy, cz })
            }
        } finally {
            this.loading.delete(key)
        }
    }

    private markBordersDirty(cx: number, cy: number, cz: number) {
        for (const [dx, dy, dz] of NEIGHBORS) {
            const chunk = this.world.getChunk(cx + dx, cy + dy, cz + dz)
            if (chunk) this.world.dirtyChunks.add(this.key(chunk.cx, chunk.cy, chunk.cz))
        }
    }

    isColumnReady(x: number, z: number) {
        const cx = Math.floor(x / CHUNK_SIZE)
        const cz = Math.floor(z / CHUNK_SIZE)
        for (let cy = 0; cy < CHUNK_LAYERS; cy++) if (!this.world.getChunk(cx, cy, cz)) return false
        return true
    }

    // 强制重建某个区块的网格（挖方块时调用）
    public rebuildChunk(cx: number, cy: number, cz: number) {
        const key = this.key(cx, cy, cz)
        // 销毁旧 Mesh
        const oldGroup = this.meshes.get(key)
        if (oldGroup) {
            this.renderer.scene.remove(oldGroup)
            oldGroup.children.forEach((child: any) => {
                child.geometry.dispose()
            })
            this.meshes.delete(key)
        }

        // 如果这个区块还在当前加载范围内，重新生成
        const chunk = this.world.getChunk(cx, cy, cz)
        if (chunk && !chunk.isEmpty) {
            const geometries = meshChunk(this.world, chunk)
            if (geometries.size > 0) {
                const group = this.renderer.addChunkMesh(cx, cy, cz, geometries)
                this.meshes.set(key, group)
            }
        }
    }

    // 每帧调用，处理玩家位置变化和队列
    public update(playerX: number, playerZ: number) {
        const cx = Math.floor(playerX / CHUNK_SIZE)
        const cz = Math.floor(playerZ / CHUNK_SIZE)

        // 只有玩家跨区块时，才重新计算加载/卸载列表
        if (cx !== this.lastPlayerCX || cz !== this.lastPlayerCZ) {
            this.lastPlayerCX = cx
            this.lastPlayerCZ = cz
            this.updateQueues(cx, cz)
        }

        // ==== 时间切片：每帧最多处理 2 个区块加载 ====
        let processed = 0
        const now = Date.now()
        while (processed < 2 && this.loading.size < 8) {
            const index = this.loadQueue.findIndex(t => (this.failedLoads.get(this.key(t.cx, t.cy, t.cz)) ?? 0) <= now)
            if (index === -1) break
            const [task] = this.loadQueue.splice(index, 1)
            void this.loadChunk(task)
            processed++
        }

        // 处理卸载队列（直接瞬间卸载）
        for (const key of this.unloadQueue) {
            const oldGroup = this.meshes.get(key)
            if (oldGroup) {
                this.renderer.scene.remove(oldGroup)
                oldGroup.children.forEach((child: any) => {
                    child.geometry.dispose()
                })
                this.meshes.delete(key)
            }
            const [ucx, ucy, ucz] = key.split(',').map(Number)
            this.world.removeChunk(ucx, ucy, ucz)
            this.markBordersDirty(ucx, ucy, ucz)
            this.world.dirtyChunks.delete(key)
        }
        this.unloadQueue = []
    }

    public dispose() {
        for (const group of this.meshes.values()) {
            this.renderer.scene.remove(group)
            group.children.forEach((child: any) => {
                child.geometry?.dispose()
            })
        }
        this.meshes.clear()
        this.requiredChunks.clear()
        this.failedLoads.clear()
        this.loadQueue = []
        this.unloadQueue = []
        this.lastPlayerCX = Infinity
        this.lastPlayerCZ = Infinity
    }

    private updateQueues(pcx: number, pcz: number) {
        const requiredChunks = new Set<string>()
        this.requiredChunks = requiredChunks

        // 1. 生成需要的区块列表（水平正方形视距 × 全部纵向层）
        for (let x = -this.renderDistance; x <= this.renderDistance; x++) {
            for (let z = -this.renderDistance; z <= this.renderDistance; z++) {
                const cx = pcx + x
                const cz = pcz + z
                for (let cy = 0; cy < CHUNK_LAYERS; cy++) {
                    const key = this.key(cx, cy, cz)
                    requiredChunks.add(key)

                    // 如果内存里没有这个区块，加入加载队列
                    if (!this.world.getChunk(cx, cy, cz) && !this.loading.has(key)) {
                        // 防止重复加入队列
                        if (!this.loadQueue.some(t => t.cx === cx && t.cy === cy && t.cz === cz)) {
                            this.loadQueue.push({ cx, cy, cz })
                        }
                    }
                }
            }
        }

        // 2. 按水平距离排序，优先加载离玩家最近的；同距离时先加载低层（地面）
        this.loadQueue.sort((a, b) => {
            const dA = (a.cx - pcx) ** 2 + (a.cz - pcz) ** 2
            const dB = (b.cx - pcx) ** 2 + (b.cz - pcz) ** 2
            if (dA !== dB) return dA - dB
            return a.cy - b.cy
        })

        // 3. 丢弃已经远离的待加载任务
        this.loadQueue = this.loadQueue.filter(t =>
            requiredChunks.has(this.key(t.cx, t.cy, t.cz))
        )
        for (const key of this.failedLoads.keys()) if (!requiredChunks.has(key)) this.failedLoads.delete(key)

        // 4. 找出需要卸载的区块。必须遍历世界而不是只遍历有网格的区块，
        //    否则空层（没有网格）永远不会被卸载，内存会随探索一直增长。
        for (const [cx, cy, cz] of this.world.chunkCoords()) {
            const key = this.key(cx, cy, cz)
            if (!requiredChunks.has(key)) {
                this.unloadQueue.push(key)
            }
        }
    }
}

const NEIGHBORS = [[0, 0, 0], [-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]]
