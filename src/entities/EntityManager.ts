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
                this.removeMesh(entity)
                this.entities.splice(i, 1)
            }
        }
    }

    public dispose() {
        for (const entity of this.entities) {
            this.removeMesh(entity)
        }
        this.entities = []
    }

    private removeMesh(entity: Entity) {
        this.renderer.scene.remove(entity.mesh)
        if (entity.mesh instanceof THREE.Mesh) {
            entity.mesh.geometry.dispose()
            if (entity.mesh.material instanceof THREE.Material) {
                entity.mesh.material.dispose()
            }
        }
    }
}
