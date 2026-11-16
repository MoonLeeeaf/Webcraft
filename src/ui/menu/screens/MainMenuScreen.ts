import { Screen } from '../Screen'
import { OptionsScreen } from './OptionsScreen'
import type { MenuManager } from '../MenuManager'

export class MainMenuScreen extends Screen {
    constructor(
        private manager: MenuManager, 
        private onStartGame: () => void
    ) {
        super()
    }

    public build() {
        const title = document.createElement('div')
        title.className = 'menu-title'
        title.textContent = 'Webcraft'
        title.style.fontSize = '48px'
        title.style.marginBottom = '60px'
        this.element.appendChild(title)

        const btnStart = this.createButton('Singleplayer', () => {
            // 启动游戏时，清空菜单栈
            while(this.manager.isOpen) this.manager.pop(false)
            this.onStartGame()
        })
        this.element.appendChild(btnStart)

        const btnOptions = this.createButton('Options...', () => {
            this.manager.push(new OptionsScreen(this.manager))
        })
        this.element.appendChild(btnOptions)

        const btnQuit = this.createButton('Quit Game', () => {
            window.close() // 浏览器通常不允许关闭非脚本打开的窗口
        })
        this.element.appendChild(btnQuit)
    }

    private createButton(text: string, onClick: () => void): HTMLButtonElement {
        const btn = document.createElement('button')
        btn.className = 'mc-button'
        btn.textContent = text
        btn.addEventListener('click', onClick)
        return btn
    }
}