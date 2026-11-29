import { Scene } from '@/core/scene/Scene'
import { SceneManager } from '@/core/scene/SceneManager'
import { MenuPageStack } from '@/ui/menu/MenuPageStack'
import { GameMenuPage } from '@/ui/menu/pages/GameMenuPage'
import type { GameScene } from './GameScene'

/**
 * 暂停覆盖层。压栈时下层 GameScene 停止 tick、继续渲染，
 * 上层只负责菜单 DOM 与指针锁切换。
 */
export class PauseScene extends Scene {
    readonly isOverlay = true
    private stack!: MenuPageStack
    private menu!: GameMenuPage

    constructor(
        private scenes: SceneManager,
        private game: GameScene
    ) {
        super()
    }

    onEnter() {
        document.exitPointerLock()

        this.stack = new MenuPageStack({ inGame: true })
        this.menu = new GameMenuPage(
            this.stack,
            () => this.resume(),
            () => this.game.quitToTitle()
        )
        this.stack.push(this.menu)

        document.addEventListener('keydown', this.onKeyDown)
    }

    onExit() {
        document.removeEventListener('keydown', this.onKeyDown)
        this.stack.destroy()
    }

    private onKeyDown = (e: KeyboardEvent) => {
        if (e.code !== 'Escape' || this.menu.saving) return

        if (this.stack.depth > 1) {
            this.stack.pop()
        } else {
            this.resume()
        }
    }

    private resume() {
        this.scenes.pop()
    }
}
