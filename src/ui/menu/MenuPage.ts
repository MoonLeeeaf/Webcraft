/**
 * 场景内的一页菜单 UI（主菜单、选项、控制……）。
 * 与 Scene 不同，MenuPage 只负责 DOM，不拥有任何游戏状态。
 */
export abstract class MenuPage {
    public readonly element: HTMLElement
    public parentPage: MenuPage | null = null
    public built = false

    constructor() {
        this.element = document.createElement('div')
        this.element.className = 'menu-screen'
        this.element.style.display = 'none'
    }

    /** 页面第一次被压入栈时调用一次，用于生成 DOM。 */
    public abstract build(): void

    /** 每次成为栈顶时调用。 */
    public onOpen(): void { }

    /** 每次离开栈顶（被覆盖、被关闭）时调用。 */
    public onClose(): void { }
}
