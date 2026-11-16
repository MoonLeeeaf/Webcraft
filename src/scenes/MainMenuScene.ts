import { Scene } from '@/core/scene/Scene'
import { Renderer } from '@/render/Renderer'
import { MenuPageStack } from '@/ui/menu/MenuPageStack'
import { MainMenuPage } from '@/ui/menu/pages/MainMenuPage'

/**
 * 主菜单场景。只拥有菜单页栈与一张空场景的渲染，不接触世界状态。
 */
export class MainMenuScene extends Scene {
    private stack!: MenuPageStack

    constructor(
        private renderer: Renderer,
        private onStartGame: () => void
    ) {
        super()
    }

    onEnter() {
        this.stack = new MenuPageStack()
        this.stack.push(new MainMenuPage(this.stack, this.onStartGame))
    }

    onExit() {
        this.stack?.destroy()
    }

    render() {
        this.renderer.render()
    }
}
