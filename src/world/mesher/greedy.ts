import * as THREE from 'three'
import { CHUNK_SIZE } from '@/config/constants'
import { registry } from '@/world/BlockRegistry'
import { Chunk } from '@/world/Chunk'
import { World } from '@/world/World'
import type { BlockAxis, BlockBox } from '@/world/blocks/Block'
import { lightBrightness } from '@/world/VoxelLighting'
import { LiquidBlock } from '@/world/blocks/LiquidBlock'

const FACE_LIGHT: Record<string, number> = {
    '1,0,0': 0.85, '-1,0,0': 0.85,  // 左右侧面
    '0,1,0': 1.00, '0,-1,0': 0.60,  // 顶面最亮，底面稍暗
    '0,0,1': 0.75, '0,0,-1': 0.75,  // 前后侧面
}

export function meshChunk(world: World, chunk: Chunk): Map<string, THREE.BufferGeometry> {
    const groups = new Map<string, {
        positions: number[], normals: number[], colors: number[], uvs: number[], indices: number[], vertCount: number
    }>()

    const pos = [0, 0, 0]
    const mask = new Float64Array(CHUNK_SIZE * CHUNK_SIZE) // exact 32-bit ID + state byte + light byte
    const baseX = chunk.cx * CHUNK_SIZE
    const baseY = chunk.cy * CHUNK_SIZE
    const baseZ = chunk.cz * CHUNK_SIZE

    // 为了方便越界读取，写个局部辅助函数
    const getBlockGlobal = (lx: number, ly: number, lz: number) => {
        if (lx >= 0 && lx < CHUNK_SIZE && ly >= 0 && ly < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
            return chunk.get(lx, ly, lz)
        }
        return world.getBlock(baseX + lx, baseY + ly, baseZ + lz)
    }

    const isOpaqueAt = (id: number, x: number, y: number, z: number) => {
        const block = registry.get(id)
        if (!block) return false
        if (block.renderType !== 'CUSTOM') return block.opaque
        return block.blocksLight(world.getBlockData(baseX + x, baseY + y, baseZ + z))
    }

    // ==========================================
    // 阶段 1：处理所有特殊的十字模型（花草、高草等）
    // ==========================================
    for (let x = 0; x < CHUNK_SIZE; x++) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
            for (let z = 0; z < CHUNK_SIZE; z++) {
                const id = chunk.get(x, y, z)
                if (id === 0) continue

                const def = registry.get(id)
                if (def?.renderType === 'CUSTOM') {
                    const state = chunk.getBlockData(x, y, z)
                    const opaque = def.blocksLight(state)
                    const sample = world.lighting.sample(baseX + x, baseY + y, baseZ + z)
                    const boxes = def.getModelBoxes(state, { world, x: baseX + x, y: baseY + y, z: baseZ + z })
                    for (const box of boxes) {
                        const min = [box.x0, box.y0, box.z0], max = [box.x1, box.y1, box.z1]
                        for (const axis of [0, 1, 2] as const) for (const dir of [-1, 1]) {
                            const u = (axis + 1) % 3, v = (axis + 2) % 3
                            const plane = dir > 0 ? max[axis] : min[axis]
                            const faceCoveredBy = (other: BlockBox, at: number) => {
                                const lo = [other.x0, other.y0, other.z0], hi = [other.x1, other.y1, other.z1]
                                return (dir > 0 ? lo[axis] : hi[axis]) === at &&
                                    lo[u] <= min[u] && hi[u] >= max[u] && lo[v] <= min[v] && hi[v] >= max[v]
                            }
                            if (boxes.some(other => other !== box && faceCoveredBy(other, plane))) continue
                            const normal = [0, 0, 0]
                            normal[axis] = dir
                            let faceSample = sample
                            let lowerSide = min[1]
                            if (def instanceof LiquidBlock) {
                                const nx = x + normal[0], ny = y + normal[1], nz = z + normal[2]
                                const neighbor = getBlockGlobal(nx, ny, nz)
                                if ((axis !== 1 || dir < 0 || plane === 1) && isOpaqueAt(neighbor, nx, ny, nz)) continue
                                if (neighbor === id) {
                                    if (axis === 1) continue
                                    const neighborHeight = def.getHeight(world.getBlockData(baseX + nx, baseY + ny, baseZ + nz), getBlockGlobal(nx, ny + 1, nz) === id)
                                    if (neighborHeight >= max[1]) continue
                                    lowerSide = neighborHeight
                                }
                            }
                            // A full custom block (e.g. a double slab) is dark inside.
                            // Its exposed faces use the light outside, just like cube faces.
                            if ((opaque || def.cullSame) && plane === (dir > 0 ? 1 : 0)) {
                                const nx = x + normal[0], ny = y + normal[1], nz = z + normal[2]
                                const neighbor = getBlockGlobal(nx, ny, nz)
                                if (isOpaqueAt(neighbor, nx, ny, nz)) continue
                                if (def.cullSame && neighbor === id) {
                                    const adjacent = { world, x: baseX + nx, y: baseY + ny, z: baseZ + nz }
                                    const neighborData = world.getBlockData(adjacent.x, adjacent.y, adjacent.z)
                                    if (def.getModelBoxes(neighborData, adjacent).some(other => faceCoveredBy(other, plane - dir))) continue
                                }
                                if (opaque) faceSample = world.lighting.sample(baseX + nx, baseY + ny, baseZ + nz)
                            }
                            const material = def.getFaceMaterial(axis, dir, state, box).key
                            if (!groups.has(material)) groups.set(material, { positions: [], normals: [], colors: [], uvs: [], indices: [], vertCount: 0 })
                            const group = groups.get(material)!
                            const light = lightBrightness(faceSample, FACE_LIGHT[normal.join(',')], def.lightEmission)
                            const corners = dir > 0 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [0, 1], [1, 1], [1, 0]]
                            for (const [s, t] of corners) {
                                const p = min.slice()
                                p[axis] = dir > 0 ? max[axis] : min[axis]
                                p[u] = s ? max[u] : min[u]
                                p[v] = t ? max[v] : min[v]
                                if (axis !== 1) p[1] = Math.max(lowerSide, p[1])
                                group.uvs.push(...def.getModelUV(axis, dir, state, p[0], p[1], p[2], box))
                                def.transformModelVertex(state, p)
                                group.positions.push(x + p[0], y + p[1], z + p[2])
                                group.normals.push(...normal)
                                group.colors.push(light, light, light)
                            }
                            const n = group.vertCount
                            group.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
                            group.vertCount += 4
                        }
                    }
                    continue
                }
                if (def && def.renderType === 'CROSS') {
                    // 获取材质 key，十字面通常全用同一张贴图
                    const matDesc = def.getMaterial('side')
                    const texName = matDesc.key

                    if (!groups.has(texName)) {
                        groups.set(texName, { positions: [], normals: [], colors: [], uvs: [], indices: [], vertCount: 0 })
                    }
                    const data = groups.get(texName)!
                    const light = lightBrightness(world.lighting.sample(baseX + x, baseY + y, baseZ + z), 1, def.lightEmission)

                    // 生成十字交叉面（两个对角线平面）
                    // 稍微内缩 0.1 避免与旁边方块完全贴边（视效更好）
                    const faces = [
                        // 平面 1（占满整格）
                        [[0, 0, 0], [1, 0, 1], [1, 1, 1], [0, 1, 0]],
                        // 平面 2
                        [[1, 0, 0], [0, 0, 1], [0, 1, 1], [1, 1, 0]]
                    ]

                    for (const face of faces) {
                        // 十字面的顶点坐标
                        const v0 = [x + face[0][0], y + face[0][1], z + face[0][2]]
                        const v1 = [x + face[1][0], y + face[1][1], z + face[1][2]]
                        const v2 = [x + face[2][0], y + face[2][1], z + face[2][2]]
                        const v3 = [x + face[3][0], y + face[3][1], z + face[3][2]]

                        const order = [v0, v1, v2, v3]
                        
                        // 【修复】修正 UV 方向，让底边贴合贴图底部
                        const uvOrder = [ [0, 0], [1, 0], [1, 1], [0, 1] ]

                        for (let k = 0; k < 4; k++) {
                            data.positions.push(order[k][0], order[k][1], order[k][2])
                            // 十字面法线向上，因为我们要开启材质双面渲染
                            data.normals.push(0, 1, 0)
                            data.colors.push(light, light, light)
                            data.uvs.push(uvOrder[k][0], uvOrder[k][1])
                        }

                        data.indices.push(
                            data.vertCount, data.vertCount + 1, data.vertCount + 2,
                            data.vertCount, data.vertCount + 2, data.vertCount + 3
                        )
                        data.vertCount += 4
                    }
                }
            }
        }
    }

    // ==========================================
    // 阶段 2：Greedy Meshing (仅处理 CUBE 标准方块)
    // ==========================================
    for (const d of [0, 1, 2] as const satisfies readonly BlockAxis[]) {
        const u = (d + 1) % 3
        const v = (d + 2) % 3

        for (let dir = 1; dir >= -1; dir -= 2) {
            for (pos[d] = 0; pos[d] < CHUNK_SIZE; pos[d]++) {

                let n = 0
                for (pos[v] = 0; pos[v] < CHUNK_SIZE; pos[v]++) {
                    for (pos[u] = 0; pos[u] < CHUNK_SIZE; pos[u]++) {
                        const id = getBlockGlobal(pos[0], pos[1], pos[2])

                        let faceType = 0
                        if (id !== 0) {
                            const def = registry.get(id)!
                            if (def.renderType === 'CUBE') {
                                const neighbor = [...pos]
                                neighbor[d] += dir
                                // 【关键】：使用 getBlockGlobal 去查邻居，实现无缝接壤
                                const neighborId = getBlockGlobal(neighbor[0], neighbor[1], neighbor[2])
                                if (!isOpaqueAt(neighborId, neighbor[0], neighbor[1], neighbor[2])) {
                                    // 玻璃等 cullSame 方块：和同种方块相邻时不出面，避免内部重叠
                                    if (!(def.cullSame && neighborId === id)) {
                                        const light = world.lighting.sample(baseX + neighbor[0], baseY + neighbor[1], baseZ + neighbor[2])
                                        faceType = id * 65536 + chunk.getBlockData(pos[0], pos[1], pos[2]) * 256 + light
                                    }
                                }
                            }
                        }
                        mask[n++] = faceType
                    }
                }

                n = 0
                for (let j = 0; j < CHUNK_SIZE; j++) {
                    for (let i = 0; i < CHUNK_SIZE;) {
                        const c = mask[n]
                        if (c === 0) { i++; n++; continue }

                        let w = 1
                        while (i + w < CHUNK_SIZE && mask[n + w] === c) w++

                        let h = 1
                        let done = false
                        while (j + h < CHUNK_SIZE) {
                            for (let k = 0; k < w; k++) {
                                if (mask[n + k + h * CHUNK_SIZE] !== c) { done = true; break }
                            }
                            if (done) break
                            h++
                        }

                        const def = registry.get(Math.floor(c / 65536))!
                        const blockData = Math.floor(c / 256) % 256

                        const matDesc = def.getFaceMaterial(d, dir, blockData)
                        const texName = matDesc.key

                        if (!groups.has(texName)) {
                            groups.set(texName, { positions: [], normals: [], colors: [], uvs: [], indices: [], vertCount: 0 })
                        }
                        const data = groups.get(texName)!

                        const nx = [0, 0, 0]
                        nx[d] = dir

                        const light = lightBrightness(c % 256, FACE_LIGHT[`${nx[0]},${nx[1]},${nx[2]}`], def.lightEmission)
                        const r = light
                        const g = light
                        const b = light

                        const v0 = [pos[0], pos[1], pos[2]]
                        v0[u] = i
                        v0[v] = j
                        if (dir === 1) v0[d] += 1

                        const v1 = [...v0]; v1[u] += w
                        const v2 = [...v0]; v2[u] += w; v2[v] += h
                        const v3 = [...v0]; v3[v] += h

                        let uvA = [0, 0]
                        let uvB = [0, 0]
                        let uvC = [0, 0]
                        let uvD = [0, 0]

                        if (d === 0) {
                            uvA = [0, 0]
                            uvB = [0, w]
                            uvC = [h, w]
                            uvD = [h, 0]
                        } else {
                            uvA = [0, 0]
                            uvB = [w, 0]
                            uvC = [w, h]
                            uvD = [0, h]
                        }

                        const order = dir === 1 ? [v0, v1, v2, v3] : [v0, v3, v2, v1]
                        const uvOrder = dir === 1 ? [uvA, uvB, uvC, uvD] : [uvA, uvD, uvC, uvB]
                        const swapUV = def.swapsFaceUV(d, blockData)

                        for (let k = 0; k < 4; k++) {
                            data.positions.push(order[k][0], order[k][1], order[k][2])
                            data.normals.push(nx[0], nx[1], nx[2])
                            data.colors.push(r, g, b)
                            const [s, t] = uvOrder[k]
                            data.uvs.push(swapUV ? -t : s, swapUV ? s : t)
                        }

                        data.indices.push(
                            data.vertCount, data.vertCount + 1, data.vertCount + 2,
                            data.vertCount, data.vertCount + 2, data.vertCount + 3
                        )
                        data.vertCount += 4

                        for (let l = 0; l < h; l++) {
                            for (let k = 0; k < w; k++) {
                                mask[n + k + l * CHUNK_SIZE] = 0
                            }
                        }

                        i += w
                        n += w
                    }
                }
            }
        }
    }

    // ==========================================
    // 阶段 3：打包成 BufferGeometry
    // ==========================================
    const result = new Map<string, THREE.BufferGeometry>()
    for (const [texName, data] of groups) {
        if (data.vertCount === 0) continue

        const geo = new THREE.BufferGeometry()
        geo.setAttribute('position', new THREE.Float32BufferAttribute(data.positions, 3))
        geo.setAttribute('normal', new THREE.Float32BufferAttribute(data.normals, 3))
        geo.setAttribute('color', new THREE.Float32BufferAttribute(data.colors, 3))
        geo.setAttribute('uv', new THREE.Float32BufferAttribute(data.uvs, 2))
        geo.setIndex(data.indices)
        geo.computeBoundingSphere()
        result.set(texName, geo)
    }

    return result
}
