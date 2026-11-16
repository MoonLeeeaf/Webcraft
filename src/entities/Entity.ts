import * as THREE from 'three'
import { World } from '@/world/World'
import { registry } from '@/world/BlockRegistry'

export abstract class Entity {
    position = new THREE.Vector3()
    velocity = new THREE.Vector3()

    width = 1.0
    height = 1.0

    // 实体的渲染网格
    mesh!: THREE.Object3D

    isDead = false

    constructor(protected world: World, x: number, y: number, z: number) {
        this.position.set(x, y, z)
    }

    abstract update(dt: number): void

    // 实体的 AABB 碰撞（复用玩家的逻辑，但简写）
    protected checkCollision(px: number, py: number, pz: number): boolean {
        const halfW = this.width / 2
        // 加上 0.001 的内缩，防止右边界或者上边界刚好蹭到相邻方块
        const minX = Math.floor(px - halfW + 0.001)
        const maxX = Math.floor(px + halfW - 0.001)
        const minY = Math.floor(py + 0.001)
        const maxY = Math.floor(py + this.height - 0.001)
        const minZ = Math.floor(pz - halfW + 0.001)
        const maxZ = Math.floor(pz + halfW - 0.001)

        for (let x = minX; x <= maxX; x++) {
            for (let y = minY; y <= maxY; y++) {
                for (let z = minZ; z <= maxZ; z++) {
                    if (registry.isSolid(this.world.getBlock(x, y, z))) {
                        return true
                    }
                }
            }
        }
        return false
    }
}