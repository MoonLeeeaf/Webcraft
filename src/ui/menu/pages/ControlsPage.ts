import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { createButton, createTitle } from './helpers'

export class ControlsPage extends MenuPage {
    constructor(private stack: MenuPageStack) {
        super()
    }

    public build() {
        this.element.appendChild(createTitle('Controls'))

        this.element.appendChild(createButton('Done', () => {
            this.stack.pop()
        }))
    }
}
