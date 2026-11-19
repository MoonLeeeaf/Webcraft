import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { createButton, createTitle } from './helpers'

export class ControlsPage extends MenuPage {
    constructor(private stack: MenuPageStack) {
        super()
    }

    public build() {
        if (!this.stack.inGame) {
            this.element.classList.add('menu-screen--options')
        }

        this.element.appendChild(createTitle('Controls'))

        this.element.appendChild(createButton('Done', () => {
            this.stack.pop()
        }))
    }
}
