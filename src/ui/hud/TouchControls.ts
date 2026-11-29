import { gameEvents } from '@/core/EventBus'
import { Player } from '@/player/Player'
import { GUI_TEXTURES } from '@/config/assets'

export interface TouchControlsOptions {
    scale?: number
}

/** 手指移动超过这个距离（CSS px）就视为拖动视角，不再触发点按 */
const TAP_MAX_DISTANCE = 15
/** 手指停住多久后破坏方块；短按仍然是放置 */
const HOLD_TO_BREAK_MS = 250
/** 停住判定阈值：手指在起点附近抖动小于这个距离，仍算「没动」 */
const STILL_EPSILON = 4

/**
 * 触屏操作层。实例归 GameScene 所有，随 HudLayer 一起销毁。
 * 不监听任何全局事件，所有监听器都挂在自己的 DOM 上，移除容器即完成清理。
 *
 * 视角/交互：短按放置方块；手指停住 HOLD_TO_BREAK_MS 即破坏方块，
 * 拖动视角途中停下来也会开挖（每次停住挖一块）。
 * 移动超过 TAP_MAX_DISTANCE 视为拖动视角，不会误触放置。
 *
 * D-pad：整个九宫格都是触摸区，按落点所在格判定方向，四角为斜向；
 * 上两角在斜向前进时显示专用行进图标。
 * 双击前进（间隔 300ms）进入疾跑，松手或离开前进方向即结束。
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
    private lookStartX = 0
    private lookStartY = 0
    private lookMoved = false
    private holdFired = false
    private holdTimer: number | null = null
    /** 上一次「算作移动」的位置，用于判断手指是否已经停住 */
    private stillAnchorX = 0
    private stillAnchorY = 0
    private inputEnabled = true
    private isTouchDevice = false

    private forwardBtn!: HTMLElement
    private backwardBtn!: HTMLElement
    private leftBtn!: HTMLElement
    private rightBtn!: HTMLElement
    private cornerTL!: HTMLElement
    private cornerTR!: HTMLElement
    private centerBtn!: HTMLElement
    private dpad!: HTMLElement

    private flying = false
    private centerHeld = false
    private dpadTouchId: number | null = null
    private lastForwardTapTime = 0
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

    /**
     * 暂停/恢复时由 HudLayer 调用。禁用时清掉按住状态，
     * 避免恢复后残留方向键，或长按计时器在暂停期间触发挖掘。
     */
    public setInputEnabled(enabled: boolean) {
        this.inputEnabled = enabled
        if (enabled) return

        this.clearHoldTimer()
        this.touchId = null
        this.lookMoved = false
        this.holdFired = false
        this.dpadTouchId = null
        this.flyTouchId = null
        this.centerHeld = false

        const state = this.player.inputState
        state.forward = 0
        state.backward = 0
        state.left = 0
        state.right = 0
        state.jump = false
        state.down = false
        state.sprint = false
        this.applyDirections(false, false, false, false)
    }

    private injectStyles(scale: number) {
        if (document.getElementById('touch-styles')) return
        const style = document.createElement('style')
        style.id = 'touch-styles'

        const imgSize = 256 * scale
        const btnSize = 22 * scale
        const padSize = btnSize * 3

        // 角标精灵在九宫格内的位置：18px 图标在 22px 格子里居中
        const cornerSize = 18 * scale
        const cornerInset = 2 * scale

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
                -webkit-touch-callout: none;
            }
            .touch-btn {
                position: absolute;
                pointer-events: auto;
                touch-action: none;
                background-image: url('${GUI_TEXTURES}/pocket/gui.png');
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
                width: ${btnSize}px; height: ${btnSize}px; 
                top: ${btnSize}px; left: ${btnSize}px; 
                background-position: ${-(108 - 2) * scale}px ${-(111 - 2) * scale}px; 
            }
            .dpad-center.flying {
                background-position: ${-(108 - 2) * scale}px ${-(137 - 2) * scale}px;
            }

            /* 飞行态：前进/后退槽位显示飞上/飞下，仅作视觉提示 */
            .dpad-forward.dpad-fly-up {
                background-position: ${-(56 - 2) * scale}px ${-(139 - 2) * scale}px;
            }
            .dpad-backward.dpad-fly-down {
                background-position: ${-(82 - 2) * scale}px ${-(135 - 2) * scale}px;
            }

            /* 左上/右上角：斜向（前进+左/右）行进时才出现的提示图标，平时不可见也不吃触摸 */
            .dpad-corner {
                width: ${cornerSize}px; height: ${cornerSize}px;
                pointer-events: none;
                opacity: 0;
            }
            .dpad-corner.dpad-active {
                opacity: 1;
            }
            .dpad-corner-tl {
                top: ${cornerInset}px; left: ${cornerInset}px;
                background-position: ${-6 * scale}px ${-139 * scale}px;
            }
            .dpad-corner-tr {
                top: ${cornerInset}px; left: ${btnSize * 2 + cornerInset}px;
                background-position: ${-28 * scale}px ${-139 * scale}px;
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
            <div class="touch-btn dpad-corner dpad-corner-tl"></div>
            <div class="touch-btn dpad-corner dpad-corner-tr"></div>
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
        this.leftBtn = dpad.querySelector('[data-dir="left"]')!
        this.rightBtn = dpad.querySelector('[data-dir="right"]')!
        this.cornerTL = dpad.querySelector('.dpad-corner-tl')!
        this.cornerTR = dpad.querySelector('.dpad-corner-tr')!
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

        const inventory = document.createElement('button')
        inventory.type = 'button'
        inventory.className = 'touch-btn touch-inventory'
        inventory.textContent = '…'
        inventory.setAttribute('aria-label', 'Open inventory')
        inventory.style.cssText = 'top:36px;right:96px;width:54px;height:54px;color:white;background:#333b;border:2px solid #aaa;font-size:24px;'
        inventory.addEventListener('click', () => {
            if (this.inputEnabled) gameEvents.emit('open-inventory')
        })
        this.container.appendChild(inventory)

        // 1. 视角滑动与短按/长按（点按放置，按住破坏）
        lookArea.addEventListener('touchstart', this.onLookStart, { passive: false })
        lookArea.addEventListener('touchmove', this.onLookMove, { passive: false })
        lookArea.addEventListener('touchend', this.onLookEnd)
        lookArea.addEventListener('touchcancel', this.onLookCancel)

        // 2. D-Pad：整个九宫格都是触摸区，按落点所在格决定方向（四角为斜向）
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

    // === 视角区手势：拖动 = 转视角；短按 = 放置；按住 = 破坏 ===

    private onLookStart = (e: TouchEvent) => {
        // 已经有一根手指在控制视角时忽略额外触点，避免手掌/第二根手指
        // 覆盖 touchId 后，原来那根手指抬起时收不到点击
        if (!this.inputEnabled || this.touchId !== null) return

        const touch = e.changedTouches[0]
        if (!touch) return

        e.preventDefault()
        this.touchId = touch.identifier
        this.lastTouchX = touch.clientX
        this.lastTouchY = touch.clientY
        this.lookStartX = touch.clientX
        this.lookStartY = touch.clientY
        this.stillAnchorX = touch.clientX
        this.stillAnchorY = touch.clientY
        this.touchStartTime = performance.now()
        this.lookMoved = false
        this.holdFired = false

        this.armBreakTimer()
    }

    private onLookMove = (e: TouchEvent) => {
        if (this.touchId === null) return

        const touch = this.findTouch(e.changedTouches, this.touchId)
        if (!touch) return

        e.preventDefault()

        // 用「离起点的距离」而不是单次移动距离判断拖动：
        // 慢慢拖动时单次位移很小，但累计移动可能已经很远
        const moved = Math.hypot(touch.clientX - this.lookStartX, touch.clientY - this.lookStartY)
        if (!this.lookMoved && moved > TAP_MAX_DISTANCE) {
            this.lookMoved = true
        }

        // 只要手指相对上一个静止点真的动了，就重新计时；
        // 这样拖动途中停下来 250ms 会开挖，继续拖走则不会。
        const still = Math.hypot(touch.clientX - this.stillAnchorX, touch.clientY - this.stillAnchorY)
        if (still > STILL_EPSILON) {
            this.stillAnchorX = touch.clientX
            this.stillAnchorY = touch.clientY
            this.armBreakTimer()
        }

        this.player.yaw -= (touch.clientX - this.lastTouchX) * 0.005
        this.player.pitch -= (touch.clientY - this.lastTouchY) * 0.005
        const maxPitch = Math.PI / 2 - 0.01
        this.player.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.player.pitch))

        this.lastTouchX = touch.clientX
        this.lastTouchY = touch.clientY
    }

    /**
     * 重新开始「停住 250ms 即破坏」的计时。
     * 按下时、以及拖动中有实际位移时都会重置；计时到点只挖一块，
     * 之后继续拖动再停住才会挖下一块。
     */
    private armBreakTimer() {
        this.clearHoldTimer()
        this.holdTimer = window.setTimeout(() => {
            this.holdTimer = null
            if (!this.inputEnabled || this.touchId === null) return

            this.holdFired = true
            gameEvents.emit('touch-break-block')
        }, HOLD_TO_BREAK_MS)
    }

    private onLookEnd = (e: TouchEvent) => {
        if (this.touchId === null) return

        const touch = this.findTouch(e.changedTouches, this.touchId)
        if (!touch) return

        e.preventDefault()

        const duration = performance.now() - this.touchStartTime
        const moved = this.lookMoved
        const fired = this.holdFired

        this.clearHoldTimer()
        this.touchId = null
        this.lookMoved = false
        this.holdFired = false

        // 拖动视角，或者按住时已经破坏过了：抬手不再触发别的操作
        if (moved || fired) return

        if (duration >= HOLD_TO_BREAK_MS) {
            // 兜底：计时器被浏览器节流/延迟时，仍按长按处理
            gameEvents.emit('touch-break-block')
        } else {
            gameEvents.emit('touch-place-block')
        }
    }

    private onLookCancel = (e: TouchEvent) => {
        if (this.touchId === null) return

        const touch = this.findTouch(e.changedTouches, this.touchId)
        if (!touch) return

        this.clearHoldTimer()
        this.touchId = null
        this.lookMoved = false
        this.holdFired = false
    }

    private clearHoldTimer() {
        if (this.holdTimer !== null) {
            clearTimeout(this.holdTimer)
            this.holdTimer = null
        }
    }

    private onDpadStart = (e: TouchEvent) => {
        if (!this.inputEnabled) return
        // 中心键自己处理跳跃/飞行，不参与方向判定
        if (e.target === this.centerBtn) return

        const touch = e.changedTouches[0]
        this.dpadTouchId = touch.identifier
        e.preventDefault()
        this.updateDpadDirection(touch.clientX, touch.clientY)

        // 双击前进 = 疾跑：第二下按住期间保持，松手或离开前进方向结束
        if (this.player.inputState.forward === 1) {
            if (performance.now() - this.lastForwardTapTime < 300) {
                this.player.inputState.sprint = true
                this.lastForwardTapTime = 0
            }
        } else {
            this.lastForwardTapTime = 0
        }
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
        const wasForward = this.player.inputState.forward === 1

        this.dpadTouchId = null
        this.applyDirections(false, false, false, false)

        // 松开即结束疾跑；记录前进点击的结束时间用于下一次双击判定
        this.player.inputState.sprint = false
        if (wasForward) this.lastForwardTapTime = performance.now()
    }

    /**
     * 按手指落在九宫格的哪一格判定方向：
     * 四边是单方向，四角是斜向（上两角会显示专用斜向前进图标），
     * 中心格不判方向，留给跳跃/飞行键。
     */
    private updateDpadDirection(x: number, y: number) {
        this.dpadLastX = x
        this.dpadLastY = y

        const rect = this.dpad.getBoundingClientRect()
        const cellW = rect.width / 3
        const cellH = rect.height / 3
        const col = Math.min(2, Math.max(0, Math.floor((x - rect.left) / cellW)))
        const row = Math.min(2, Math.max(0, Math.floor((y - rect.top) / cellH)))

        // 中心格 (1,1) 天然四向皆 false
        let forward = row === 0
        let backward = row === 2
        let left = col === 0
        let right = col === 2

        // 飞行中按住中心键时，上/下让位给升降
        if (this.player.isFlying && this.centerHeld) {
            forward = false
            backward = false
        }

        // 触屏疾跑只在按住前进方向时保持
        if (!forward) this.player.inputState.sprint = false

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
        this.leftBtn.classList.toggle('dpad-active', left)
        this.rightBtn.classList.toggle('dpad-active', right)

        // 斜向前进提示图标只在"前进 + 左/右"同时成立时出现
        this.cornerTL.classList.toggle('dpad-active', forward && left)
        this.cornerTR.classList.toggle('dpad-active', forward && right)
    }

    /** 飞行按住中心键时，暂时取消前进/后退 */
    private clearLinearDirections() {
        const state = this.player.inputState
        state.sprint = false
        this.applyDirections(false, false, state.left === 1, state.right === 1)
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
            if (!this.inputEnabled) return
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
        this.clearHoldTimer()
        this.container?.remove()
        this.container = undefined
    }
}
