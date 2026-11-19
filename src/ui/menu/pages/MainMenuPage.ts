import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import type { WorldOptions } from '@/world/WorldOptions'
import { OptionsPage } from './OptionsPage'
import { openWorldSelect } from './WorldSelectPage'
import { createButton, createTitle } from './helpers'

export class MainMenuPage extends MenuPage {
    constructor(
        private stack: MenuPageStack,
        private onStartGame: (options?: WorldOptions) => void
    ) {
        super()
    }

    public build() {
        this.element.appendChild(createTitle('Webcraft', '48px', '60px'))

        this.element.appendChild(createButton('Singleplayer', () => {
            openWorldSelect(this.stack, this.onStartGame)
        }))

        this.element.appendChild(createButton('Options...', () => {
            this.stack.push(new OptionsPage(this.stack))
        }))

        this.element.appendChild(createButton('Quit Game', () => {
            window.close()
        }))
    }
}
