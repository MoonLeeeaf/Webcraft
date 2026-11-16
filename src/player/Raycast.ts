import { World } from '@/world/World'

export interface RaycastResult {
    x: number
    y: number
    z: number
    nx: number
    ny: number
    nz: number
}

export function raycast(
    world: World,
    origin: { x: number; y: number; z: number },
    dir: { x: number; y: number; z: number },
    maxDist = 6
): RaycastResult | null {
    let ix = Math.floor(origin.x)
    let iy = Math.floor(origin.y)
    let iz = Math.floor(origin.z)

    const stepX = Math.sign(dir.x)
    const stepY = Math.sign(dir.y)
    const stepZ = Math.sign(dir.z)

    const tDeltaX = stepX !== 0 ? Math.abs(1 / dir.x) : Infinity
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dir.y) : Infinity
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dir.z) : Infinity

    let tMaxX = stepX > 0 ? (ix + 1 - origin.x) * tDeltaX : (origin.x - ix) * tDeltaX
    let tMaxY = stepY > 0 ? (iy + 1 - origin.y) * tDeltaY : (origin.y - iy) * tDeltaY
    let tMaxZ = stepZ > 0 ? (iz + 1 - origin.z) * tDeltaZ : (origin.z - iz) * tDeltaZ

    let nx = 0, ny = 0, nz = 0
    let t = 0

    while (t <= maxDist) {
        // 假设非 0 即为实心方块
        if (world.getBlock(ix, iy, iz) !== 0) {
            return { x: ix, y: iy, z: iz, nx, ny, nz }
        }

        if (tMaxX < tMaxY) {
            if (tMaxX < tMaxZ) {
                ix += stepX
                t = tMaxX
                tMaxX += tDeltaX
                nx = -stepX; ny = 0; nz = 0
            } else {
                iz += stepZ
                t = tMaxZ
                tMaxZ += tDeltaZ
                nx = 0; ny = 0; nz = -stepZ
            }
        } else {
            if (tMaxY < tMaxZ) {
                iy += stepY
                t = tMaxY
                tMaxY += tDeltaY
                nx = 0; ny = -stepY; nz = 0
            } else {
                iz += stepZ
                t = tMaxZ
                tMaxZ += tDeltaZ
                nx = 0; ny = 0; nz = -stepZ
            }
        }
    }
    return null
}