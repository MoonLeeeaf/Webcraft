import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { OptionsPage } from './OptionsPage'
import { createButton, createTitle } from './helpers'

export class GameMenuPage extends MenuPage {
    saving = false

    constructor(
        private stack: MenuPageStack,
        private onResume: () => void,
        private onQuitToTitle: () => Promise<void>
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

        const status = document.createElement('div')
        status.className = 'menu-status'
        status.setAttribute('role', 'status')
        this.element.appendChild(createButton('Save and Quit to Title', async () => {
            if (this.saving) return
            this.saving = true
            const buttons = this.element.querySelectorAll('button')
            buttons.forEach(button => { button.disabled = true })
            status.textContent = 'Saving world…'
            try {
                await this.onQuitToTitle()
            } catch (error) {
                console.error(error)
                status.textContent = 'Could not save the world. Please try again.'
                buttons.forEach(button => { button.disabled = false })
            } finally {
                this.saving = false
            }
        }))
        this.element.append(status)
    }
}
