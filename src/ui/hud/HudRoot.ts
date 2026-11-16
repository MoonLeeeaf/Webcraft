/**
 * 应用级 HUD 挂载点。
 *
 * 只负责创建唯一一个 #hud 容器并接收各场景的 HUD 层，
 * 不关心当前是哪个场景、也不负责显示/隐藏。
 */
export class HudRoot {
    readonly element: HTMLElement

    constructor() {
        this.injectStyles()

        this.element = document.createElement('div')
        this.element.id = 'hud'
        document.body.appendChild(this.element)
    }

    mount(layer: HTMLElement): void {
        this.element.appendChild(layer)
    }

    clear(): void {
        this.element.replaceChildren()
    }

    private injectStyles(): void {
        if (document.getElementById('hud-root-styles')) return
        const style = document.createElement('style')
        style.id = 'hud-root-styles'
        style.textContent = `
            #hud {
                position: absolute;
                inset: 0;
                pointer-events: none;
                overflow: hidden;
            }
        `
        document.head.appendChild(style)
    }
}
