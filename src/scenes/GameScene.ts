import * as THREE from 'three'
import { Scene } from '@/core/scene/Scene'
import { SceneManager } from '@/core/scene/SceneManager'
import { Renderer } from '@/render/Renderer'
import { BlockParticles } from '@/render/BlockParticles'
import { World, type BlockChange } from '@/world/World'
import { TerrainGenerator } from '@/world/generator/TerrainGenerator'
import { McpeTerrainGenerator } from '@/world/generator/McpeTerrainGenerator'
import { ChunkManager } from '@/world/ChunkManager'
import { Player } from '@/player/Player'
import { raycast } from '@/player/Raycast'
import { AABB } from '@/world/phys'
import { EntityManager } from '@/entities/EntityManager'
import { FallingBlockEntity } from '@/entities/FallingBlockEntity'
import { HudRoot } from '@/ui/hud/HudRoot'
import { HudLayer } from '@/ui/hud/HudLayer'
import { ItemIconCache } from '@/ui/hud/ItemIconCache'
import { PauseScene } from './PauseScene'
import { InventoryScene } from './InventoryScene'
import { SaveManager, type SaveData, type WorldSession } from '@/save/SaveManager'
import { gameEvents } from '@/core/EventBus'
import { registry } from '@/world/BlockRegistry'
import { SoundManager } from '@/audio/SoundManager'
import { AIR, STONE, DIRT, GRASS_BLOCK, SAND } from '@/world/blocks'
import { LiquidBlock } from '@/world/blocks/LiquidBlock'
import {
    COBBLESTONE, PLANKS_OAK, LOG_OAK, GLASS, WOOL_WHITE,
} from '@/world/blocks'

// 新世界以及尚未保存快捷栏的旧世界的默认物品。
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
    private particles!: BlockParticles
    private player!: Player
    private hud!: HudLayer
    private highlightMesh!: THREE.LineSegments
    private tickCount = 0
    private paused = false
    private active = false
    private saveInterval = 0
    private saveTimeout: number | null = null
    private saveQueue: Promise<void> = Promise.resolve()
    private quitting = false
    private isReady = false

    constructor(
        private renderer: Renderer,
        private scenes: SceneManager,
        private icons: ItemIconCache,
        private hudRoot: HudRoot,
        private sounds: SoundManager,
        private onQuitToTitle: () => void,
        private session: WorldSession
    ) {
        super()
    }

    onEnter() {
        this.active = true
        this.isReady = false
        const saveData = this.session.data

        this.world = new World()
        this.world.onBlockChanged = this.onBlockChanged

        const terrain = saveData.terrain && saveData.terrain !== 'legacy'
            ? new McpeTerrainGenerator(saveData.seed, saveData.terrain) : new TerrainGenerator(saveData.seed)
        this.chunkManager = new ChunkManager(this.world, terrain, this.renderer,
            key => SaveManager.readChunk(this.session.id, key))
        this.entities = new EntityManager(this.renderer)
        this.particles = new BlockParticles(this.renderer, this.world)

        this.player = new Player(this.world, this.renderer.camera)
        this.player.position.set(saveData.playerPosition.x, saveData.playerPosition.y, saveData.playerPosition.z)
        this.player.prevPosition.copy(this.player.position)
        this.player.yaw = saveData.playerYaw
        this.player.pitch = saveData.playerPitch

        const slots = saveData.hotbar?.length === 9
            ? saveData.hotbar.map(key => key ? registry.getByName(key)?.id ?? AIR : AIR)
            : HOTBAR_SLOTS
        this.hud = new HudLayer(this.hudRoot, this.icons, this.player, slots)

        this.createHighlight()
        this.bindInput()
        this.requestPointerLock()
        
        this.isReady = true
    }

    private saveGame(): Promise<void> {
        const data: SaveData = {
            seed: this.session.data.seed,
            terrain: this.session.data.terrain ?? 'legacy',
            playerPosition: {
                x: this.player.position.x,
                y: this.player.position.y,
                z: this.player.position.z
            },
            playerYaw: this.player.yaw,
            playerPitch: this.player.pitch,
            hotbar: this.hud.hotbar.snapshot().map(id => id ? registry.get(id)?.key ?? null : null),
            timestamp: Date.now()
        }
        // 先前失败的自动保存不能阻止最新快照（尤其是退出存档）重试。
        const save = this.saveQueue.then(async () => {
            const chunks = this.world.captureChunks()
            await SaveManager.save(this.session.id, data, chunks)
            this.world.acknowledgeChunks(chunks)
        })
        this.saveQueue = save.catch(() => {})
        return save
    }

    private autosave() {
        if (!this.active || this.quitting) return
        void this.saveGame().catch(error => console.error('Could not autosave world:', error))
    }

    private cancelScheduledSave() {
        if (this.saveTimeout !== null) window.clearTimeout(this.saveTimeout)
        this.saveTimeout = null
    }

    onExit() {
        this.active = false
        this.cancelScheduledSave()
        if (!this.isReady) return
        this.isReady = false
        this.unbindInput()
        if (this.world) this.world.onBlockChanged = undefined

        this.hud?.dispose()
        this.entities?.dispose()
        this.particles?.dispose()
        this.chunkManager?.dispose()
        this.destroyHighlight()
        this.player?.dispose()
    }

    onPause() {
        if (!this.isReady) return
        this.paused = true
        this.chunkManager.paused = true
        this.hud.setInputEnabled(false)
        this.player.setInputEnabled(false)
    }

    onResume() {
        if (!this.isReady) return
        this.paused = false
        this.chunkManager.paused = false
        this.hud.setInputEnabled(true)
        this.player.setInputEnabled(true)
        this.requestPointerLock()
    }

    tick(dt: number) {
        if (!this.isReady || this.paused) return
        this.tickCount++
        this.world.liquids.tick()

        // Player 的物理常数是「每 tick」口径，Engine 已经按固定 TICK_MS 调用
        if (this.chunkManager.isColumnReady(this.player.position.x, this.player.position.z)) {
            this.player.update()
            this.entities.update(dt / 1000)
        }

        // 每 30 秒自动保存一次
        this.saveInterval += dt
        if (this.saveInterval > 30000) {
            this.saveInterval = 0
            this.autosave()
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
            this.world.lighting.process()
            this.rebuildDirtyChunks()
            this.updateHighlight()
            this.particles.update(frameDt / 1000)
        }

        this.renderer.render()
        this.hud.update(frameDt, this.tickCount)
    }

    async quitToTitle() {
        if (this.quitting) return
        this.quitting = true
        this.cancelScheduledSave()
        try {
            await this.saveGame()
            this.onQuitToTitle()
        } finally {
            this.quitting = false
        }
    }

    // === 世界 ===

    private rebuildDirtyChunks() {
        if (this.world.dirtyChunks.size === 0) return

        let remaining = 6
        for (const key of this.world.dirtyChunks) {
            if (remaining-- === 0) break
            this.world.dirtyChunks.delete(key)
            const [cx, cy, cz] = key.split(',').map(Number)
            this.chunkManager.rebuildChunk(cx, cy, cz)
        }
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
        const selected = registry.get(this.hud.getSelectedBlock())
        const hit = raycast(this.world, this.renderer.camera.position, camDir, 6, selected instanceof LiquidBlock ? selected.id : undefined)

        if (hit) {
            this.highlightMesh.visible = true
            const def = registry.get(this.world.getBlock(hit.x, hit.y, hit.z))
            const state = this.world.getBlockData(hit.x, hit.y, hit.z)
            const boxes = def instanceof LiquidBlock ? def.getLiquidSelection(hit.x, hit.y, hit.z, state, this.world) :
                def?.getSelectionBoxes(hit.x, hit.y, hit.z, state, this.world)
            const { x, y, z } = hit.pos
            const box = boxes?.find(b => x >= b.x0 - 1e-8 && x <= b.x1 + 1e-8 && y >= b.y0 - 1e-8 && y <= b.y1 + 1e-8 && z >= b.z0 - 1e-8 && z <= b.z1 + 1e-8)
            this.highlightMesh.position.set(box ? (box.x0 + box.x1) / 2 : hit.x + 0.5,
                box ? (box.y0 + box.y1) / 2 : hit.y + 0.5, box ? (box.z0 + box.z1) / 2 : hit.z + 0.5)
            this.highlightMesh.scale.set(box ? box.x1 - box.x0 : 1, box ? box.y1 - box.y0 : 1, box ? box.z1 - box.z0 : 1)
        } else {
            this.highlightMesh.visible = false
        }
    }

    // === 交互 ===

    private handleAction(type: 'break' | 'place') {
        if (!this.active || this.paused) return

        const camDir = new THREE.Vector3()
        this.renderer.camera.getWorldDirection(camDir)
        const selected = registry.get(this.hud.getSelectedBlock())
        const hit = raycast(this.world, this.renderer.camera.position, camDir, 6,
            type === 'break' && selected instanceof LiquidBlock ? selected.id : undefined)
        if (!hit) return

        if (type === 'break') {
            this.world.setBlock(hit.x, hit.y, hit.z, AIR, 'player-break')
        } else {
            const sneaking = this.player.keys.ShiftLeft || this.player.keys.ShiftRight
            const target = registry.get(this.world.getBlock(hit.x, hit.y, hit.z))
            const direction = { x: -Math.sin(this.player.yaw), z: -Math.cos(this.player.yaw) }
            const used = !sneaking && target?.use(this.world, hit.x, hit.y, hit.z, direction)
            if (used) {
                if (typeof used === 'string') {
                    this.sounds.playBlockSound(used, { x: hit.x + 0.5, y: hit.y + 0.5, z: hit.z + 0.5 })
                }
                this.scheduleSave()
                return
            }
            const normal = hit.faceNormal()
            const px = hit.x + normal.x
            const py = hit.y + normal.y
            const pz = hit.z + normal.z
            if (!selected || selected.id === AIR) return
            const context = { normal,
                direction,
                hitY: hit.pos.y - hit.y, localX: hit.pos.x - hit.x, localZ: hit.pos.z - hit.z }
            const playerBox = this.playerCollisionBox()
            const tryMerge = (x: number, y: number, z: number, adjacent: boolean) => {
                if (this.world.getBlock(x, y, z) !== selected.id) return false
                const merged = selected.getMergedData(this.world.getBlockData(x, y, z), context, adjacent)
                if (merged === undefined) return false
                if (!selected.getCollisionBoxes(x, y, z, merged).some(box => box.intersects(playerBox)) &&
                    this.world.setBlock(x, y, z, selected.id, 'player-place', merged)) {
                    this.scheduleSave()
                    this.sounds.playBlockPlace(selected.sound, { x: x + 0.5, y: y + 0.5, z: z + 0.5 })
                }
                return true
            }
            if (tryMerge(hit.x, hit.y, hit.z, false) || tryMerge(px, py, pz, true)) return
            const states = selected.getPlacementStates(context)
            if (!states.length) return
            if (states.some((data, i) => {
                const existing = this.world.getBlock(px, py + i, pz)
                const liquid = registry.get(existing) instanceof LiquidBlock
                const replaceable = liquid && states.length === 1 && (!(selected instanceof LiquidBlock) || existing === selected.id)
                return (existing !== AIR && !replaceable) ||
                    selected.getCollisionBoxes(px, py + i, pz, data, this.world).some(box => box.intersects(playerBox))
            })) return
            this.world.setBlock(px, py, pz, selected.id, 'player-place', states[0])
        }
    }

    private scheduleSave() {
        this.cancelScheduledSave()
        this.saveTimeout = window.setTimeout(() => {
            this.saveTimeout = null
            this.autosave()
        }, 2000) // 操作后 2 秒防抖保存
    }

    /** 连锁反应也发声；纯数据搬运和放置撤销不发声。 */
    private onBlockChanged = ({ x, y, z, oldId, newId, cause }: BlockChange) => {
        // silent：数据搬运（沙子转成掉落实体）；rollback：放置没成功
        if (cause === 'silent' || cause === 'rollback') return
        
        this.scheduleSave()

        // 用方块中心作为音源位置，交给 SoundManager 做距离衰减
        const at = { x: x + 0.5, y: y + 0.5, z: z + 0.5 }

        if (oldId !== AIR && !(registry.get(oldId) instanceof LiquidBlock)) {
            const oldBlock = registry.get(oldId)
            if (oldBlock) {
                this.sounds.playBlockBreak(oldBlock.breakSound, at)
                if (newId === AIR) this.particles.burst(oldBlock.getMaterial('side').key, at.x, at.y, at.z)
            }
        }
        if (newId !== 0 && cause === 'player-place') {
            const newBlock = registry.get(newId)
            if (newBlock) this.sounds.playBlockPlace(newBlock.sound, at)
        }
    }

    private playerCollisionBox(): AABB {
        const pMinX = this.player.position.x - this.player.width / 2
        const pMaxX = this.player.position.x + this.player.width / 2
        const pMinY = this.player.position.y
        const pMaxY = this.player.position.y + this.player.height
        const pMinZ = this.player.position.z - this.player.width / 2
        const pMaxZ = this.player.position.z + this.player.width / 2
        return new AABB(pMinX, pMinY, pMinZ, pMaxX, pMaxY, pMaxZ)
    }

    // === 输入 ===

    private bindInput() {
        document.addEventListener('keydown', this.onInventoryKey)
        document.addEventListener('contextmenu', this.onContextMenu)
        document.addEventListener('mousedown', this.onMouseDown)
        document.addEventListener('pointerlockchange', this.onPointerLockChange)
        this.renderer.renderer.domElement.addEventListener('click', this.onCanvasClick)
        gameEvents.on('touch-break-block', this.onTouchBreak)
        gameEvents.on('touch-place-block', this.onTouchPlace)
        gameEvents.on('spawn-falling-block', this.onSpawnFallingBlock)
        gameEvents.on('player-land', this.onPlayerLand)
        gameEvents.on('pause-game', this.onPauseRequest)
        gameEvents.on('open-inventory', this.openInventory)
    }

    private unbindInput() {
        document.removeEventListener('keydown', this.onInventoryKey)
        document.removeEventListener('contextmenu', this.onContextMenu)
        document.removeEventListener('mousedown', this.onMouseDown)
        document.removeEventListener('pointerlockchange', this.onPointerLockChange)
        this.renderer.renderer.domElement.removeEventListener('click', this.onCanvasClick)
        gameEvents.off('touch-break-block', this.onTouchBreak)
        gameEvents.off('touch-place-block', this.onTouchPlace)
        gameEvents.off('spawn-falling-block', this.onSpawnFallingBlock)
        gameEvents.off('player-land', this.onPlayerLand)
        gameEvents.off('pause-game', this.onPauseRequest)
        gameEvents.off('open-inventory', this.openInventory)
    }

    private onContextMenu = (e: MouseEvent) => {
        e.preventDefault()
    }

    private onInventoryKey = (event: KeyboardEvent) => {
        if (event.code !== 'KeyE' || event.repeat || event.isComposing || event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey || this.paused) return
        event.preventDefault()
        this.openInventory()
    }

    private openInventory = () => {
        if (!this.isReady || !this.active || this.paused) return
        this.scenes.push(new InventoryScene(this.scenes, this.hud.hotbar, this.icons, () => this.scheduleSave()))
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
