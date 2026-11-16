import * as THREE from 'three'
import { Engine } from '@/core/Engine'
import { Renderer } from '@/render/Renderer'
import { DebugHud } from '@/ui/Debug'
import { World } from '@/world/World'
import { TerrainGenerator } from '@/world/generator/TerrainGenerator'
import { Player } from '@/player/Player'
import { ChunkManager } from '@/world/ChunkManager'
import { Hotbar } from '@/ui/Hotbar'
import { STONE, DIRT, GRASS_BLOCK, SAND, TALL_GRASS_LOWER, AIR } from '@/world/blocks'
import { raycast } from '@/player/Raycast'
import { MenuManager } from '@/ui/menu/MenuManager'
import { MainMenuScreen } from '@/ui/menu/screens/MainMenuScreen'
import { gameEvents } from '@/core/EventBus'
import { GameMenuScreen } from './ui/menu/screens/GameMenuScreen'
import { TouchControls } from './ui/TouchControls'

// 游戏状态枚举
enum GameState {
    MAIN_MENU,
    PLAYING
}

let currentState = GameState.MAIN_MENU

// 全局变量
const container = document.getElementById('game')!
const renderer = new Renderer(container)
const engine = new Engine()
const debug = new DebugHud(document.getElementById('debug')!)
const menuManager = new MenuManager()
let hotbar: Hotbar

let world: World
let player: Player
let chunkManager: ChunkManager
let entityManager: any // 如果之前有实体的话
let highlightMesh: THREE.LineSegments

async function init() {
    // 【修复】：主菜单阶段隐藏整个 HUD（包括准星、快捷栏、F3信息）
    document.getElementById('hud')!.style.display = 'none'

    // 1. 预加载材质 (这里会阻塞等待)
    const loadingText = document.createElement('div')
    loadingText.style.cssText = 'position:fixed;inset:0;display:flex;justify-content:center;align-items:center;color:white;font-family:Minecraft;font-size:24px;background:#333;z-index:9999;'
    loadingText.textContent = 'Loading textures...'
    document.body.appendChild(loadingText)

    await renderer.preloadMaterials()
    document.body.removeChild(loadingText)

    // 【修复】：材质加载完毕后，再实例化 Hotbar，这样就不会出现紫黑块了
    hotbar = new Hotbar(renderer, [
        STONE, DIRT, GRASS_BLOCK, SAND, TALL_GRASS_LOWER, STONE, STONE, STONE, STONE
    ])

    // 2. 材质加载完毕，显示主菜单
    renderer.scene.background = new THREE.Color(0x87ceeb)
    menuManager.push(new MainMenuScreen(menuManager, startGame))

    engine.start()
}

let touchControls: TouchControls | null = null

function startGame() {
    currentState = GameState.PLAYING
    document.getElementById('hud')!.style.display = 'block'

    // 1. 初始化世界与玩家
    world = new World()
    const gen = new TerrainGenerator(Date.now()) // 使用随机种子
    chunkManager = new ChunkManager(world, gen, renderer)

    player = new Player(world, renderer.camera)
    player.position.set(0, 40, 0)
    debug.setPlayer(player)

    // 【新增】：初始化触摸控制（如果是在手机上，它会自动显示）
    touchControls = new TouchControls(player)

    // 2. 准星线框
    const boxGeo = new THREE.BoxGeometry(1.002, 1.002, 1.002)
    const edges = new THREE.EdgesGeometry(boxGeo)
    highlightMesh = new THREE.LineSegments(edges, new THREE.LineBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.4 }))
    highlightMesh.visible = false
    renderer.scene.add(highlightMesh)

    if (!('ontouchstart' in window || navigator.maxTouchPoints > 0)) {
        renderer.renderer.domElement.requestPointerLock()
    }
}

// === 游戏动作 ===
function handleAction(type: 'break' | 'place') {
    if (currentState !== GameState.PLAYING || menuManager.isOpen) return

    const camDir = new THREE.Vector3()
    renderer.camera.getWorldDirection(camDir)
    const hit = raycast(world, renderer.camera.position, camDir, 6)

    if (hit) {
        if (type === 'break') {
            world.setBlock(hit.x, hit.y, hit.z, AIR)
        } else if (type === 'place') {
            const px = hit.x + hit.nx
            const py = hit.y + hit.ny
            const pz = hit.z + hit.nz
            if (!intersectsPlayer(px, py, pz)) {
                world.setBlock(px, py, pz, hotbar.getSelectedBlock())
            }
        }
    }
}

function intersectsPlayer(px: number, py: number, pz: number): boolean {
    if (!player) return false
    const pMinX = player.position.x - player.width / 2
    const pMaxX = player.position.x + player.width / 2
    const pMinY = player.position.y
    const pMaxY = player.position.y + player.height
    const pMinZ = player.position.z - player.width / 2
    const pMaxZ = player.position.z + player.width / 2
    return (pMinX < px + 1 && pMaxX > px) && (pMinY < py + 1 && pMaxY > py) && (pMinZ < pz + 1 && pMaxZ > pz)
}

// === 事件绑定 ===
document.addEventListener('contextmenu', e => e.preventDefault())
document.addEventListener('mousedown', (e) => {
    if (currentState !== GameState.PLAYING || menuManager.isOpen) return
    if (!document.pointerLockElement) return
    if (e.button === 0) handleAction('break')
    else if (e.button === 2) handleAction('place')
})

gameEvents.on('touch-break-block', () => handleAction('break'))
gameEvents.on('touch-place-block', () => handleAction('place'))

// 处理 Esc 暂停 (只在游玩状态下生效)
document.addEventListener('pointerlockchange', () => {
    if (currentState === GameState.PLAYING) {
        if (!document.pointerLockElement && !menuManager.isOpen) {
            menuManager.push(new GameMenuScreen(menuManager))
        }
    }
})

// === 主循环 ===
let tickCount = 0
engine.onTick = () => {
    tickCount++
    if (currentState !== GameState.PLAYING || menuManager.isOpen) return

    player.update(1 / 30)
}

engine.onRender = (alpha, frameDt) => {
    if (currentState !== GameState.PLAYING) {
        // 主菜单下只需渲染背景
        renderer.render()
        return
    }

    player.render(alpha)
    chunkManager.update(player.position.x, player.position.z)

    if (world.dirtyChunks.size > 0) {
        for (const key of world.dirtyChunks) {
            const [cx, cz] = key.split(',').map(Number)
            chunkManager.rebuildChunk(cx, cz)
        }
        world.dirtyChunks.clear()
    }

    const camDir = new THREE.Vector3()
    renderer.camera.getWorldDirection(camDir)
    const hit = raycast(world, renderer.camera.position, camDir, 6)
    if (hit) {
        highlightMesh.visible = true
        highlightMesh.position.set(hit.x + 0.5, hit.y + 0.5, hit.z + 0.5)
    } else {
        highlightMesh.visible = false
    }

    renderer.render()
    debug.update(frameDt, tickCount)
}

init().catch(console.error)