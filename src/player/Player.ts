import * as THREE from 'three'
import { World } from '@/world/World'
import { registry } from '@/world/BlockRegistry'
import { gameEvents } from '@/core/EventBus'
import {
    GRAVITY, VERTICAL_DRAG, AIR_DRAG, GROUND_DRAG,
    WALK_ACCEL, SPRINT_ACCEL, FLY_ACCEL, FLY_DRAG, FLY_IDLE_DRAG,
    FLY_VERTICAL_ACCEL, FLY_VERTICAL_DRAG,
    JUMP_VELOCITY, MAX_FALL_SPEED,
    PLAYER_WIDTH, PLAYER_HEIGHT, EYE_HEIGHT,
} from '@/config/physics'

export class Player {
    position = new THREE.Vector3(0, 20, 0)
    prevPosition = new THREE.Vector3(0, 20, 0)
    /** 速度单位：格 / tick（不是格 / 秒） */
    velocity = new THREE.Vector3(0, 0, 0)

    width = PLAYER_WIDTH
    height = PLAYER_HEIGHT
    eyeHeight = EYE_HEIGHT

    yaw = 0
    pitch = 0

    keys: Record<string, boolean> = {}
    onGround = false

    /** 本次腾空累计下落高度，用来决定落地音效的大小；落地或飞行时清零 */
    private fallDistance = 0
    /** 出生时从空中落到地面不算摔落，跳过一次落地音 */
    private hasLandedBefore = false

    // 状态标志
    isFlying = false
    isSprinting = false

    // 双击检测时间戳
    private lastSpaceTime = 0
    private lastWTime = 0

    // 统一输入状态
    public inputState = {
        forward: 0,
        backward: 0,
        left: 0,
        right: 0,
        jump: false,
        down: false,
        sprint: false
    }

    constructor(private world: World, private camera: THREE.PerspectiveCamera) {
        this.bindEvents()
    }

    private onKeyDown = (e: KeyboardEvent) => {
        // 忽略长按时的系统重复触发
        if (e.repeat) return

        const now = performance.now()

        // 1. 双击空格切换飞行
        if (e.code === 'Space') {
            if (now - this.lastSpaceTime < 300) {
                this.isFlying = !this.isFlying
                this.velocity.y = 0 // 切换状态时清除垂直速度
                this.lastSpaceTime = 0 // 重置防止三击连触
            } else {
                this.lastSpaceTime = now
            }
        }

        // 2. 双击 W 切换疾跑
        if (e.code === 'KeyW') {
            if (now - this.lastWTime < 300) {
                this.isSprinting = true
                this.lastWTime = 0
            } else {
                this.lastWTime = now
            }
        }

        // 3. 按 Ctrl 强制开启疾跑
        if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
            this.isSprinting = true
        }

        this.keys[e.code] = true
    }

    private onKeyUp = (e: KeyboardEvent) => {
        this.keys[e.code] = false

        // 松开 Ctrl 且未在按 W 时，取消疾跑
        if (e.code === 'ControlLeft' || e.code === 'ControlRight') {
            this.isSprinting = false
        }

        // 松开 W 时自动取消疾跑（除非还按着 Ctrl）
        if (e.code === 'KeyW') {
            if (!this.keys['ControlLeft'] && !this.keys['ControlRight']) {
                this.isSprinting = false
            }
        }
    }

    private onMouseMove = (e: MouseEvent) => {
        if (document.pointerLockElement) {
            this.yaw -= e.movementX * 0.002
            this.pitch -= e.movementY * 0.002
            const maxPitch = Math.PI / 2 - 0.01
            this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch))
        }
    }

    private bindEvents() {
        window.addEventListener('keydown', this.onKeyDown)
        window.addEventListener('keyup', this.onKeyUp)
        document.addEventListener('mousemove', this.onMouseMove)
    }

    public dispose() {
        window.removeEventListener('keydown', this.onKeyDown)
        window.removeEventListener('keyup', this.onKeyUp)
        document.removeEventListener('mousemove', this.onMouseMove)
    }

    render(alpha: number) {
        const smoothPos = this.prevPosition.clone().lerp(this.position, alpha)

        this.camera.position.set(
            smoothPos.x,
            smoothPos.y + this.eyeHeight,
            smoothPos.z
        )
        this.camera.rotation.set(this.pitch, this.yaw, 0, 'YXZ')

        // 动态 FOV：疾跑时拉大视野
        const isMoving = Math.abs(this.velocity.x) > 0.02 || Math.abs(this.velocity.z) > 0.02
        let targetFov = 70
        if (this.isFlying) targetFov = 80
        else if (this.sprinting && isMoving) targetFov = 85

        this.camera.fov += (targetFov - this.camera.fov) * 0.15
        this.camera.updateProjectionMatrix()
    }

    /** 键盘（双击 W / Ctrl）与触屏（双击前进）任一开启即为疾跑 */
    private get sprinting() {
        return this.isSprinting || this.inputState.sprint
    }

    /** 读取键盘 + 触屏输入，返回未归一化的方向 */
    private readInput() {
        let forward = 0
        let right = 0

        // 键盘
        if (this.keys['KeyW']) forward += 1
        if (this.keys['KeyS']) forward -= 1
        if (this.keys['KeyD']) right += 1
        if (this.keys['KeyA']) right -= 1

        // 触屏
        forward += this.inputState.forward - this.inputState.backward
        right += this.inputState.right - this.inputState.left

        return { forward, right }
    }

    public toggleFlying() {
        this.isFlying = !this.isFlying
        this.velocity.y = 0
    }

    update() {
        this.prevPosition.copy(this.position)
        this.tickPhysics()
    }

    /**
     * 按 MCPE 0.11 的顺序推进一个 tick（速度单位：格 / tick）：
     * 加水平加速度 → 跳跃 / 飞行升降 → 位移 → 乘阻尼。
     * 注意位移用的是「加速后、阻尼前」的速度，所以终端速度比存下来的速度大一档。
     */
    private tickPhysics() {
        const flying = this.isFlying
        const wasOnGround = this.onGround

        // 1. 水平加速
        const { forward, right } = this.readInput()
        const moving = forward !== 0 || right !== 0

        if (moving) {
            const length = Math.hypot(forward, right)
            const accel = flying ? FLY_ACCEL : this.sprinting ? SPRINT_ACCEL : WALK_ACCEL
            const sinY = Math.sin(this.yaw)
            const cosY = Math.cos(this.yaw)
            this.velocity.x += ((right / length) * cosY - (forward / length) * sinY) * accel
            this.velocity.z += (-(right / length) * sinY - (forward / length) * cosY) * accel
        }

        // 2. 垂直：跳跃 / 飞行升降（飞行没有重力）
        if (flying) {
            let up = 0
            if (this.keys['Space'] || this.inputState.jump) up += 1
            if (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.inputState.down) up -= 1
            this.velocity.y += up * FLY_VERTICAL_ACCEL
        } else {
            if ((this.keys['Space'] || this.inputState.jump) && wasOnGround) {
                this.velocity.y = JUMP_VELOCITY
            }
            if (this.velocity.y < -MAX_FALL_SPEED) this.velocity.y = -MAX_FALL_SPEED
        }

        // 3. 位移（阻尼在移动之后才乘）
        this.onGround = false
        const yBefore = this.position.y
        this.moveAxis('x', this.velocity.x)
        this.moveAxis('z', this.velocity.z)
        this.moveY(this.velocity.y)

        // 4. 阻尼
        const drag = flying
            ? (moving ? FLY_DRAG : FLY_IDLE_DRAG)
            : (wasOnGround ? GROUND_DRAG : AIR_DRAG)
        this.velocity.x *= drag
        this.velocity.z *= drag

        if (flying) {
            this.velocity.y *= FLY_VERTICAL_DRAG
        } else {
            this.velocity.y = (this.velocity.y - GRAVITY) * VERTICAL_DRAG
        }

        // 5. 摔落距离
        if (flying) {
            this.fallDistance = 0
            return
        }

        // 落地那一 tick 的下落也要计入，否则会少算最后一段
        if (this.position.y < yBefore) {
            this.fallDistance += yBefore - this.position.y
        }

        if (this.onGround) {
            if (!wasOnGround && this.hasLandedBefore && this.fallDistance > 0) {
                // 阈值交给播放层（原版 3 格以下不发声也不掉血）
                gameEvents.emit('player-land', { distance: this.fallDistance })
            }
            this.hasLandedBefore = true
            this.fallDistance = 0
        }
    }

    /**
     * 单 tick 最多能掉 3.92 格，一个 1 格厚的方块会被直接跨过去，
     * 所以按 0.45 格拆成子步再逐段检测碰撞。
     */
    private moveY(amount: number) {
        if (amount === 0) return

        const steps = Math.max(1, Math.ceil(Math.abs(amount) / 0.45))
        const step = amount / steps

        for (let i = 0; i < steps; i++) {
            this.moveAxis('y', step)
            // 落地或撞头时速度被清零，剩下的子步不用走了
            if (this.velocity.y === 0) return
        }
    }

    private getCollidingBlocks(): Set<string> {
        const set = new Set<string>()
        const halfW = this.width / 2
        const minX = Math.floor(this.position.x - halfW)
        const maxX = Math.floor(this.position.x + halfW)
        const minY = Math.floor(this.position.y)
        const maxY = Math.floor(this.position.y + this.height)
        const minZ = Math.floor(this.position.z - halfW)
        const maxZ = Math.floor(this.position.z + halfW)

        for (let x = minX; x <= maxX; x++) {
            for (let y = minY; y <= maxY; y++) {
                for (let z = minZ; z <= maxZ; z++) {
                    if (registry.isSolid(this.world.getBlock(x, y, z))) {
                        set.add(`${x},${y},${z}`)
                    }
                }
            }
        }
        return set
    }

    private moveAxis(axis: 'x' | 'y' | 'z', amount: number) {
        if (amount === 0) return

        const oldPos = this.position[axis]
        const oldBlocks = this.getCollidingBlocks()

        this.position[axis] += amount
        const newBlocks = this.getCollidingBlocks()

        let hitNewBlock = false
        for (const b of newBlocks) {
            if (!oldBlocks.has(b)) {
                hitNewBlock = true
                break
            }
        }

        if (axis === 'y') {
            if (amount < 0 && (hitNewBlock || newBlocks.size > 0)) {
                // 下降时不要整体退回上一帧的位置（大步长会悬空一格），
                // 改为向下扫描并贴到最高的实心方块顶面上
                this.position.y = this.findLandingY(oldPos, this.position.y)
                this.velocity.y = 0
                if (!this.isFlying) {
                    this.onGround = true
                }
            } else if (hitNewBlock) {
                // 上升撞到天花板：退回原位置
                this.position.y = oldPos
                this.velocity.y = 0
            }
        } else {
            if (hitNewBlock) {
                this.position[axis] = oldPos
                this.velocity[axis] = 0
            }
        }
    }

    /**
     * 从 fromY 往下找到 toY 为止，返回第一个与玩家水平范围重叠的实心方块的顶面高度。
     * 子步保证 toY 不会离方块太远，所以扫描范围很小。
     */
    private findLandingY(fromY: number, toY: number): number {
        const halfW = this.width / 2
        const minX = Math.floor(this.position.x - halfW)
        const maxX = Math.floor(this.position.x + halfW)
        const minZ = Math.floor(this.position.z - halfW)
        const maxZ = Math.floor(this.position.z + halfW)
        const startY = Math.floor(fromY - 1e-6)
        const endY = Math.max(0, Math.min(startY, Math.floor(toY)))

        for (let y = startY; y >= endY; y--) {
            for (let x = minX; x <= maxX; x++) {
                for (let z = minZ; z <= maxZ; z++) {
                    if (registry.isSolid(this.world.getBlock(x, y, z))) {
                        return y + 1
                    }
                }
            }
        }
        return fromY
    }
}