import * as THREE from 'three'
import { Entity } from './Entity'
import { Renderer } from '@/render/Renderer'

export class EntityManager {
    private entities: Entity[] = []

    constructor(private renderer: Renderer) {}

    public add(entity: Entity) {
        this.entities.push(entity)
        this.renderer.scene.add(entity.mesh)
    }

    public update(dt: number) {
        for (let i = this.entities.length - 1; i >= 0; i--) {
            const entity = this.entities[i]
            entity.update(dt)

            if (entity.isDead) {
                // 清理死去的实体
                this.renderer.scene.remove(entity.mesh)
                if (entity.mesh instanceof THREE.Mesh) {
                    entity.mesh.geometry.dispose()
                    // 材质如果是克隆的，也应该 dispose
                    if (entity.mesh.material instanceof THREE.Material) {
                        entity.mesh.material.dispose()
                    }
                }
                this.entities.splice(i, 1)
            }
        }
    }
}