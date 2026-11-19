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
import { gameEvents } from '@/core/EventBus'
import { registry } from '@/world/BlockRegistry'
import { SoundManager } from '@/audio/SoundManager'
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

    constructor(
        private renderer: Renderer,
        private scenes: SceneManager,
        private icons: ItemIconCache,
        private hudRoot: HudRoot,
        private sounds: SoundManager,
        private onQuitToTitle: () => void
    ) {
        super()
    }

    onEnter() {
        this.active = true

        this.world = new World()
        this.world.onBlockChanged = this.onBlockChanged
        this.chunkManager = new ChunkManager(this.world, new TerrainGenerator(Date.now()), this.renderer)
        this.entities = new EntityManager(this.renderer)

        this.player = new Player(this.world, this.renderer.camera)
        this.player.position.set(0, 40, 0)

        this.hud = new HudLayer(this.hudRoot, this.icons, this.player, HOTBAR_SLOTS)

        this.createHighlight()
        this.bindInput()
        this.requestPointerLock()
    }

    onExit() {
        this.active = false
        this.unbindInput()
        this.world.onBlockChanged = undefined

        this.hud?.dispose()
        this.entities?.dispose()
        this.chunkManager?.dispose()
        this.destroyHighlight()
        this.player?.dispose()
    }

    onPause() {
        this.paused = true
        this.hud.setInputEnabled(false)
    }

    onResume() {
        this.paused = false
        this.hud.setInputEnabled(true)
        this.requestPointerLock()
    }

    tick(dt: number) {
        if (this.paused) return
        this.tickCount++

        // Player 的物理常数是「每 tick」口径，Engine 已经按固定 TICK_MS 调用
        this.player.update()
        this.entities.update(dt / 1000)
    }

    render(alpha: number, frameDt: number) {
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
            const px = hit.x + hit.nx
            const py = hit.y + hit.ny
            const pz = hit.z + hit.nz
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
    private onBlockChanged = ({ x, y, z, oldId, newId, cause }: BlockChange) => {
        // silent：数据搬运（沙子转成掉落实体）；rollback：放置没成功
        if (cause === 'silent' || cause === 'rollback') return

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
