import * as THREE from 'three'
import { Scene } from '@/core/scene/Scene'
import { SceneManager } from '@/core/scene/SceneManager'
import { Renderer } from '@/render/Renderer'
import { World, type BlockChange } from '@/world/World'
import { TerrainGenerator } from '@/world/generator/TerrainGenerator'
import { ChunkManager } from '@/world/ChunkManager'
import { Player } from '@/player/Player'
import { raycast } from '@/player/Raycast'
import { EntityManager } from '@/entities/EntityManager'
import { FallingBlockEntity } from '@/entities/FallingBlockEntity'
import { HudRoot } from '@/ui/hud/HudRoot'
import { HudLayer } from '@/ui/hud/HudLayer'
import { ItemIconCache } from '@/ui/hud/ItemIconCache'
import { PauseScene } from './PauseScene'
import { SaveManager, SaveData } from '@/save/SaveManager'
import { gameEvents } from '@/core/EventBus'
import { registry } from '@/world/BlockRegistry'
import { SoundManager } from '@/audio/SoundManager'
import type { WorldOptions } from '@/world/WorldOptions'
import { AIR, STONE, DIRT, GRASS_BLOCK, SAND } from '@/world/blocks'
import {
    COBBLESTONE, PLANKS_OAK, LOG_OAK, GLASS, WOOL_WHITE,
} from '@/world/blocks'

// 库存界面做好之前，先用 9 个常用方块占位
const HOTBAR_SLOTS = [
    GRASS_BLOCK, DIRT, SAND, STONE, COBBLESTONE,
    PLANKS_OAK, LOG_OAK, GLASS, WOOL_WHITE,
]

/**
 * 一次游戏会话。拥有世界、玩家、区块、HUD 与全部游戏内输入。
 */
export class GameScene extends Scene {
    private world!: World
    private chunkManager!: ChunkManager
    private entities!: EntityManager
    private player!: Player
    private hud!: HudLayer
    private highlightMesh!: THREE.LineSegments
    private tickCount = 0
    private paused = false
    private active = false
    private currentSeed = Date.now()
    private saveInterval = 0
    private saveTimeout: number | null = null
    private isReady = false

    constructor(
        private renderer: Renderer,
        private scenes: SceneManager,
        private icons: ItemIconCache,
        private hudRoot: HudRoot,
        private sounds: SoundManager,
        private onQuitToTitle: () => void,
        private worldOptions?: WorldOptions
    ) {
        super()
    }

    onEnter() {
        this.active = true
        this.isReady = false
        this.initGame()
    }

    private async initGame() {
        // 从创建页进来时跳过旧存档，直接用用户选的种子开新世界
        const saveData = this.worldOptions ? null : await SaveManager.load()

        if (this.worldOptions) {
            this.currentSeed = this.worldOptions.seed
            console.log(`创建新世界：${this.worldOptions.name}（种子 ${this.currentSeed}）`)
        } else if (saveData) {
            console.log('加载旧存档...')
            this.currentSeed = saveData.seed
        } else {
            console.log('创建新世界...')
            this.currentSeed = Date.now()
        }

        this.world = new World()
        this.world.onBlockChanged = this.onBlockChanged

        if (saveData) {
            this.world.applyChangedBlocks(saveData.changedBlocks)
        }

        this.chunkManager = new ChunkManager(this.world, new TerrainGenerator(this.currentSeed), this.renderer)
        this.entities = new EntityManager(this.renderer)

        this.player = new Player(this.world, this.renderer.camera)
        if (saveData) {
            this.player.position.set(saveData.playerPosition.x, saveData.playerPosition.y, saveData.playerPosition.z)
            this.player.yaw = saveData.playerYaw
            this.player.pitch = saveData.playerPitch
        } else {
            this.player.position.set(0, 40, 0)
        }

        this.hud = new HudLayer(this.hudRoot, this.icons, this.player, HOTBAR_SLOTS)

        this.createHighlight()
        this.bindInput()
        this.requestPointerLock()
        
        this.isReady = true
    }

    private async saveGame() {
        if (!this.world || !this.player) return
        const data: SaveData = {
            seed: this.currentSeed,
            playerPosition: {
                x: this.player.position.x,
                y: this.player.position.y,
                z: this.player.position.z
            },
            playerYaw: this.player.yaw,
            playerPitch: this.player.pitch,
            changedBlocks: this.world.exportChangedBlocks(),
            timestamp: Date.now()
        }
        await SaveManager.save(data)
        console.log('世界已自动保存')
    }

    onExit() {
        this.active = false
        if (!this.isReady) return
        
        this.saveGame()
        this.unbindInput()
        if (this.world) this.world.onBlockChanged = undefined

        this.hud?.dispose()
        this.entities?.dispose()
        this.chunkManager?.dispose()
        this.destroyHighlight()
        this.player?.dispose()
    }

    onPause() {
        if (!this.isReady) return
        this.paused = true
        this.hud.setInputEnabled(false)
    }

    onResume() {
        if (!this.isReady) return
        this.paused = false
        this.hud.setInputEnabled(true)
        this.requestPointerLock()
    }

    tick(dt: number) {
        if (!this.isReady || this.paused) return
        this.tickCount++

        // Player 的物理常数是「每 tick」口径，Engine 已经按固定 TICK_MS 调用
        this.player.update()
        this.entities.update(dt / 1000)

        // 每 30 秒自动保存一次
        this.saveInterval += dt
        if (this.saveInterval > 30000) {
            this.saveInterval = 0
            this.saveGame()
        }
    }

    render(alpha: number, frameDt: number) {
        if (!this.isReady) {
            this.renderer.render()
            return
        }

        this.player.render(alpha)

        if (!this.paused) {
            this.chunkManager.update(this.player.position.x, this.player.position.z)
            this.rebuildDirtyChunks()
            this.updateHighlight()
        }

        this.renderer.render()
        this.hud.update(frameDt, this.tickCount)
    }

    quitToTitle() {
        this.onQuitToTitle()
    }

    // === 世界 ===

    private rebuildDirtyChunks() {
        if (this.world.dirtyChunks.size === 0) return

        for (const key of this.world.dirtyChunks) {
            const [cx, cy, cz] = key.split(',').map(Number)
            this.chunkManager.rebuildChunk(cx, cy, cz)
        }
        this.world.dirtyChunks.clear()
    }

    private createHighlight() {
        const boxGeo = new THREE.BoxGeometry(1.002, 1.002, 1.002)
        const edges = new THREE.EdgesGeometry(boxGeo)
        const material = new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4 })

        this.highlightMesh = new THREE.LineSegments(edges, material)
        this.highlightMesh.visible = false
        this.renderer.scene.add(this.highlightMesh)
        boxGeo.dispose()
    }

    private destroyHighlight() {
        if (!this.highlightMesh) return
        this.renderer.scene.remove(this.highlightMesh)
        this.highlightMesh.geometry.dispose()
        ;(this.highlightMesh.material as THREE.Material).dispose()
    }

    private updateHighlight() {
        const camDir = new THREE.Vector3()
        this.renderer.camera.getWorldDirection(camDir)
        const hit = raycast(this.world, this.renderer.camera.position, camDir, 6)

        if (hit) {
            this.highlightMesh.visible = true
            this.highlightMesh.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5)
        } else {
            this.highlightMesh.visible = false
        }
    }

    // === 交互 ===

    private handleAction(type: 'break' | 'place') {
        if (!this.active || this.paused) return

        const camDir = new THREE.Vector3()
        this.renderer.camera.getWorldDirection(camDir)
        const hit = raycast(this.world, this.renderer.camera.position, camDir, 6)
        if (!hit) return

        if (type === 'break') {
            this.world.setBlock(hit.x, hit.y, hit.z, AIR, 'player-break')
        } else {
            const normal = hit.faceNormal()
            const px = hit.x + normal.x
            const py = hit.y + normal.y
            const pz = hit.z + normal.z
            if (!this.intersectsPlayer(px, py, pz)) {
                this.world.setBlock(px, py, pz, this.hud.getSelectedBlock(), 'player-place')
            }
        }
    }

    /**
     * 方块变化 → 音效。
     * 按“变了什么”驱动，而不是按“谁触发的”，所以植物失去支撑、沙子悬空这类
     * 连锁反应也会有声音；纯数据搬运（例如沙子转成掉落实体）标记为 silent。
     */
    private scheduleSave() {
        if (this.saveTimeout) window.clearTimeout(this.saveTimeout)
        this.saveTimeout = window.setTimeout(() => {
            this.saveGame()
            this.saveTimeout = null
        }, 2000) // 操作后 2 秒防抖保存
    }

    private onBlockChanged = ({ x, y, z, oldId, newId, cause }: BlockChange) => {
        // silent：数据搬运（沙子转成掉落实体）；rollback：放置没成功
        if (cause === 'silent' || cause === 'rollback') return
        
        this.scheduleSave()

        // 用方块中心作为音源位置，交给 SoundManager 做距离衰减
        const at = { x: x + 0.5, y: y + 0.5, z: z + 0.5 }

        if (oldId !== 0) {
            const oldBlock = registry.get(oldId)
            if (oldBlock) this.sounds.playBlockBreak(oldBlock.breakSound, at)
        }
        if (newId !== 0 && cause === 'player-place') {
            const newBlock = registry.get(newId)
            if (newBlock) this.sounds.playBlockPlace(newBlock.sound, at)
        }
    }

    private intersectsPlayer(px: number, py: number, pz: number): boolean {
        const pMinX = this.player.position.x - this.player.width / 2
        const pMaxX = this.player.position.x + this.player.width / 2
        const pMinY = this.player.position.y
        const pMaxY = this.player.position.y + this.player.height
        const pMinZ = this.player.position.z - this.player.width / 2
        const pMaxZ = this.player.position.z + this.player.width / 2
        return (pMinX < px + 1 && pMaxX > px) && (pMinY < py + 1 && pMaxY > py) && (pMinZ < pz + 1 && pMaxZ > pz)
    }

    // === 输入 ===

    private bindInput() {
        document.addEventListener('contextmenu', this.onContextMenu)
        document.addEventListener('mousedown', this.onMouseDown)
        document.addEventListener('pointerlockchange', this.onPointerLockChange)
        this.renderer.renderer.domElement.addEventListener('click', this.onCanvasClick)
        gameEvents.on('touch-break-block', this.onTouchBreak)
        gameEvents.on('touch-place-block', this.onTouchPlace)
        gameEvents.on('spawn-falling-block', this.onSpawnFallingBlock)
        gameEvents.on('player-land', this.onPlayerLand)
        gameEvents.on('pause-game', this.onPauseRequest)
    }

    private unbindInput() {
        document.removeEventListener('contextmenu', this.onContextMenu)
        document.removeEventListener('mousedown', this.onMouseDown)
        document.removeEventListener('pointerlockchange', this.onPointerLockChange)
        this.renderer.renderer.domElement.removeEventListener('click', this.onCanvasClick)
        gameEvents.off('touch-break-block', this.onTouchBreak)
        gameEvents.off('touch-place-block', this.onTouchPlace)
        gameEvents.off('spawn-falling-block', this.onSpawnFallingBlock)
        gameEvents.off('player-land', this.onPlayerLand)
        gameEvents.off('pause-game', this.onPauseRequest)
    }

    private onContextMenu = (e: MouseEvent) => {
        e.preventDefault()
    }

    private onMouseDown = (e: MouseEvent) => {
        if (!this.active || this.paused) return
        if (!document.pointerLockElement) return

        if (e.button === 0) this.handleAction('break')
        else if (e.button === 2) this.handleAction('place')
    }

    private onCanvasClick = () => {
        if (!this.active || this.paused) return
        this.requestPointerLock()
    }

    private onPointerLockChange = () => {
        if (!this.active || this.paused) return
        if (document.pointerLockElement) return

        this.scenes.push(new PauseScene(this.scenes, this))
    }

    private onTouchBreak = () => this.handleAction('break')
    private onTouchPlace = () => this.handleAction('place')

    private onPauseRequest = () => {
        if (!this.active || this.paused) return
        this.scenes.push(new PauseScene(this.scenes, this))
    }

    private onSpawnFallingBlock = (payload: { id: number, x: number, y: number, z: number }) => {
        if (!this.active) return
        const entity = new FallingBlockEntity(
            this.world,
            this.renderer,
            payload.id,
            payload.x,
            payload.y,
            payload.z,
            (x, y, z, id) => this.world.setBlock(x, y, z, id)
        )
        this.entities.add(entity)
    }

    private onPlayerLand = ({ distance }: { distance: number }) => {
        if (!this.active) return
        this.sounds.playFall(distance)
    }

    private requestPointerLock() {
        if (this.isTouchDevice()) return

        const canvas = this.renderer.renderer.domElement
        if (document.pointerLockElement === canvas) return

        try {
            const result = canvas.requestPointerLock() as unknown as Promise<void> | undefined
            result?.catch?.(() => { /* 需要用户手势，失败时等下一次点击 */ })
        } catch {
            // 需要用户手势
        }
    }

    private isTouchDevice(): boolean {
        return 'ontouchstart' in window || navigator.maxTouchPoints > 0
    }
}
