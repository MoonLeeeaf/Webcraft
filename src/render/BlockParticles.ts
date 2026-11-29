import * as THREE from 'three'
import type { Renderer } from './Renderer'
import type { World } from '@/world/World'
import { lightBrightness } from '@/world/VoxelLighting'
import { registry } from '@/world/BlockRegistry'

const CAPACITY = 128
const LIMIT = 512
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const

interface Fragment {
    x: number; y: number; z: number
    vx: number; vy: number; vz: number
    size: number; life: number; u: number; v: number
}

class Batch {
    readonly particles: Fragment[] = []
    readonly positions = new Float32Array(CAPACITY * 12)
    readonly colors = new Float32Array(CAPACITY * 12)
    readonly uvs = new Float32Array(CAPACITY * 8)
    readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>

    constructor(source: THREE.MeshBasicMaterial) {
        const geometry = new THREE.BufferGeometry()
        for (const [name, buffer, size] of [['position', this.positions, 3], ['color', this.colors, 3], ['uv', this.uvs, 2]] as const) {
            geometry.setAttribute(name, new THREE.BufferAttribute(buffer, size).setUsage(THREE.DynamicDrawUsage))
        }
        const indices = new Uint16Array(CAPACITY * 6)
        for (let i = 0; i < CAPACITY; i++) {
            const v = i * 4
            indices.set([v, v + 1, v + 2, v, v + 2, v + 3], i * 6)
        }
        geometry.setIndex(new THREE.BufferAttribute(indices, 1))
        geometry.setDrawRange(0, 0)
        this.mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
            map: source.map, color: source.color, vertexColors: true, alphaTest: 0.15,
        }))
        this.mesh.frustumCulled = false
    }

    dispose() {
        this.mesh.removeFromParent()
        this.mesh.geometry.dispose()
        this.mesh.material.dispose()
    }
}

/** Short-lived, camera-facing pieces cut from the block's own texture. */
export class BlockParticles {
    private batches = new Map<string, Batch>()
    private count = 0
    private right = new THREE.Vector3()
    private up = new THREE.Vector3()

    constructor(private renderer: Renderer, private world: World) {}

    burst(key: string, x: number, y: number, z: number) {
        if (!key || this.count >= LIMIT) return
        let batch = this.batches.get(key)
        if (!batch) {
            batch = new Batch(this.renderer.getMaterial(key) as THREE.MeshBasicMaterial)
            this.renderer.scene.add(batch.mesh)
            this.batches.set(key, batch)
        }
        const count = Math.min(32, CAPACITY - batch.particles.length, LIMIT - this.count)
        for (let i = 0; i < count; i++) {
            const dx = Math.random() * 0.85 - 0.425, dy = Math.random() * 0.85 - 0.425, dz = Math.random() * 0.85 - 0.425
            batch.particles.push({ x: x + dx, y: y + dy, z: z + dz,
                vx: dx * 5, vy: 1.6 + dy * 4 + Math.random(), vz: dz * 5,
                size: 0.035 + Math.random() * 0.045, life: 0.28 + Math.random() * 0.42,
                u: Math.floor(Math.random() * 4) / 4, v: Math.floor(Math.random() * 4) / 4 })
        }
        this.count += count
    }

    update(seconds: number) {
        if (!this.count) return
        const dt = Math.min(seconds, 0.05)
        const camera = this.renderer.camera
        camera.updateMatrixWorld()
        this.right.setFromMatrixColumn(camera.matrixWorld, 0)
        this.up.setFromMatrixColumn(camera.matrixWorld, 1)
        for (const [key, batch] of this.batches) {
            let kept = 0
            for (const p of batch.particles) {
                p.life -= dt
                if (p.life <= 0) { this.count--; continue }
                p.vy -= 12 * dt
                const nx = p.x + p.vx * dt, ny = p.y + p.vy * dt, nz = p.z + p.vz * dt
                if (this.solid(nx, p.y, p.z)) p.vx *= -0.2; else p.x = nx
                if (this.solid(p.x, p.y, nz)) p.vz *= -0.2; else p.z = nz
                if (this.solid(p.x, ny, p.z)) { p.vy = 0; p.vx *= 0.7; p.vz *= 0.7 }
                else p.y = ny
                batch.particles[kept] = p
                const intensity = lightBrightness(this.world.lighting.sample(Math.floor(p.x), Math.floor(p.y), Math.floor(p.z)))
                const size = p.size * Math.min(1, p.life * 8)
                for (let j = 0; j < 4; j++) {
                    const [s, t] = CORNERS[j]
                    const at = kept * 12 + j * 3
                    batch.positions[at] = p.x + size * (s * this.right.x + t * this.up.x)
                    batch.positions[at + 1] = p.y + size * (s * this.right.y + t * this.up.y)
                    batch.positions[at + 2] = p.z + size * (s * this.right.z + t * this.up.z)
                    batch.colors.fill(intensity, at, at + 3)
                    batch.uvs[kept * 8 + j * 2] = p.u + (s + 1) / 8
                    batch.uvs[kept * 8 + j * 2 + 1] = p.v + (t + 1) / 8
                }
                kept++
            }
            batch.particles.length = kept
            if (!kept) { batch.dispose(); this.batches.delete(key); continue }
            const geo = batch.mesh.geometry
            for (const name of ['position', 'color', 'uv']) geo.getAttribute(name).needsUpdate = true
            geo.setDrawRange(0, kept * 6)
        }
    }

    private solid(x: number, y: number, z: number): boolean {
        return registry.isSolid(this.world.getBlock(Math.floor(x), Math.floor(y), Math.floor(z)))
    }

    dispose() {
        for (const batch of this.batches.values()) batch.dispose()
        this.batches.clear()
        this.count = 0
    }
}
