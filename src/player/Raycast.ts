import { World } from '@/world/World'
import { registry } from '@/world/BlockRegistry'
import { HitResult, Vec3 } from '@/world/phys'
import { LiquidBlock } from '@/world/blocks/LiquidBlock'

/**
 * 射线拾取（对应 MCPE 的 `Level::clip` / `Tile::clip`）。
 *
 * 沿射线逐格扫描，对每个方块的选取箱调用 `AABB.clip`，取最近命中，
 * 返回带方块坐标、命中面和命中点的 `HitResult`；未命中返回 null。
 *
 * `direction` 不要求是单位向量，`maxDistance` 始终按格计算。
 */
export function raycast(
    world: World,
    origin: { x: number; y: number; z: number },
    direction: { x: number; y: number; z: number },
    maxDistance = 6,
    liquidSourceId?: number,
): HitResult | null {
    const length = Math.hypot(direction.x, direction.y, direction.z)
    if (length < 1e-8) return null

    const dx = direction.x / length
    const dy = direction.y / length
    const dz = direction.z / length

    const from = new Vec3(origin.x, origin.y, origin.z)
    const to = new Vec3(
        from.x + dx * maxDistance,
        from.y + dy * maxDistance,
        from.z + dz * maxDistance,
    )

    // DDA 体素遍历：只让 AABB.clip 处理真正被射线经过的格子
    let ix = Math.floor(from.x)
    let iy = Math.floor(from.y)
    let iz = Math.floor(from.z)

    const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0
    const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0
    const stepZ = dz > 0 ? 1 : dz < 0 ? -1 : 0

    const tDeltaX = stepX !== 0 ? Math.abs(1 / dx) : Infinity
    const tDeltaY = stepY !== 0 ? Math.abs(1 / dy) : Infinity
    const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dz) : Infinity

    let tMaxX = stepX > 0 ? (ix + 1 - from.x) / dx
        : stepX < 0 ? (from.x - ix) / -dx : Infinity
    let tMaxY = stepY > 0 ? (iy + 1 - from.y) / dy
        : stepY < 0 ? (from.y - iy) / -dy : Infinity
    let tMaxZ = stepZ > 0 ? (iz + 1 - from.z) / dz
        : stepZ < 0 ? (from.z - iz) / -dz : Infinity

    let best: HitResult | null = null
    let bestDistSqr = Infinity
    let t = 0

    while (t <= maxDistance) {
        const id = world.getBlock(ix, iy, iz)
        // id 0 是空气；其余方块都走选取箱（花草等无碰撞方块回退整格）
        if (id !== 0) {
            const block = registry.get(id)
            const data = world.getBlockData(ix, iy, iz)
            const boxes = block instanceof LiquidBlock && id === liquidSourceId && data === 0
                ? block.getLiquidSelection(ix, iy, iz, data, world)
                : block?.getSelectionBoxes(ix, iy, iz, data, world) ?? []
            for (const box of boxes) {
                const hit = box.clip(from, to)
                if (!hit.isHit()) continue

                const distSqr = from.distanceToSqr(hit.pos)
                if (distSqr < bestDistSqr) {
                    bestDistSqr = distSqr
                    best = new HitResult(ix, iy, iz, hit.f, hit.pos)
                }
            }
        }

        // 已经命中的格子比当前格入口更近时，后面的格子不可能再更近
        if (best && bestDistSqr <= t * t) break

        if (tMaxX < tMaxY) {
            if (tMaxX < tMaxZ) {
                ix += stepX
                t = tMaxX
                tMaxX += tDeltaX
            } else {
                iz += stepZ
                t = tMaxZ
                tMaxZ += tDeltaZ
            }
        } else if (tMaxY < tMaxZ) {
            iy += stepY
            t = tMaxY
            tMaxY += tDeltaY
        } else {
            iz += stepZ
            t = tMaxZ
            tMaxZ += tDeltaZ
        }
    }

    return best
}
