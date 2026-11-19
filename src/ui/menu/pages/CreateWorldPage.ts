import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { TextField } from '@/ui/widgets/TextField'
import { parseSeed } from '@/world/seed'
import type { WorldOptions } from '@/world/WorldOptions'
import { createButton, createLabel, createTitle } from './helpers'

/** 创建新世界页：世界名与种子都用通用输入框。 */
export class CreateWorldPage extends MenuPage {
    private nameField!: TextField
    private seedField!: TextField

    constructor(
        private stack: MenuPageStack,
        private onPlay: (options?: WorldOptions) => void
    ) {
        super()
    }

    public build() {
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

        this.element.appendChild(createButton('Create New World', () => {
            this.createWorld()
        }))

        this.element.appendChild(createButton('Cancel', () => {
            this.stack.pop()
        }))
    }

    public onOpen() {
        // 原版 GuiCreateWorld 打开时默认聚焦世界名
        this.nameField.focus()
    }

    public onClose() {
        this.nameField?.blur()
        this.seedField?.blur()
    }

    private createWorld() {
        const name = this.nameField.value.trim() || 'New World'
        const seed = parseSeed(this.seedField.value)

        this.onPlay({ name, seed })
    }
}
