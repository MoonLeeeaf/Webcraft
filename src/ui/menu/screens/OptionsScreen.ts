import { Screen } from '../Screen'
import { ControlsScreen } from './ControlsScreen'
import type { MenuManager } from '../MenuManager'

export class OptionsScreen extends Screen {
    constructor(private manager: MenuManager) {
        super()
    }

    public build() {
        const title = document.createElement('div')
        title.className = 'menu-title'
        title.textContent = 'Options'
        this.element.appendChild(title)

        const btnVideo = this.createButton('Video Settings...', () => {
            // 如果有视频设置页就 push 进去
        })
        this.element.appendChild(btnVideo)

        const btnControls = this.createButton('Controls...', () => {
            this.manager.push(new ControlsScreen(this.manager))
        })
        this.element.appendChild(btnControls)

        // Done 按钮（返回上一级）
        const btnDone = this.createButton('Done', () => {
            this.manager.pop()
        })
        this.element.appendChild(btnDone)
    }

    private createButton(text: string, onClick: () => void): HTMLButtonElement {
        const btn = document.createElement('button')
        btn.className = 'mc-button'
        btn.textContent = text
        btn.addEventListener('click', onClick)
        return btn
    }
}