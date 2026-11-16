import { Screen } from './Screen'

export class MenuManager {
    private container: HTMLElement
    private stack: Screen[] = []
    public isOpen = false

    constructor() {
        this.injectStyles()
        this.container = document.createElement('div')
        this.container.id = 'menu-container'
        document.body.appendChild(this.container)
        this.bindEvents()
    }

    private injectStyles() {
        if (document.getElementById('menu-styles')) return
        const style = document.createElement('style')
        style.id = 'menu-styles'
        style.textContent = `
            #menu-container {
                position: fixed;
                inset: 0;
                background: rgba(0, 0, 0, 0.6);
                display: none;
                flex-direction: column;
                justify-content: center;
                align-items: center;
                z-index: 1000;
                font-family: 'Minecraft', monospace;
                user-select: none;
                -webkit-font-smoothing: none;
            }
            .menu-screen {
                display: flex;
                flex-direction: column;
                align-items: center;
                width: 100%;
                height: 100%;
                justify-content: center;
            }
            .menu-title {
                font-size: 32px;
                color: white;
                text-shadow: 2px 2px 0 #3f3f3f;
                margin-bottom: 40px;
            }
            .mc-button {
                width: 400px;
                height: 40px;
                background-image: url('/gui/pocket/gui.png');
                background-size: 512px 512px;
                background-position: 0px -132px; /* 默认 */
                border: none;
                color: white;
                font-size: 20px;
                -webkit-font-smoothing: none;
                text-shadow: 2px 2px 0 #3f3f3f;
                cursor: pointer;
                margin-bottom: 12px;
                image-rendering: pixelated;
            }
            .mc-button:hover {
                background-position: 0px -172px; /* Hover */
                color: #ffffa0;
            }
            .mc-button:active {
                background-position: 0px -92px; /* Disabled (按下时视觉回馈) */
            }
        `
        document.head.appendChild(style)
    }

    private bindEvents() {
        document.addEventListener('keydown', (e) => {
            if (e.code === 'Escape' && this.isOpen) {
                this.pop()
            }
        })

        // 【修复】：如果是触屏设备，不用指针锁定来判定状态
        const isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0

        if (!isTouchDevice) {
            document.addEventListener('pointerlockchange', () => {
                if (!document.pointerLockElement && !this.isOpen) {
                    this.open()
                }
            })
        }
    }

    public open() {
        if (this.isOpen) return
        this.isOpen = true
        this.container.style.display = 'flex'
        if (document.pointerLockElement) document.exitPointerLock()

        // 如果没有页面，就什么都不显示（由外部第一次 push 决定）
        this.updateVisibility()
    }

    public close() {
        this.isOpen = false
        this.container.style.display = 'none'
        while (this.stack.length > 0) {
            this.pop(false)
        }
        
        // 重新锁定鼠标
        const canvas = document.querySelector('canvas')
        if (canvas) canvas.requestPointerLock()
    }

    public push(screen: Screen) {
        if (this.stack.length > 0) {
            this.stack[this.stack.length - 1].element.style.display = 'none'
        }
        
        screen.parentScreen = this.stack.length > 0 ? this.stack[this.stack.length - 1] : null
        
        if (this.stack.length === 0) {
            screen.build() // 第一次加载时构建
            this.container.appendChild(screen.element)
        }

        this.stack.push(screen)
        screen.element.style.display = 'flex'
        screen.onOpen()
        this.open()
    }

    public pop(lockPointer = true) {
        if (this.stack.length === 0) return
        
        const current = this.stack.pop()!
        current.element.style.display = 'none'
        current.onClose()

        if (this.stack.length > 0) {
            const prev = this.stack[this.stack.length - 1]
            prev.element.style.display = 'flex'
        } else {
            // 栈空了，关闭菜单
            this.isOpen = false
            this.container.style.display = 'none'
            if (lockPointer) {
                const canvas = document.querySelector('canvas')
                if (canvas) canvas.requestPointerLock()
            }
        }
    }

    private updateVisibility() {
        if (this.stack.length === 0) {
            this.container.style.display = 'none'
            this.isOpen = false
        } else {
            this.container.style.display = 'flex'
            this.stack[this.stack.length - 1].element.style.display = 'flex'
        }
    }
}