import * as THREE from 'three'
import { CHUNK_SIZE } from '@/config/constants'
import { BLOCKS, isOpaque } from '@/world/BlockRegistry'
import { Chunk } from '@/world/Chunk'

// 六个面：法线 + 4 个角的相对坐标（从外面看是 CCW）
const FACES: {
    n: [number, number, number]
    c: [number, number, number][]
}[] = [
        // +X
        { n: [1, 0, 0], c: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]] },
        // -X
        { n: [-1, 0, 0], c: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
        // +Y
        { n: [0, 1, 0], c: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]] },
        // -Y
        { n: [0, -1, 0], c: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
        // +Z
        { n: [0, 0, 1], c: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
        // -Z
        { n: [0, 0, -1], c: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]] },
    ]

// 面亮度（伪光照），配合 MeshLambertMaterial + vertexColors
// 顺序：+X, -X, +Y, -Y, +Z, -Z
const FACE_LIGHT = [0.80, 0.70, 1.00, 0.45, 0.60, 0.55]

/**
 * 朴素网格化：每方块 × 6 面，只要邻居不是 opaque 就加面。
 * 满实心 16³ chunk 最多 ~12k 三角形，不优化也够跑。
 */
export function meshChunk(chunk: Chunk): THREE.BufferGeometry | null {
    const positions: number[] = []
    const normals: number[] = []
    const colors: number[] = []
    const indices: number[] = []
    let vertCount = 0

    for (let x = 0; x < CHUNK_SIZE; x++) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let z = 0; z < CHUNK_SIZE; z++) {
                const id = chunk.get(x, y, z)
                if (id === 0) continue
                const def = BLOCKS[id]
                if (!def) continue

                for (let f = 0; f < 6; f++) {
                    const face = FACES[f]

                    // 邻居是不是 opaque？是就跳过（隐藏面剔除）
                    const nx = x + face.n[0]
                    const ny = y + face.n[1]
                    const nz = z + face.n[2]
                    if (isOpaque(chunk.get(nx, ny, nz))) continue

                    const light = FACE_LIGHT[f]
                    const r = def.color[0] * light
                    const g = def.color[1] * light
                    const b = def.color[2] * light

                    for (let i = 0; i < 4; i++) {
                        const c = face.c[i]
                        positions.push(x + c[0], y + c[1], z + c[2])
                        normals.push(face.n[0], face.n[1], face.n[2])
                        colors.push(r, g, b)
                    }

                    indices.push(vertCount, vertCount + 1, vertCount + 2)
                    indices.push(vertCount, vertCount + 2, vertCount + 3)
                    vertCount += 4
                }
            }
        }
    }

    if (vertCount === 0) return null

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setIndex(indices)
    geo.computeBoundingSphere()
    return geo
}