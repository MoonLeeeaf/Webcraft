import { GUI_TEXTURES } from '@/config/assets'
import { gameEvents } from '@/core/EventBus'

/**
 * Java 1.12.2 风格的拖拽滑条。
 *
 * 素材全部来自 `textures/gui/widgets.png`：
 * - 滑轨：按钮的禁用行 y=46，左右两半各取 width/2（GuiButton.drawButton）
 * - 滑块：正常按钮行 y=66 最左/最右各 4px，拼成 8px 宽（GuiOptionSlider）
 *
 * 尺寸单位是「GUI 像素」，`unitSize` 决定 1 GUI 像素放大成多少 CSS 像素。
 * 默认 150×20，unitSize=2 时实际绘制 300×40，和现有 400×40 菜单按钮同一比例。
 */
const WIDGETS_TEXTURE = `${GUI_TEXTURES}/widgets.png`

/** 按钮各状态在 widgets.png 里的起始 y */
const TRACK_TEXTURE_V = 46
const KNOB_TEXTURE_V = 66
/** 滑块右半部分在 widgets.png 里的 u */
const KNOB_TEXTURE_RIGHT_U = 196

/** 滑块固定 8 GUI 像素宽（左右各 4px） */
const KNOB_WIDTH = 8

export type SliderLabel = string | ((value: number) => string)

export interface SliderOptions {
    /** 1 GUI 像素对应的 CSS 像素，默认 2 */
    unitSize?: number
    /** 总宽度（GUI 像素），默认 150 */
    width?: number
    /** 总高度（GUI 像素），默认 20 */
    height?: number
    /** 初始值 0..1，默认 0 */
    value?: number
    /** 滑条上显示的文字；传函数时会随值重新计算 */
    label?: SliderLabel
    onChange?: (value: number) => void
}

export class Slider {
    readonly element: HTMLDivElement

    private readonly unitSize: number
    private readonly width: number
    private readonly height: number
    private readonly knob: HTMLDivElement
    private readonly labelElement: HTMLSpanElement
    private readonly onChange?: (value: number) => void

    private label: SliderLabel
    private currentValue: number
    private dragging = false

    constructor(options: SliderOptions = {}) {
        this.unitSize = options.unitSize ?? 2
        this.width = options.width ?? 150
        this.height = options.height ?? 20
        this.onChange = options.onChange
        this.label = options.label ?? ''
        this.currentValue = clamp01(options.value ?? 0)

        this.element = document.createElement('div')
        this.element.className = 'gui-slider'
        this.element.style.width = `${this.width * this.unitSize}px`
        this.element.style.height = `${this.height * this.unitSize}px`
        this.element.tabIndex = 0
        this.element.setAttribute('role', 'slider')
        this.element.setAttribute('aria-valuemin', '0')
        this.element.setAttribute('aria-valuemax', '1')

        // 滑轨左右两半：原版用整数除法，所以宽度相同
        const half = Math.floor(this.width / 2)
        this.element.appendChild(this.createTexturePart(0, TRACK_TEXTURE_V, 0, half))
        this.element.appendChild(this.createTexturePart(200 - half, TRACK_TEXTURE_V, half, half))

        // 滑块：4px 左边缘 + 4px 右边缘
        this.knob = document.createElement('div')
        this.knob.className = 'gui-slider__knob'
        this.knob.style.width = `${KNOB_WIDTH * this.unitSize}px`
        this.knob.style.height = '100%'
        this.knob.appendChild(this.createTexturePart(0, KNOB_TEXTURE_V, 0, 4))
        this.knob.appendChild(this.createTexturePart(KNOB_TEXTURE_RIGHT_U, KNOB_TEXTURE_V, 4, 4))
        this.element.appendChild(this.knob)

        this.labelElement = document.createElement('span')
        this.labelElement.className = 'gui-slider__label'
        this.labelElement.style.fontSize = `${8.5 * this.unitSize}px`
        this.labelElement.style.textShadow = `${this.unitSize}px ${this.unitSize}px 0 #3f3f3f`
        this.element.appendChild(this.labelElement)

        this.element.addEventListener('pointerdown', this.onPointerDown)
        this.element.addEventListener('pointermove', this.onPointerMove)
        this.element.addEventListener('pointerup', this.onPointerUp)
        this.element.addEventListener('pointercancel', this.onPointerUp)
        this.element.addEventListener('keydown', this.onKeyDown)

        this.refresh()
    }

    get value(): number {
        return this.currentValue
    }

    set value(value: number) {
        this.setValue(value, false)
    }

    /** @param notify 是否触发 onChange（外部同步值时可传 false） */
    setValue(value: number, notify = false): void {
        const next = clamp01(value)
        const changed = next !== this.currentValue
        this.currentValue = next

        if (changed) {
            this.refresh()
            if (notify) this.onChange?.(next)
        }
    }

    /** 替换标签文字或格式化函数。 */
    setLabel(label: SliderLabel): void {
        this.label = label
        this.refreshLabel()
    }

    dispose(): void {
        this.element.removeEventListener('pointerdown', this.onPointerDown)
        this.element.removeEventListener('pointermove', this.onPointerMove)
        this.element.removeEventListener('pointerup', this.onPointerUp)
        this.element.removeEventListener('pointercancel', this.onPointerUp)
        this.element.removeEventListener('keydown', this.onKeyDown)
        this.element.remove()
    }

    /** 从 widgets.png 取一块贴图，按 unitSize 放大。 */
    private createTexturePart(sourceU: number, sourceV: number, left: number, width: number): HTMLDivElement {
        const part = document.createElement('div')
        part.className = 'gui-slider__part'
        part.style.left = `${left * this.unitSize}px`
        part.style.width = `${width * this.unitSize}px`
        part.style.height = '100%'
        part.style.backgroundImage = `url('${WIDGETS_TEXTURE}')`
        part.style.backgroundSize = `${256 * this.unitSize}px ${256 * this.unitSize}px`
        part.style.backgroundPosition = `${-sourceU * this.unitSize}px ${-sourceV * this.unitSize}px`
        return part
    }

    private refresh(): void {
        const travel = (this.width - KNOB_WIDTH) * this.unitSize
        this.knob.style.left = `${this.currentValue * travel}px`
        this.element.setAttribute('aria-valuenow', this.currentValue.toFixed(2))
        this.refreshLabel()
    }

    private refreshLabel(): void {
        this.labelElement.textContent = typeof this.label === 'function'
            ? this.label(this.currentValue)
            : this.label
    }

    private updateFromPointer(event: PointerEvent): void {
        const rect = this.element.getBoundingClientRect()
        const guiX = (event.clientX - rect.left) / this.unitSize

        // 原版换算：以 x+4 为 0，有效长度是 width-8
        this.setValue((guiX - 4) / (this.width - KNOB_WIDTH), true)
    }

    private onPointerDown = (event: PointerEvent) => {
        if (event.button !== 0) return

        event.preventDefault()
        this.dragging = true
        this.element.focus({ preventScroll: true })
        this.element.setPointerCapture(event.pointerId)
        gameEvents.emit('ui-sound', { name: 'click' })
        this.updateFromPointer(event)
    }

    private onPointerMove = (event: PointerEvent) => {
        if (!this.dragging) return
        this.updateFromPointer(event)
    }

    private onPointerUp = (event: PointerEvent) => {
        if (!this.dragging) return

        this.dragging = false
        if (this.element.hasPointerCapture(event.pointerId)) {
            this.element.releasePointerCapture(event.pointerId)
        }
    }

    private onKeyDown = (event: KeyboardEvent) => {
        let next = this.currentValue

        switch (event.key) {
            case 'ArrowLeft':
                next -= 0.01
                break
            case 'ArrowRight':
                next += 0.01
                break
            case 'Home':
                next = 0
                break
            case 'End':
                next = 1
                break
            default:
                return
        }

        event.preventDefault()
        this.setValue(next, true)
    }
}

function clamp01(value: number): number {
    return Math.max(0, Math.min(1, value))
}
