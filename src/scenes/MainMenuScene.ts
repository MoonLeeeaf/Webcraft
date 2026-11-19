import { Scene } from '@/core/scene/Scene'
import { Renderer } from '@/render/Renderer'
import { PanoramaBackground } from '@/render/PanoramaBackground'
import { MenuPageStack } from '@/ui/menu/MenuPageStack'
import { MainMenuPage } from '@/ui/menu/pages/MainMenuPage'
import type { WorldOptions } from '@/world/WorldOptions'

/**
 * 主菜单场景。拥有旋转全景天空盒与菜单页栈，不接触世界状态。
 */
export class MainMenuScene extends Scene {
    private stack!: MenuPageStack
    private panorama!: PanoramaBackground

    constructor(
        private renderer: Renderer,
        private onStartGame: (options?: WorldOptions) => void
    ) {
        super()
    }

    onEnter() {
        this.panorama = new PanoramaBackground()
        this.stack = new MenuPageStack({ backdrop: 'panorama' })
        this.stack.push(new MainMenuPage(this.stack, this.onStartGame))
    }

    onExit() {
        this.stack?.destroy()
        this.panorama?.dispose()
    }

    render(_alpha: number, frameDt: number) {
        this.panorama.render(this.renderer, frameDt)
    }
}
