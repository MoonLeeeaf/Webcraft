import { gameEvents } from '@/core/EventBus'
import { Player } from '@/player/Player'

export interface TouchControlsOptions {
    scale?: number
}

export class TouchControls {
    private container?: HTMLElement
    private player: Player
    private lastTouchX = 0
    private lastTouchY = 0
    private touchId: number | null = null
    private touchStartTime = 0
    private isTouchDevice = false

    constructor(player: Player, options: TouchControlsOptions = {}) {
        this.player = player
        this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0

        const scale = options.scale ?? 3
        this.injectStyles(scale)
        this.buildDOM()

        // 【修复】：只有是触摸设备才启用逻辑
        if (this.isTouchDevice) {
            this.bindEvents()
        }
    }

    private injectStyles(scale: number) {
        if (document.getElementById('touch-styles')) return
        const style = document.createElement('style')
        style.id = 'touch-styles'

        // 利用 scale 自动计算每个元素的尺寸和偏移
        const imgSize = 256 * scale
        const btnSize = 22 * scale     // 方向键原始大小 22x22
        const jumpSize = 18 * scale    // 跳跃键原始大小 18x18
        const padSize = btnSize * 3    // 十字键总宽高 (3x3 网格)

        // 跳跃键在正中心的偏移量：方向键尺寸 + 居中余量
        // 22x22 的格子放 18x18 的跳跃键，左右各留 2px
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
            
            /* 方向键根据 scale 动态计算尺寸和位置 */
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
            
            /* 中心跳跃按钮 */
            .dpad-center { 
                width: ${jumpSize}px; height: ${jumpSize}px; 
                top: ${centerOffset}px; left: ${centerOffset}px; 
                background-position: ${-108 * scale}px ${-111 * scale}px; 
            }
        `
        document.head.appendChild(style)
    }

    private buildDOM() {
        this.container = document.createElement('div')
        this.container.id = 'touch-ui'

        // 视角滑动区域
        const lookArea = document.createElement('div')
        lookArea.style.position = 'absolute'
        lookArea.style.inset = '0'
        lookArea.style.pointerEvents = 'auto'
        lookArea.style.touchAction = 'none'
        this.container.appendChild(lookArea)

        // D-Pad 构建
        const dpad = document.createElement('div')
        dpad.id = 'dpad'
        dpad.innerHTML = `
            <div class="touch-btn dpad-forward" data-dir="forward"></div>
            <div class="touch-btn dpad-backward" data-dir="backward"></div>
            <div class="touch-btn dpad-left" data-dir="left"></div>
            <div class="touch-btn dpad-right" data-dir="right"></div>
            <div class="touch-btn dpad-center" id="btn-jump-center"></div>
        `
        this.container.appendChild(dpad)

        // 【修复】：挂载到 #hud，这样主菜单隐藏 HUD 时它也会跟着隐藏
        const hud = document.getElementById('hud')
        if (hud) hud.appendChild(this.container)
        else document.body.appendChild(this.container)

        // === 交互逻辑 ===

        // 1. 视角滑动与短按/长按
        let maxDragDistance = 0 // 记录最大滑动距离

        lookArea.addEventListener('touchstart', (e) => {
            const touch = e.changedTouches[0]
            this.touchId = touch.identifier
            this.lastTouchX = touch.clientX
            this.lastTouchY = touch.clientY
            this.touchStartTime = performance.now()
            maxDragDistance = 0 // 重置滑动距离
        })

        lookArea.addEventListener('touchmove', (e) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i]
                if (touch.identifier === this.touchId) {
                    const dx = touch.clientX - this.lastTouchX
                    const dy = touch.clientY - this.lastTouchY

                    // 计算并累加/更新最大滑动距离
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

                    // 核心修复：只有当滑动距离非常小（< 15px）时，才认为是“点击”或“长按”
                    if (maxDragDistance < 15) {
                        if (duration < 200) {
                            // 短按 = 放置方块
                            gameEvents.emit('touch-place-block')
                        } else {
                            // 长按 = 破坏方块
                            gameEvents.emit('touch-break-block')
                        }
                    }
                    // 如果滑动距离 >= 15px，说明是在转视角，松手时什么都不做
                }
            }
        })

        // 2. D-Pad 方向逻辑
        dpad.querySelectorAll('[data-dir]').forEach(btn => {
            const dir = btn.getAttribute('data-dir') as 'forward' | 'backward' | 'left' | 'right'
            btn.addEventListener('touchstart', (e) => { e.preventDefault(); this.player.inputState[dir] = 1; })
            btn.addEventListener('touchend', (e) => { e.preventDefault(); this.player.inputState[dir] = 0; })
            btn.addEventListener('touchcancel', (e) => { e.preventDefault(); this.player.inputState[dir] = 0; })
        })

        // 3. 中心跳跃与双击飞行
        const centerBtn = document.getElementById('btn-jump-center')!
        let lastJumpTime = 0
        centerBtn.addEventListener('touchstart', (e) => {
            e.preventDefault()
            const now = performance.now()
            if (now - lastJumpTime < 300) {
                // 双击起飞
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

    private bindEvents() {
        if (this.isTouchDevice) {
            this.container!.style.display = 'block'
        }
    }
}