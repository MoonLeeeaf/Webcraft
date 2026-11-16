import { ItemIconCache } from './ItemIconCache'

/**
 * 游戏内快捷栏。实例归 GameScene 所有，通过 HudLayer 挂载。
 * 顶层元素本身由 HudLayer 提供，Hotbar 只管理自己的子容器。
 */
export class Hotbar {
    private slots: number[]
    private currentIndex = 0
    private container: HTMLElement
    private selectionEl: HTMLElement
    private slotEls: HTMLElement[] = []
    private inputEnabled = true

    constructor(
        mount: HTMLElement,
        initialBlocks: number[],
        private icons: ItemIconCache
    ) {
        this.slots = initialBlocks

        this.injectStyles()

        this.container = document.createElement('div')
        this.container.id = 'hotbar-container'

        const bg = document.createElement('div')
        bg.className = 'hotbar-bg'
        this.container.appendChild(bg)

        this.selectionEl = document.createElement('div')
        this.selectionEl.className = 'hotbar-selection'
        this.container.appendChild(this.selectionEl)

        mount.appendChild(this.container)

        this.buildDOM()
        this.setupInputs()
    }

    private injectStyles() {
        if (document.getElementById('hotbar-styles')) return
        const style = document.createElement('style')
        style.id = 'hotbar-styles'
        style.textContent = `
            #hotbar-container {
                position: absolute;
                bottom: 20px;
                left: 50%;
                transform: translateX(-50%);
                width: 364px;
                height: 44px;
                pointer-events: none;
                image-rendering: pixelated;
                z-index: 100;
            }
            .hotbar-bg {
                position: absolute;
                width: 182px;
                height: 22px;
                background-image: url('/gui/widgets.png');
                background-position: 0px 0px;
                background-size: 256px 256px;
                transform: scale(2);
                transform-origin: top left;
            }
            .hotbar-selection {
                position: absolute;
                top: -2px;
                left: -2px;
                width: 24px;
                height: 24px;
                background-image: url('/gui/widgets.png');
                background-position: 0px -22px;
                background-size: 256px 256px;
                transform: scale(2);
                transform-origin: top left;
                transition: left 0.05s ease-out;
                z-index: 10;
            }
            .hotbar-slot {
                position: absolute;
                top: 2px;
                width: 40px;
                height: 40px;
                display: flex;
                justify-content: center;
                align-items: center;
                z-index: 5;
            }
            .hotbar-slot img {
                width: 32px;
                height: 32px;
                image-rendering: pixelated;
                pointer-events: none;
            }
        `
        document.head.appendChild(style)
    }

    private buildDOM() {
        this.slotEls.forEach(el => el.remove())
        this.slotEls = []

        this.slots.forEach((blockId, i) => {
            const slot = document.createElement('div')
            slot.className = 'hotbar-slot'
            slot.style.left = `${(i * 40) + 2}px`

            const iconUrl = this.icons.get(blockId)
            if (iconUrl) {
                const img = document.createElement('img')
                img.src = iconUrl
                slot.appendChild(img)
            }

            this.container.appendChild(slot)
            this.slotEls.push(slot)
        })

        this.updateSelection()
    }

    private onKeyDown = (e: KeyboardEvent) => {
        if (!this.inputEnabled) return
        if (!e.code.startsWith('Digit')) return

        const num = parseInt(e.code.replace('Digit', ''))
        if (num >= 1 && num <= 9) {
            this.setIndex(num - 1)
        }
    }

    private onWheel = (e: WheelEvent) => {
        if (!this.inputEnabled || !document.pointerLockElement) return

        if (e.deltaY > 0) {
            this.setIndex((this.currentIndex + 1) % 9)
        } else if (e.deltaY < 0) {
            this.setIndex((this.currentIndex - 1 + 9) % 9)
        }
    }

    private setupInputs() {
        window.addEventListener('keydown', this.onKeyDown)
        window.addEventListener('wheel', this.onWheel)
    }

    public setInputEnabled(enabled: boolean) {
        this.inputEnabled = enabled
    }

    public setIndex(index: number) {
        this.currentIndex = index
        this.updateSelection()
    }

    public getSelectedBlock(): number {
        return this.slots[this.currentIndex]
    }

    private updateSelection() {
        const left = this.currentIndex * 40
        this.selectionEl.style.left = `${left}px`
    }

    public dispose() {
        window.removeEventListener('keydown', this.onKeyDown)
        window.removeEventListener('wheel', this.onWheel)
        this.container.remove()
        this.slotEls = []
    }
}
