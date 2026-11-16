import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { OptionsPage } from './OptionsPage'
import { createButton, createTitle } from './helpers'

export class GameMenuPage extends MenuPage {
    constructor(
        private stack: MenuPageStack,
        private onResume: () => void,
        private onQuitToTitle: () => void
    ) {
        super()
    }

    public build() {
        this.element.appendChild(createTitle('Game Menu'))

        this.element.appendChild(createButton('Options...', () => {
            this.stack.push(new OptionsPage(this.stack))
        }))

        this.element.appendChild(createButton('Back to Game', () => {
            this.onResume()
        }))

        this.element.appendChild(createButton('Save and Quit to Title', () => {
            // TODO: 存档系统完成后改为"保存并退出"；当前直接销毁世界
            this.onQuitToTitle()
        }))
    }
}
