import { ItemIconCache } from './ItemIconCache'
import { GUI_TEXTURES } from '@/config/assets'

/**
 * 游戏内快捷栏。实例归 GameScene 所有，通过 HudLayer 挂载。
 * 顶层元素本身由 HudLayer 提供，Hotbar 只管理自己的子容器。
 *
 * 输入：键盘 1-9、鼠标滚轮，以及直接点按/拖动格子（触屏与鼠标都可用）。
 * 快捷栏位于触摸层之上，点按时不会误触发视角拖动或挖/放方块。
 */
export class Hotbar {
    private slots: number[]
    private currentIndex = 0
    private container: HTMLElement
    private selectionEl: HTMLElement
    private slotEls: HTMLElement[] = []
    private inputEnabled = true
    private activePointerId: number | null = null

    constructor(
        mount: HTMLElement,
        initialBlocks: number[],
        private icons: ItemIconCache
    ) {
        this.slots = [...initialBlocks]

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
                pointer-events: auto;
                touch-action: none;
                user-select: none;
                -webkit-tap-highlight-color: transparent;
                image-rendering: pixelated;
                /* 高于 TouchControls 的 200，点按快捷栏不会落到视角层 */
                z-index: 300;
                cursor: pointer;
            }
            .hotbar-bg {
                position: absolute;
                width: 182px;
                height: 22px;
                background-image: url('${GUI_TEXTURES}/widgets.png');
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
                background-image: url('${GUI_TEXTURES}/widgets.png');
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

            const iconUrl = blockId ? this.icons.get(blockId) : ''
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

        // 触屏/鼠标：点按选格，按住横向拖动可以连续切换
        this.container.addEventListener('pointerdown', this.onPointerDown)
        this.container.addEventListener('pointermove', this.onPointerMove)
        this.container.addEventListener('pointerup', this.onPointerEnd)
        this.container.addEventListener('pointercancel', this.onPointerEnd)
    }

    private onPointerDown = (e: PointerEvent) => {
        if (!this.inputEnabled) return
        if (e.pointerType === 'mouse' && e.button !== 0) return

        e.preventDefault()
        this.activePointerId = e.pointerId
        this.container.setPointerCapture(e.pointerId)
        this.selectAt(e.clientX)
    }

    private onPointerMove = (e: PointerEvent) => {
        if (!this.inputEnabled || e.pointerId !== this.activePointerId) return

        e.preventDefault()
        this.selectAt(e.clientX)
    }

    private onPointerEnd = (e: PointerEvent) => {
        if (e.pointerId !== this.activePointerId) return

        this.activePointerId = null
        if (this.container.hasPointerCapture(e.pointerId)) {
            this.container.releasePointerCapture(e.pointerId)
        }
    }

    /** 按落点换算槽位；落在间隙或拖出快捷栏时取最近的格子 */
    private selectAt(clientX: number) {
        let nearest = 0
        let nearestDistance = Infinity

        for (let i = 0; i < this.slotEls.length; i++) {
            const rect = this.slotEls[i].getBoundingClientRect()
            if (clientX >= rect.left && clientX < rect.right) {
                this.setIndex(i)
                return
            }

            const distance = Math.abs(clientX - (rect.left + rect.width / 2))
            if (distance < nearestDistance) {
                nearestDistance = distance
                nearest = i
            }
        }

        this.setIndex(nearest)
    }

    public setInputEnabled(enabled: boolean) {
        this.inputEnabled = enabled
    }

    public setIndex(index: number) {
        if (index === this.currentIndex) return

        this.currentIndex = index
        this.updateSelection()
    }

    public getSelectedBlock(): number {
        return this.slots[this.currentIndex]
    }

    getSlot(index: number): number {
        return this.slots[index] ?? 0
    }

    setSlot(index: number, blockId: number) {
        if (index < 0 || index >= this.slots.length || this.slots[index] === blockId) return
        this.slots[index] = blockId
        this.buildDOM()
    }

    snapshot() {
        return this.slots.slice()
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
