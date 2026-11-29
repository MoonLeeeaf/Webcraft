import * as THREE from 'three'
import { Entity } from './Entity'
import { World } from '@/world/World'
import { registry } from '@/world/BlockRegistry'
import { Renderer } from '@/render/Renderer'
import { lightBrightness } from '@/world/VoxelLighting'

export class FallingBlockEntity extends Entity {
    private readonly material: THREE.MeshBasicMaterial
    private blockId: number
    private onLanded: (x: number, y: number, z: number, id: number) => void

    constructor(
        world: World, 
        renderer: Renderer, 
        blockId: number, 
        x: number, 
        y: number, 
        z: number,
        onLanded: (x: number, y: number, z: number, id: number) => void
    ) {
        // 【修复】：将坐标居中
        super(world, x + 0.5, y, z + 0.5)
        this.blockId = blockId
        this.onLanded = onLanded
        
        this.width = 1.0
        this.height = 1.0

        // 渲染模型：用一个普通的方块 Mesh
        const blockDef = registry.get(blockId)!
        const desc = blockDef.getMaterial('side')
        const mat = renderer.getMaterial(desc.key)
        
        // 为了防止顶点颜色在实体上发黑，这里克隆一下材质
        const entityMat = (mat as THREE.MeshBasicMaterial).clone()
        this.material = entityMat
        entityMat.vertexColors = false
        entityMat.color.setHex(0xffffff)

        const geo = new THREE.BoxGeometry(1, 1, 1)
        this.mesh = new THREE.Mesh(geo, entityMat)
        
        // 与 update() 保持一致：x/z 已在 position 中居中，y 是脚底，网格中心偏上 0.5
        this.mesh.position.set(this.position.x, this.position.y + 0.5, this.position.z)
    }

    update(dt: number): void {
        // 1. 受重力影响
        this.velocity.y -= 25 * dt
        if (this.velocity.y < -30) this.velocity.y = -30

        // 2. 垂向移动：AABB 扫掠一次覆盖整段位移，不会穿过 1 格厚的方块
        const moved = this.move(0, this.velocity.y * dt, 0)

        if (moved.blockedY) {
            // 碰到地面或方块，停在接触位置并标记死亡
            this.velocity.set(0, 0, 0)
            this.isDead = true

            const targetX = Math.floor(this.position.x)
            const targetY = Math.floor(this.position.y + 0.1) // 稍微向上取一点防浮点误差
            const targetZ = Math.floor(this.position.z)
            this.onLanded(targetX, targetY, targetZ, this.blockId)
        }

        // 3. 同步渲染位置（x、z 已在 position 中居中，y 是脚底，网格中心偏上 0.5）
        this.mesh.position.set(
            this.position.x,
            this.position.y + 0.5,
            this.position.z
        )
        this.material.color.setScalar(lightBrightness(this.world.lighting.sample(
            Math.floor(this.position.x), Math.floor(this.position.y + 0.5), Math.floor(this.position.z))))
    }
}
