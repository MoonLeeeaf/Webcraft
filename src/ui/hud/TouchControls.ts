import { gameEvents } from '@/core/EventBus'
import { Player } from '@/player/Player'

export interface TouchControlsOptions {
    scale?: number
}

/**
 * 触屏操作层。实例归 GameScene 所有，随 HudLayer 一起销毁。
 * 不监听任何全局事件，所有监听器都挂在自己的 DOM 上，移除容器即完成清理。
 *
 * 飞行操作：飞行时中心键换成飞行精灵；
 * 只有按住中心键时，D-pad 上/下才临时换成"飞上/飞下"并上下拖动升降，
 * 松开后恢复前进/后退。
 */
export class TouchControls {
    private container?: HTMLElement
    private player: Player
    private lastTouchX = 0
    private lastTouchY = 0
    private touchId: number | null = null
    private touchStartTime = 0
    private isTouchDevice = false

    private forwardBtn!: HTMLElement
    private backwardBtn!: HTMLElement
    private centerBtn!: HTMLElement
    private dpad!: HTMLElement

    private flying = false
    private centerHeld = false
    private dpadTouchId: number | null = null
    private dpadLastX = 0
    private dpadLastY = 0
    private flyTouchId: number | null = null
    private flyStartY = 0
    private flyThreshold = 0

    constructor(mount: HTMLElement, player: Player, options: TouchControlsOptions = {}) {
        this.player = player
        this.isTouchDevice = 'ontouchstart' in window || navigator.maxTouchPoints > 0

        const scale = options.scale ?? 3
        this.flyThreshold = 8 * scale

        this.injectStyles(scale)
        this.buildDOM(mount)

        if (this.isTouchDevice) {
            this.container!.style.display = 'block'
        }
    }

    /** 每帧调用，同步飞行状态的按钮外观与输入状态 */
    public update() {
        const flying = this.player.isFlying
        const thrusting = flying && this.centerHeld

        this.forwardBtn.classList.toggle('dpad-fly-up', thrusting)
        this.backwardBtn.classList.toggle('dpad-fly-down', thrusting)
        this.centerBtn.classList.toggle('flying', flying)

        // 退出飞行时清掉残留的垂直输入
        if (flying !== this.flying) {
            this.flying = flying
            this.player.inputState.jump = false
            this.player.inputState.down = false
        }
        if (!flying) this.centerHeld = false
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

        // 右上角暂停键
        const pauseSize = 18 * scale
        const pauseMargin = 12 * scale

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
            .dpad-active {
                filter: brightness(0.7);
            }

            #dpad {
                position: absolute;
                bottom: ${20 * scale}px;
                left: ${20 * scale}px;
                width: ${padSize}px;
                height: ${padSize}px;
                pointer-events: auto;
                touch-action: none;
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
            .dpad-center.flying {
                background-position: ${-108 * scale}px ${-137 * scale}px;
            }

            /* 飞行态：前进/后退槽位显示飞上/飞下，仅作视觉提示 */
            .dpad-forward.dpad-fly-up {
                background-position: ${-(56 - 2) * scale}px ${-(139 - 2) * scale}px;
            }
            .dpad-backward.dpad-fly-down {
                background-position: ${-(82 - 2) * scale}px ${-(135 - 2) * scale}px;
            }

            .touch-pause {
                width: ${pauseSize}px; height: ${pauseSize}px;
                top: ${pauseMargin}px; right: ${pauseMargin}px;
                background-position: ${-200 * scale}px ${-64 * scale}px;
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

        this.forwardBtn = dpad.querySelector('[data-dir="forward"]')!
        this.backwardBtn = dpad.querySelector('[data-dir="backward"]')!
        this.centerBtn = dpad.querySelector('[data-jump]')!
        this.dpad = dpad

        // 右上角暂停
        const pauseBtn = document.createElement('div')
        pauseBtn.className = 'touch-btn touch-pause'
        pauseBtn.addEventListener('pointerdown', (e) => {
            e.preventDefault()
            gameEvents.emit('pause-game')
        })
        this.container.appendChild(pauseBtn)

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

        // 2. D-Pad：整个九宫格都是触摸区，按落点相对中心的位置决定方向
        //    手指滑动可以切换方向，不必抬起；中心键区域交给跳跃逻辑
        dpad.addEventListener('touchstart', this.onDpadStart, { passive: false })
        dpad.addEventListener('touchmove', this.onDpadMove, { passive: false })
        dpad.addEventListener('touchend', this.onDpadEnd)
        dpad.addEventListener('touchcancel', this.onDpadEnd)

        // 3. 中心键：跳跃 / 双击飞行 / 飞行时按住拖动升降
        this.setupCenterButton(dpad.querySelector('[data-jump]')!)
    }

    private findTouch(list: TouchList, id: number): Touch | null {
        for (let i = 0; i < list.length; i++) {
            if (list[i].identifier === id) return list[i]
        }
        return null
    }

    private onDpadStart = (e: TouchEvent) => {
        // 中心键自己处理跳跃/飞行，不参与方向判定
        if (e.target === this.centerBtn) return

        const touch = e.changedTouches[0]
        this.dpadTouchId = touch.identifier
        e.preventDefault()
        this.updateDpadDirection(touch.clientX, touch.clientY)
    }

    private onDpadMove = (e: TouchEvent) => {
        if (this.dpadTouchId === null) return

        const touch = this.findTouch(e.changedTouches, this.dpadTouchId)
        if (!touch) return

        e.preventDefault()
        this.updateDpadDirection(touch.clientX, touch.clientY)
    }

    private onDpadEnd = (e: TouchEvent) => {
        if (this.dpadTouchId === null) return

        const touch = this.findTouch(e.changedTouches, this.dpadTouchId)
        if (!touch) return

        e.preventDefault()
        this.dpadTouchId = null
        this.applyDirections(false, false, false, false)
    }

    /** 根据手指相对 D-pad 中心的位置，取主导轴方向 */
    private updateDpadDirection(x: number, y: number) {
        this.dpadLastX = x
        this.dpadLastY = y

        const rect = this.dpad.getBoundingClientRect()
        const dx = x - (rect.left + rect.width / 2)
        const dy = y - (rect.top + rect.height / 2)

        // 中心格内不判方向，交给中心键
        const deadZone = rect.width / 6

        let forward = false
        let backward = false
        let left = false
        let right = false

        if (Math.abs(dx) > deadZone || Math.abs(dy) > deadZone) {
            if (Math.abs(dx) > Math.abs(dy)) {
                if (dx < 0) left = true
                else right = true
            } else {
                if (dy < 0) forward = true
                else backward = true
            }
        }

        // 飞行中按住中心键时，上/下让位给升降
        if (this.player.isFlying && this.centerHeld) {
            forward = false
            backward = false
        }

        this.applyDirections(forward, backward, left, right)
    }

    private applyDirections(forward: boolean, backward: boolean, left: boolean, right: boolean) {
        const state = this.player.inputState
        state.forward = forward ? 1 : 0
        state.backward = backward ? 1 : 0
        state.left = left ? 1 : 0
        state.right = right ? 1 : 0

        this.forwardBtn.classList.toggle('dpad-active', forward)
        this.backwardBtn.classList.toggle('dpad-active', backward)
        this.dpad.querySelector('[data-dir="left"]')!.classList.toggle('dpad-active', left)
        this.dpad.querySelector('[data-dir="right"]')!.classList.toggle('dpad-active', right)
    }

    /** 飞行按住中心键时，暂时取消前进/后退 */
    private clearLinearDirections() {
        this.player.inputState.forward = 0
        this.player.inputState.backward = 0
        this.forwardBtn.classList.remove('dpad-active')
        this.backwardBtn.classList.remove('dpad-active')
    }

    private setupCenterButton(centerBtn: HTMLElement) {
        let lastTapTime = 0

        const resetVertical = () => {
            this.player.inputState.jump = false
            this.player.inputState.down = false
        }

        const findTouch = (e: TouchEvent) => {
            for (let i = 0; i < e.changedTouches.length; i++) {
                const touch = e.changedTouches[i]
                if (touch.identifier === this.flyTouchId) return touch
            }
            return null
        }

        centerBtn.addEventListener('touchstart', (e) => {
            e.preventDefault()
            const touch = e.changedTouches[0]
            this.flyTouchId = touch.identifier
            this.flyStartY = touch.clientY

            const now = performance.now()
            if (now - lastTapTime < 300) {
                // 双击切换飞行
                this.player.toggleFlying()
                lastTapTime = 0
                resetVertical()
            } else {
                lastTapTime = now
                // 非飞行时按住 = 跳跃；飞行时按住不升降，等拖动
                if (!this.player.isFlying) this.player.inputState.jump = true
            }

            // 飞行中按住中心键：上/下临时切换为飞上/飞下，暂停前进后退
            this.centerHeld = this.player.isFlying
            if (this.centerHeld) this.clearLinearDirections()
        })

        centerBtn.addEventListener('touchmove', (e) => {
            e.preventDefault()
            if (!this.player.isFlying) return

            const touch = findTouch(e)
            if (!touch) return

            const dy = touch.clientY - this.flyStartY
            // 拖到"上飞"区域 = 上升，拖到"下飞"区域 = 下降
            this.player.inputState.jump = dy < -this.flyThreshold
            this.player.inputState.down = dy > this.flyThreshold
        })

        const end = (e: TouchEvent) => {
            e.preventDefault()
            resetVertical()
            this.centerHeld = false
            this.flyTouchId = null

            // 松手后如果方向键的手指还按着，恢复前后移动
            if (this.dpadTouchId !== null) {
                this.updateDpadDirection(this.dpadLastX, this.dpadLastY)
            }
        }
        centerBtn.addEventListener('touchend', end)
        centerBtn.addEventListener('touchcancel', end)
    }

    public dispose() {
        this.container?.remove()
        this.container = undefined
    }
}
