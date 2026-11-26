import * as THREE from 'three'
import { World } from '@/world/World'
import { AABB, moveAABB, type MoveResult } from '@/world/phys'

export abstract class Entity {
    position = new THREE.Vector3()
    velocity = new THREE.Vector3()

    width = 1.0
    height = 1.0

    /** 本 tick 的碰撞箱（position 为脚底中心） */
    private bb = new AABB()

    onGround = false

    // 实体的渲染网格
    mesh!: THREE.Object3D

    isDead = false

    constructor(protected world: World, x: number, y: number, z: number) {
        this.position.set(x, y, z)
    }

    abstract update(dt: number): void

    getBoundingBox(): AABB {
        const halfW = this.width / 2
        return new AABB(
            this.position.x - halfW,
            this.position.y,
            this.position.z - halfW,
            this.position.x + halfW,
            this.position.y + this.height,
            this.position.z + halfW,
        )
    }

    /**
     * 逐轴扫掠移动并处理方块碰撞，原地更新 position / onGround。
     * 不主动清零 velocity，交给调用方按命中轴处理。
     */
    protected move(dx: number, dy: number, dz: number): MoveResult {
        const halfW = this.width / 2
        this.bb.set(
            this.position.x - halfW,
            this.position.y,
            this.position.z - halfW,
            this.position.x + halfW,
            this.position.y + this.height,
            this.position.z + halfW,
        )

        const moved = moveAABB(this.world, this.bb, dx, dy, dz)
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
