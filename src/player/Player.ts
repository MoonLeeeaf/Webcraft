import * as THREE from 'three'
import { World } from '@/world/World'
import { registry } from '@/world/BlockRegistry'

export class Player {
    position = new THREE.Vector3(0, 20, 0)
    prevPosition = new THREE.Vector3(0, 20, 0)
    velocity = new THREE.Vector3(0, 0, 0)

    width = 0.6
    height = 1.8
    eyeHeight = 1.62

    yaw = 0
    pitch = 0

    keys: Record<string, boolean> = {}
    onGround = false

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
        const isMoving = Math.abs(this.velocity.x) > 0.1 || Math.abs(this.velocity.z) > 0.1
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

    private handleInput() {
        // 摩擦力
        const friction = this.isFlying ? 0.9 : 0.8
        this.velocity.x *= friction
        this.velocity.z *= friction

        let speed = 6
        if (this.sprinting) speed = 9
        if (this.isFlying) speed = 12

        // 【修改】：结合键盘与触摸状态
        let forward = 0
        let right = 0
        let up = 0

        // 键盘按键读取
        if (this.keys['KeyW']) forward += 1
        if (this.keys['KeyS']) forward -= 1
        if (this.keys['KeyD']) right += 1
        if (this.keys['KeyA']) right -= 1

        // 触摸屏读取
        forward += this.inputState.forward - this.inputState.backward
        right += this.inputState.right - this.inputState.left

        // 飞行模式下垂直移动
        if (this.isFlying) {
            if (this.keys['Space'] || this.inputState.jump) up += 1
            if (this.keys['ShiftLeft'] || this.keys['ShiftRight'] || this.inputState.down) up -= 1
        }

        if (forward !== 0 || right !== 0) {
            // 归一化对角线速度，防止斜着走更快
            const length = Math.sqrt(forward * forward + right * right)
            forward /= length
            right /= length

            const sinY = Math.sin(this.yaw)
            const cosY = Math.cos(this.yaw)
            const dx = (right * cosY - forward * sinY) * speed
            const dz = (-right * sinY - forward * cosY) * speed
            this.velocity.x = dx
            this.velocity.z = dz
        }

        if (this.isFlying) {
            this.velocity.y = up * speed
        } else {
            // 普通模式下按空格或触摸跳跃
            if ((this.keys['Space'] || this.inputState.jump) && this.onGround) {
                this.velocity.y = 9
                this.onGround = false
            }
        }
    }

    public toggleFlying() {
        this.isFlying = !this.isFlying
        this.velocity.y = 0
    }

    update(dt: number) {
        this.prevPosition.copy(this.position)
        this.handleInput()
        this.applyPhysics(dt)
    }

    private applyPhysics(dt: number) {
        if (!this.isFlying) {
            // 只有不飞行时才受重力影响
            this.velocity.y -= 25 * dt
            if (this.velocity.y < -30) this.velocity.y = -30
        }

        this.onGround = false

        this.moveAxis('x', this.velocity.x * dt)
        this.moveAxis('z', this.velocity.z * dt)
        this.moveAxis('y', this.velocity.y * dt)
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
            if (hitNewBlock || (amount < 0 && newBlocks.size > 0)) {
                this.position[axis] = oldPos
                this.velocity[axis] = 0
                if (amount < 0 && !this.isFlying) {
                    this.onGround = true
                }
            }
        } else {
            if (hitNewBlock) {
                this.position[axis] = oldPos
                this.velocity[axis] = 0
            }
        }
    }
}