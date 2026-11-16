import * as THREE from 'three'
import { World } from './World'
import { TerrainGenerator } from './generator/TerrainGenerator'
import { meshChunk } from './mesher/greedy'
import { Renderer } from '@/render/Renderer'
import { CHUNK_SIZE } from '@/config/constants'

export class ChunkManager {
    private world: World
    private gen: TerrainGenerator
    private renderer: Renderer
    private meshes = new Map<string, THREE.Group>()

    // 视距（以区块为单位）
    private renderDistance = 4 // 4 意味着 9x9 的区块范围

    // 加载与卸载队列
    private loadQueue: { cx: number, cz: number }[] = []
    private unloadQueue: string[] = []

    private lastPlayerCX = Infinity
    private lastPlayerCZ = Infinity

    constructor(world: World, gen: TerrainGenerator, renderer: Renderer) {
        this.world = world
        this.gen = gen
        this.renderer = renderer
    }

    // 获取或生成单个区块的网格并加入场景（供主循环调用）
    private buildChunkMesh(cx: number, cz: number) {
        const chunk = this.world.getOrCreateChunk(cx, cz)
        
        // 如果还没生成地形数据
        if (!chunk) return
        
        this.gen.fillChunk(chunk) // 简单起见，暂时每次调用时如果为空才填充，具体看 TerrainGenerator 实现
        
        const geometries = meshChunk(this.world, chunk)
        if (geometries.size > 0) {
            const group = this.renderer.addChunkMesh(cx, cz, geometries)
            this.meshes.set(`${cx},${cz}`, group)
        }
    }

    // 强制重建某个区块的网格（挖方块时调用）
    public rebuildChunk(cx: number, cz: number) {
        const key = `${cx},${cz}`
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
        const chunk = this.world.getChunk(cx, cz)
        if (chunk) {
            const geometries = meshChunk(this.world, chunk)
            if (geometries.size > 0) {
                const group = this.renderer.addChunkMesh(cx, cz, geometries)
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
        while (this.loadQueue.length > 0 && processed < 2) {
            const task = this.loadQueue.shift()!
            // 如果在队列处理期间玩家又走远了，可能这个区块已经被放进 unloadQueue 了
            if (!this.world.getChunk(task.cx, task.cz)) {
                this.buildChunkMesh(task.cx, task.cz)
            }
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
            const [ucx, ucz] = key.split(',').map(Number)
            this.world.removeChunk(ucx, ucz)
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
        this.loadQueue = []
        this.unloadQueue = []
        this.lastPlayerCX = Infinity
        this.lastPlayerCZ = Infinity
    }

    private updateQueues(pcx: number, pcz: number) {        const requiredChunks = new Set<string>()

        // 1. 生成需要的区块列表（这里用正方形视距，简单）
        for (let x = -this.renderDistance; x <= this.renderDistance; x++) {
            for (let z = -this.renderDistance; z <= this.renderDistance; z++) {
                const cx = pcx + x
                const cz = pcz + z
                const key = `${cx},${cz}`
                requiredChunks.add(key)

                // 如果内存里没有这个区块，加入加载队列
                if (!this.world.getChunk(cx, cz)) {
                    // 防止重复加入队列
                    if (!this.loadQueue.some(t => t.cx === cx && t.cz === cz)) {
                        this.loadQueue.push({ cx, cz })
                    }
                }
            }
        }

        // 2. 按距离排序，优先加载离玩家最近的
        this.loadQueue.sort((a, b) => {
            const dA = (a.cx - pcx) ** 2 + (a.cz - pcz) ** 2
            const dB = (b.cx - pcx) ** 2 + (b.cz - pcz) ** 2
            return dA - dB
        })

        // 3. 找出需要卸载的区块
        for (const key of this.meshes.keys()) {
            if (!requiredChunks.has(key)) {
                this.unloadQueue.push(key)
            }
        }
    }
}