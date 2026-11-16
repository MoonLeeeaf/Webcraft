import { Screen } from '../Screen'
import { OptionsScreen } from './OptionsScreen'
import type { MenuManager } from '../MenuManager'

export class GameMenuScreen extends Screen {
    constructor(private manager: MenuManager) {
        super()
    }

    public build() {
        const title = document.createElement('div')
        title.className = 'menu-title'
        title.textContent = 'Game Menu'
        this.element.appendChild(title)

        // 按钮 1：选项
        const btnOptions = this.createButton('Options...', () => {
            this.manager.push(new OptionsScreen(this.manager))
        })
        this.element.appendChild(btnOptions)

        // 按钮 2：继续游戏
        const btnResume = this.createButton('Back to Game', () => {
            this.manager.close()
        })
        this.element.appendChild(btnResume)
    }

    private createButton(text: string, onClick: () => void): HTMLButtonElement {
        const btn = document.createElement('button')
        btn.className = 'mc-button'
        btn.textContent = text
        btn.addEventListener('click', onClick)
        return btn
    }
}