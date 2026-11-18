import * as THREE from 'three'
import { Entity } from './Entity'
import { World } from '@/world/World'
import { registry } from '@/world/BlockRegistry'
import { Renderer } from '@/render/Renderer'

export class FallingBlockEntity extends Entity {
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
        const entityMat = (mat as THREE.MeshLambertMaterial).clone()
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

        // 2. 垂直移动（拆子步：20 tick/s 时下落可达 1.5 格/tick，直接加会穿过方块）
        const dy = this.velocity.y * dt
        const steps = Math.max(1, Math.ceil(Math.abs(dy) / 0.5))
        const step = dy / steps

        for (let i = 0; i < steps; i++) {
            const oldY = this.position.y
            this.position.y += step

            // 3. 碰撞检测
            if (this.checkCollision(this.position.x, this.position.y, this.position.z)) {
                // 碰到地面或方块，回退并标记死亡
                this.position.y = oldY
                this.velocity.set(0, 0, 0)
                this.isDead = true

                // 【修复】：变回方块时，取整即可（因为中心点是 x.5，Math.floor 刚好是 x）
                const targetX = Math.floor(this.position.x)
                const targetY = Math.floor(this.position.y + 0.1) // 稍微向上取一点防浮点误差
                const targetZ = Math.floor(this.position.z)
                this.onLanded(targetX, targetY, targetZ, this.blockId)
                break
            }
        }

        // 4. 同步渲染位置（因为 x、z 已经偏移了 0.5，这里不需要再额外加 0.5 了）
        this.mesh.position.set(
            this.position.x,
            this.position.y + 0.5, // y 方向的中心依然偏 0.5
            this.position.z
        )
    }
}