import { Screen } from '../Screen'
import type { MenuManager } from '../MenuManager'

export class ControlsScreen extends Screen {
    constructor(private manager: MenuManager) {
        super()
    }

    public build() {
        const title = document.createElement('div')
        title.className = 'menu-title'
        title.textContent = 'Controls'
        this.element.appendChild(title)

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