import { Engine } from '@/core/Engine'
import { Renderer } from '@/render/Renderer'
import { SceneManager } from '@/core/scene/SceneManager'
import { MainMenuScene } from '@/scenes/MainMenuScene'
import { GameScene } from '@/scenes/GameScene'
import { HudRoot } from '@/ui/hud/HudRoot'
import { ItemIconCache } from '@/ui/hud/ItemIconCache'
import { gameEvents } from '@/core/EventBus'
import { SoundManager } from '@/audio/SoundManager'
import { SettingsStore } from '@/settings/SettingsStore'
import type { WorldOptions } from '@/world/WorldOptions'
import type { UiSoundName } from '@/config/assets'

const container = document.getElementById('game')!
const renderer = new Renderer(container)
const engine = new Engine()
const scenes = new SceneManager()
const sounds = new SoundManager()

gameEvents.on<{ name: UiSoundName }>('ui-sound', ({ name }) => sounds.playUi(name))
gameEvents.on<number>('sound-volume', (volume) => sounds.setVolume(volume))

let hudRoot: HudRoot
let icons: ItemIconCache

function showMainMenu() {
    scenes.replaceAll(new MainMenuScene(renderer, startGame))
}

function startGame(options?: WorldOptions) {
    scenes.replaceAll(new GameScene(renderer, scenes, icons, hudRoot, sounds, showMainMenu, options))
}

async function init() {
    const loadingText = document.createElement('div')
    loadingText.style.cssText = 'position:fixed;inset:0;display:flex;justify-content:center;align-items:center;color:white;font-family:Minecraft;font-size:24px;background:#333;z-index:9999;'
    loadingText.textContent = 'Loading textures...'
    document.body.appendChild(loadingText)

    await Promise.all([renderer.preloadMaterials(), SettingsStore.load()])
    sounds.setVolume(SettingsStore.get('soundVolume'))
    loadingText.remove()

    // 应用级共享资源：只创建一次，生命周期与页面一致
    hudRoot = new HudRoot()
    icons = new ItemIconCache(renderer)
    // 音效的听者固定用摄像机：相机对象全局唯一，不需要随场景重建
    sounds.setListenerProvider(() => renderer.camera.position)

    showMainMenu()

    engine.onTick = (dt) => scenes.tick(dt)
    engine.onRender = (alpha, frameDt) => scenes.render(alpha, frameDt)
    engine.start()
}

init().catch(console.error)
