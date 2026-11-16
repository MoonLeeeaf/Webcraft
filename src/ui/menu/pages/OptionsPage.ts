import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { ControlsPage } from './ControlsPage'
import { createButton, createTitle } from './helpers'

export class OptionsPage extends MenuPage {
    constructor(private stack: MenuPageStack) {
        super()
    }

    public build() {
        this.element.appendChild(createTitle('Options'))

        this.element.appendChild(createButton('Video Settings...', () => {
            // 视频设置页后续再补
        }))

        this.element.appendChild(createButton('Controls...', () => {
            this.stack.push(new ControlsPage(this.stack))
        }))

        this.element.appendChild(createButton('Done', () => {
            this.stack.pop()
        }))
    }
}
