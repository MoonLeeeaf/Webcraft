export abstract class Screen {
    public element: HTMLElement
    public parentScreen: Screen | null = null

    constructor() {
        this.element = document.createElement('div')
        this.element.className = 'menu-screen'
        this.element.style.display = 'none' // 默认隐藏，由 Manager 控制显示
    }

    // 当页面被打开时调用（可用于刷新数据）
    public onOpen(): void {}

    // 当页面被关闭或销毁时调用（用于清理事件监听）
    public onClose(): void {}

    // 每个页面自己负责生成里面的按钮
    public abstract build(): void
}