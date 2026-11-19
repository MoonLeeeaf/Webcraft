import { MenuPage } from './MenuPage'

/**
 * 一个场景内部的菜单页栈（主菜单自己一份，暂停界面自己一份）。
 * 不处理暂停、不处理指针锁、不关心游戏状态。
 */
export class MenuPageStack {
    private root: HTMLElement
    private pages: MenuPage[] = []

    /** 这个页栈是否压在世界之上（暂停菜单）。选项页据此决定用泥土背景还是保留世界。 */
    readonly inGame: boolean

    /**
     * @param options.backdrop 菜单背后的遮罩。
     *   - `dim`（默认）：半透明黑底，游戏中弹出的菜单用它压暗游戏画面；
     *   - `panorama`：透明，主菜单的全景天空盒需要直接露出来，
     *     并叠加原版顶部白、底部黑的渐变。
     * @param options.inGame 是否在游戏中打开（暂停菜单）。原版无世界时选项页铺泥土背景，
     *   有世界时则保留世界并压暗。
     */
    constructor(options: { backdrop?: 'dim' | 'panorama'; inGame?: boolean } = {}) {
        const backdrop = options.backdrop ?? 'dim'
        this.inGame = options.inGame ?? false
        this.root = document.createElement('div')
        this.root.className = backdrop === 'panorama'
            ? 'menu-container menu-container--panorama'
            : 'menu-container'
        this.root.style.display = 'none'
        document.body.appendChild(this.root)
    }

    get depth(): number {
        return this.pages.length
    }

    get top(): MenuPage | undefined {
        return this.pages[this.pages.length - 1]
    }

    push(page: MenuPage): void {
        const prev = this.top
        if (prev) {
            prev.element.style.display = 'none'
            prev.onClose()
        }

        if (!page.built) {
            page.build()
            page.built = true
        }

        page.parentPage = prev ?? null
        this.root.appendChild(page.element)
        page.element.style.display = 'flex'
        this.pages.push(page)

        this.root.style.display = 'flex'
        page.onOpen()
    }

    pop(): void {
        const page = this.pages.pop()
        if (!page) return

        page.element.remove()
        page.onClose()

        const next = this.top
        if (next) {
            next.element.style.display = 'flex'
            next.onOpen()
        } else {
            this.root.style.display = 'none'
        }
    }

    clear(): void {
        while (this.pages.length > 0) this.pop()
    }

    destroy(): void {
        this.clear()
        this.root.remove()
    }

}
