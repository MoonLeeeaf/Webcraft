import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { TextField } from '@/ui/widgets/TextField'
import { parseSeed } from '@/world/seed'
import { SaveManager, type WorldSession } from '@/save/SaveManager'
import { createButton, createLabel, createTitle } from './helpers'

/** 创建新世界页：世界名与种子都用通用输入框。 */
export class CreateWorldPage extends MenuPage {
    private readonly defaultSeed = Math.floor(Date.now() / 1000) | 0
    private nameField!: TextField
    private seedField!: TextField
    private createButton!: HTMLButtonElement
    private cancelButton!: HTMLButtonElement
    private status!: HTMLDivElement

    constructor(
        private stack: MenuPageStack,
        private onPlay: (session: WorldSession) => void
    ) {
        super()
    }

    public build() {
        this.element.classList.add('menu-screen--options', 'world-create')
        this.element.appendChild(createTitle('Create New World', '32px', '30px'))

        this.element.appendChild(createLabel('World Name'))
        this.nameField = new TextField({
            width: 200,
            height: 20,
            unitSize: 2,
            value: 'New World',
            maxLength: 32,
            onSubmit: () => this.createWorld(),
        })
        this.nameField.element.style.marginBottom = '14px'
        this.element.appendChild(this.nameField.element)

        this.element.appendChild(createLabel('Seed'))
        this.seedField = new TextField({
            width: 200,
            height: 20,
            unitSize: 2,
            placeholder: 'Leave blank for a random seed',
            maxLength: 32,
            onSubmit: () => this.createWorld(),
        })
        this.seedField.element.style.marginBottom = '14px'
        this.element.appendChild(this.seedField.element)

        this.createButton = createButton('Create New World', () => {
            this.createWorld()
        })
        this.cancelButton = createButton('Cancel', () => {
            this.stack.pop()
        })
        this.status = document.createElement('div')
        this.status.className = 'menu-status'
        this.status.setAttribute('role', 'status')
        this.element.append(this.createButton, this.cancelButton, this.status)
    }

    public onOpen() {
        // 原版 GuiCreateWorld 打开时默认聚焦世界名
        this.nameField.focus()
    }

    public onClose() {
        this.nameField?.blur()
        this.seedField?.blur()
    }

    private async createWorld() {
        if (this.createButton.disabled) return
        const name = this.nameField.value.trim() || 'New World'
        const seed = parseSeed(this.seedField.value, this.defaultSeed)

        this.createButton.disabled = this.cancelButton.disabled = true
        this.status.textContent = 'Creating world…'
        let session: WorldSession
        try {
            session = await SaveManager.create({ name, seed })
        } catch (error) {
            console.error(error)
            this.status.textContent = 'Could not create the world. Please try again.'
            this.createButton.disabled = this.cancelButton.disabled = false
            return
        }
        this.onPlay(session)
    }
}
