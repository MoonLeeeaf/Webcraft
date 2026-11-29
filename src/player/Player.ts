import * as THREE from 'three'
import { World } from '@/world/World'
import { gameEvents } from '@/core/EventBus'
import { AABB, moveAABB } from '@/world/phys'
import {
    GRAVITY, VERTICAL_DRAG, GROUND_DRAG,
    WALK_ACCEL, SPRINT_ACCEL, FLY_ACCEL, FLY_SPRINT_ACCEL, FLY_DRAG, FLY_IDLE_DRAG,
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

    /** 本 tick 的玩家碰撞箱（脚底中心为 position） */
    private bb = new AABB()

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
    private inputEnabled = true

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
        if (!this.inputEnabled || e.defaultPrevented || e.repeat) return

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
        if (this.inputEnabled && document.pointerLockElement) {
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

    setInputEnabled(enabled: boolean) {
        this.inputEnabled = enabled
        if (enabled) return
        this.keys = {}
        this.isSprinting = false
        this.lastSpaceTime = this.lastWTime = -Infinity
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
        if (this.sprinting && isMoving) targetFov = 85
        else if (this.isFlying) targetFov = 80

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
        const liquid = !flying && this.world.getLiquidAt(this.position.x, this.position.y + 0.2, this.position.z)
        const wasOnGround = this.onGround

        // 1. 水平加速
        const { forward, right } = this.readInput()
        const moving = forward !== 0 || right !== 0

        if (moving) {
            const length = Math.hypot(forward, right)
            const accel = flying ? (this.sprinting ? FLY_SPRINT_ACCEL : FLY_ACCEL)
                : liquid ? 0.02 : this.sprinting ? SPRINT_ACCEL : WALK_ACCEL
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
        } else if (liquid) {
            if (this.keys.Space || this.inputState.jump) this.velocity.y += 0.04
            this.velocity.y = Math.max(this.velocity.y, -0.2)
        } else {
            if ((this.keys['Space'] || this.inputState.jump) && wasOnGround) {
                this.velocity.y = JUMP_VELOCITY
            }
            if (this.velocity.y < -MAX_FALL_SPEED) this.velocity.y = -MAX_FALL_SPEED
        }

        // 3. 位移（阻尼在移动之后才乘），按原版顺序 Y → X → Z 做扫掠碰撞
        const yBefore = this.position.y
        const { x: dx, z: dz } = this.velocity
        const moved = this.moveWithCollision()

        // 4. 阻尼
        const drag = flying
            ? (moving ? FLY_DRAG : FLY_IDLE_DRAG)
            : liquid ? (liquid.name === 'water' ? 0.8 : 0.5) : GROUND_DRAG
        this.velocity.x *= drag
        this.velocity.z *= drag

        if (flying) {
            this.velocity.y *= FLY_VERTICAL_DRAG
        } else if (liquid) {
            this.velocity.y = this.velocity.y * drag - 0.02
            if (moving && (moved.blockedX || moved.blockedZ) && this.canSwimOverEdge(dx, dz)) {
                this.velocity.y = Math.max(this.velocity.y, 0.3)
            }
        } else {
            this.velocity.y = (this.velocity.y - GRAVITY) * VERTICAL_DRAG
        }

        // 5. 摔落距离
        if (flying || liquid || this.world.getLiquidAt(this.position.x, this.position.y + 0.2, this.position.z)) {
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

    /** Check headroom and horizontal clearance before giving an upward swim boost. */
    private canSwimOverEdge(dx: number, dz: number): boolean {
        const probe = this.bb.clone()
        const rise = moveAABB(this.world, probe, 0, 0.6, 0)
        if (rise.blockedY) return false
        const across = moveAABB(this.world, probe, dx, 0, dz)
        return (!across.blockedX && !across.blockedZ) &&
            !this.world.getLiquidAt((probe.x0 + probe.x1) / 2, probe.y0, (probe.z0 + probe.z1) / 2)
    }

    /**
     * 逐轴扫掠碰撞（与原版 `LocalPlayer::moveWithCollision` 一致）：
     * 整段位移一次纳入 AABB 查询，不再拆 0.45 格子步，也不会跨过 1 格厚的方块。
     */
    private moveWithCollision() {
        const halfW = this.width / 2
        this.bb.set(
            this.position.x - halfW,
            this.position.y,
            this.position.z - halfW,
            this.position.x + halfW,
            this.position.y + this.height,
            this.position.z + halfW,
        )

        const moved = moveAABB(
            this.world,
            this.bb,
            this.velocity.x,
            this.velocity.y,
            this.velocity.z,
            this.isFlying ? 0 : 0.6,
            this.onGround,
        )

        if (moved.blockedX) this.velocity.x = 0
        if (moved.blockedY) this.velocity.y = 0
        if (moved.blockedZ) this.velocity.z = 0
        this.onGround = moved.onGround

        // 碰撞箱同步回「脚底中心」位置
        this.position.set(
            (this.bb.x0 + this.bb.x1) / 2,
            this.bb.y0,
            (this.bb.z0 + this.bb.z1) / 2,
        )
        return moved
    }
}
