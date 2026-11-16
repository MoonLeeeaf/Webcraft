import { gameEvents } from '@/core/EventBus'
import { Player } from '@/player/Player'

export interface TouchControlsOptions {
    scale?: number
}

/**
 * 触屏操作层。实例归 GameScene 所有，随 HudLayer 一起销毁。
 * 不监听任何全局事件，所有监听器都挂在自己的 DOM 上，移除容器即完成清理。
 */
export class TouchControls {
    private container?: HTMLElement
    private player: Player
    private lastTouchX = 0
    private lastTouchY = 0
    private touchId: number | null = null
    private touchStartTime = 0
    private isTouchDevice = false

    constructor(mount: HTMLElement, player: Player, options: TouchControlsOptions = {}) {
        this.player = player
        this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0

        const scale = options.scale ?? 3
        this.injectStyles(scale)
        this.buildDOM(mount)

        if (this.isTouchDevice) {
            this.container!.style.display = 'block'
        }
    }

    private injectStyles(scale: number) {
        if (document.getElementById('touch-styles')) return
        const style = document.createElement('style')
        style.id = 'touch-styles'

        const imgSize = 256 * scale
        const btnSize = 22 * scale
        const jumpSize = 18 * scale
        const padSize = btnSize * 3
        const centerOffset = (22 + 2) * scale

        style.textContent = `
            #touch-ui {
                position: absolute;
                inset: 0;
                pointer-events: none;
                z-index: 200;
                display: none;
                user-select: none;
            }
            .touch-btn {
                position: absolute;
                pointer-events: auto;
                touch-action: none;
                background-image: url('/gui/pocket/gui.png');
                background-size: ${imgSize}px ${imgSize}px; 
                image-rendering: pixelated;
            }
            .touch-btn:active {
                filter: brightness(0.7);
            }

            #dpad {
                position: absolute;
                bottom: ${20 * scale}px;
                left: ${20 * scale}px;
                width: ${padSize}px;
                height: ${padSize}px;
                pointer-events: none;
            }
            
            .dpad-forward { 
                width: ${btnSize}px; height: ${btnSize}px; 
                top: 0; left: ${btnSize}px; 
                background-position: ${-2 * scale}px ${-109 * scale}px; 
            }
            .dpad-backward { 
                width: ${btnSize}px; height: ${btnSize}px; 
                bottom: 0; left: ${btnSize}px; 
                background-position: ${-54 * scale}px ${-109 * scale}px; 
            }
            .dpad-left { 
                width: ${btnSize}px; height: ${btnSize}px; 
                top: ${btnSize}px; left: 0; 
                background-position: ${-28 * scale}px ${-109 * scale}px; 
            }
            .dpad-right { 
                width: ${btnSize}px; height: ${btnSize}px; 
                top: ${btnSize}px; right: 0; 
                background-position: ${-80 * scale}px ${-109 * scale}px; 
            }
            
            .dpad-center { 
                width: ${jumpSize}px; height: ${jumpSize}px; 
                top: ${centerOffset}px; left: ${centerOffset}px; 
                background-position: ${-108 * scale}px ${-111 * scale}px; 
            }
        `
        document.head.appendChild(style)
    }

    private buildDOM(mount: HTMLElement) {
        this.container = document.createElement('div')
        this.container.id = 'touch-ui'

        const lookArea = document.createElement('div')
        lookArea.style.position = 'absolute'
        lookArea.style.inset = '0'
        lookArea.style.pointerEvents = 'auto'
        lookArea.style.touchAction = 'none'
        this.container.appendChild(lookArea)

        const dpad = document.createElement('div')
        dpad.id = 'dpad'
        dpad.innerHTML = `
            <div class="touch-btn dpad-forward" data-dir="forward"></div>
            <div class="touch-btn dpad-backward" data-dir="backward"></div>
            <div class="touch-btn dpad-left" data-dir="left"></div>
            <div class="touch-btn dpad-right" data-dir="right"></div>
            <div class="touch-btn dpad-center" data-jump="1"></div>
        `
        this.container.appendChild(dpad)
        mount.appendChild(this.container)

        // 1. 视角滑动与短按/长按
        let maxDragDistance = 0

        lookArea.addEventListener('touchstart', (e) => {
            const touch = e.changedTouches[0]
            this.touchId = touch.identifier
            this.lastTouchX = touch.clientX
            this.lastTouchY = touch.clientY
            this.touchStartTime = performance.now()
            maxDragDistance = 0
        })

        lookArea.addEventListener('touchmove', (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i]
                if (touch.identifier === this.touchId) {
                    const dx = touch.clientX - this.lastTouchX
                    const dy = touch.clientY - this.lastTouchY

                    const dist = Math.sqrt(dx * dx + dy * dy)
                    maxDragDistance = Math.max(maxDragDistance, dist)

                    this.player.yaw -= dx * 0.005
                    this.player.pitch -= dy * 0.005
                    const maxPitch = Math.PI / 2 - 0.01
                    this.player.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.player.pitch))

                    this.lastTouchX = touch.clientX
                    this.lastTouchY = touch.clientY
                }
            }
        })

        lookArea.addEventListener('touchend', (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                if (e.changedTouches[i].identifier === this.touchId) {
                    this.touchId = null
                    const duration = performance.now() - this.touchStartTime

                    if (maxDragDistance < 15) {
                        if (duration < 200) {
                            gameEvents.emit('touch-place-block')
                        } else {
                            gameEvents.emit('touch-break-block')
                        }
                    }
                }
            }
        })

        // 2. D-Pad 方向逻辑
        dpad.querySelectorAll('[data-dir]').forEach(btn => {
            const dir = btn.getAttribute('data-dir') as 'forward' | 'backward' | 'left' | 'right'
            btn.addEventListener('touchstart', (e) => { e.preventDefault(); this.player.inputState[dir] = 1 })
            btn.addEventListener('touchend', (e) => { e.preventDefault(); this.player.inputState[dir] = 0 })
            btn.addEventListener('touchcancel', (e) => { e.preventDefault(); this.player.inputState[dir] = 0 })
        })

        // 3. 中心跳跃与双击飞行
        const centerBtn = dpad.querySelector('[data-jump]')!
        let lastJumpTime = 0
        centerBtn.addEventListener('touchstart', (e) => {
            e.preventDefault()
            const now = performance.now()
            if (now - lastJumpTime < 300) {
                this.player.toggleFlying()
                lastJumpTime = 0
            } else {
                lastJumpTime = now
                this.player.inputState.jump = true
            }
        })
        centerBtn.addEventListener('touchend', (e) => {
            e.preventDefault()
            this.player.inputState.jump = false
        })
    }

    public dispose() {
        this.container?.remove()
        this.container = undefined
    }
}
