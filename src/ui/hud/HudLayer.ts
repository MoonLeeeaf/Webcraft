import { Player } from '@/player/Player'
import { HudRoot } from './HudRoot'
import { ItemIconCache } from './ItemIconCache'
import { Hotbar } from './Hotbar'
import { DebugHud } from './DebugHud'
import { TouchControls } from './TouchControls'

/**
 * 一次游戏会话的 HUD 组合层。
 *
 * 生命周期与 GameScene 对齐：GameScene.onEnter 创建，onExit 销毁。
 * 仅"离屏图标渲染器"等昂贵共享资源放在应用层（ItemIconCache）。
 */
export class HudLayer {
    readonly element: HTMLElement
    readonly hotbar: Hotbar
    private debug: DebugHud
    private touch: TouchControls

    constructor(
        root: HudRoot,
        icons: ItemIconCache,
        player: Player,
        slots: number[]
    ) {
        this.injectStyles()

        this.element = document.createElement('div')
        this.element.className = 'hud-layer'
        root.mount(this.element)

        const crosshair = document.createElement('div')
        crosshair.id = 'crosshair'
        this.element.appendChild(crosshair)

        const debugEl = document.createElement('div')
        debugEl.id = 'debug'
        this.element.appendChild(debugEl)

        this.debug = new DebugHud(debugEl, player)
        this.hotbar = new Hotbar(this.element, slots, icons)
        this.touch = new TouchControls(this.element, player)
    }

    update(frameDt: number, tickCount: number) {
        this.debug.update(frameDt, tickCount)
        this.touch.update()
    }

    setInputEnabled(enabled: boolean) {
        this.hotbar.setInputEnabled(enabled)
        this.touch.setInputEnabled(enabled)
    }

    getSelectedBlock(): number {
        return this.hotbar.getSelectedBlock()
    }

    dispose() {
        this.touch.dispose()
        this.hotbar.dispose()
        this.debug.dispose()
        this.element.remove()
    }

    private injectStyles() {
        if (document.getElementById('hud-styles')) return
        const style = document.createElement('style')
        style.id = 'hud-styles'
        style.textContent = `
            .hud-layer {
                position: absolute;
                inset: 0;
                pointer-events: none;
            }

            #crosshair {
                position: absolute;
                left: 50%;
                top: 50%;
                width: 20px;
                height: 20px;
                transform: translate(-50%, -50%);
                background:
                    linear-gradient(#fff, #fff) center / 2px 100% no-repeat,
                    linear-gradient(#fff, #fff) center / 100% 2px no-repeat;
                mix-blend-mode: difference;
            }

            #debug {
                position: absolute;
                left: 8px;
                top: 8px;
                font-family: 'Minecraft', monospace;
                font-size: 16px;
                color: #fff;
                text-shadow: 2px 2px 0 #3f3f3f;
                white-space: pre;
                line-height: 1.2;
            }
        `
        document.head.appendChild(style)
    }
}
