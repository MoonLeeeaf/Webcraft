import { MenuPage } from './MenuPage'

/**
 * 一个场景内部的菜单页栈（主菜单自己一份，暂停界面自己一份）。
 * 不处理暂停、不处理指针锁、不关心游戏状态。
 */
export class MenuPageStack {
    private root: HTMLElement
    private pages: MenuPage[] = []

    constructor() {
        this.root = document.createElement('div')
        this.root.className = 'menu-container'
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
