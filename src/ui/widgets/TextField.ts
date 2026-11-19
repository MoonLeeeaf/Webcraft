/**
 * Java 1.12.2 风格的文本输入框。
 *
 * 原版 `GuiTextField` 不贴任何纹理，纯靠矩形和字体绘制：
 * - 外框 1px `#A0A0A0`，内部 `#000000`
 * - 文本 `#E0E0E0`，左边距 4px，垂直居中
 * - 光标 `#D0D0D0`，选中文字使用反色
 *
 * 尺寸单位是「GUI 像素」，`unitSize` 决定 1 GUI 像素放大成多少 CSS 像素。
 * 默认 200×20，unitSize=2 时实际绘制 400×40，和现有菜单按钮同一比例。
 */
export interface TextFieldOptions {
    /** 1 GUI 像素对应的 CSS 像素，默认 2 */
    unitSize?: number
    /** 输入框内部宽度（GUI 像素），默认 200 */
    width?: number
    /** 输入框内部高度（GUI 像素），默认 20 */
    height?: number
    /** 初始文本，默认空 */
    value?: string
    /** 最大字符数，默认 32（同 GuiTextField） */
    maxLength?: number
    /** 空值时显示的提示文字 */
    placeholder?: string
    onChange?: (value: string) => void
    onSubmit?: (value: string) => void
}

export class TextField {
    readonly element: HTMLDivElement

    private readonly input: HTMLInputElement
    private readonly onChange?: (value: string) => void
    private readonly onSubmit?: (value: string) => void

    constructor(options: TextFieldOptions = {}) {
        const unitSize = options.unitSize ?? 2
        const width = options.width ?? 200
        const height = options.height ?? 20

        this.element = document.createElement('div')
        this.element.className = 'gui-text-field'
        this.element.style.width = `${width * unitSize}px`
        this.element.style.height = `${height * unitSize}px`
        this.element.style.setProperty('--gui-border', `${unitSize}px`)

        this.input = document.createElement('input')
        this.input.className = 'gui-text-field__input'
        this.input.type = 'text'
        this.input.value = options.value ?? ''
        this.input.maxLength = options.maxLength ?? 32
        this.input.spellcheck = false
        this.input.autocomplete = 'off'
        if (options.placeholder) this.input.placeholder = options.placeholder
        this.input.style.fontSize = `${8.5 * unitSize}px`
        this.input.style.lineHeight = `${height * unitSize}px`
        this.input.style.paddingLeft = `${4 * unitSize}px`
        this.input.style.textShadow = `${unitSize}px ${unitSize}px 0 #3f3f3f`

        this.onChange = options.onChange
        this.onSubmit = options.onSubmit
        this.input.addEventListener('input', this.onInput)
        this.input.addEventListener('keydown', this.onKeyDown)

        this.element.appendChild(this.input)
    }

    get value(): string {
        return this.input.value
    }

    set value(value: string) {
        this.setValue(value, false)
    }

    /** @param notify 是否触发 onChange（外部同步值时可传 false） */
    setValue(value: string, notify = false): void {
        const next = value.slice(0, this.input.maxLength)
        const changed = next !== this.input.value
        this.input.value = next

        if (changed && notify) this.onChange?.(next)
    }

    focus(): void {
        this.input.focus()
    }

    blur(): void {
        this.input.blur()
    }

    dispose(): void {
        this.input.removeEventListener('input', this.onInput)
        this.input.removeEventListener('keydown', this.onKeyDown)
        this.element.remove()
    }

    private onInput = () => {
        this.onChange?.(this.input.value)
    }

    private onKeyDown = (event: KeyboardEvent) => {
        if (event.key !== 'Enter') return

        event.preventDefault()
        this.onSubmit?.(this.input.value)
    }
}
