/**
 * 与原版 `LocalPlayer::moveWithCollision` 相同的逐轴扫掠：
 * 依次处理 Y → X → Z，用静止方块盒的 `clip*Collide` 求出本轴最大安全位移。
 *
 * 因为一次就把整段位移纳入扫掠范围，不再需要「0.45 格拆子步」防穿透；
 * 下落 3.92 格也会直接停在地面方块顶面。
 */
import { AABB } from './AABB'

/** 碰撞查询所需的最小世界接口（`World` 已实现） */
export interface CollisionWorld {
    /** Optional invisible floor for entities, independent of block storage. */
    readonly floorY?: number
    /** 返回与给定 AABB 重叠（外扩一格）的所有实心方块碰撞箱 */
    getCollisionBoxes(box: AABB): AABB[]
}

export interface MoveResult {
    /** 实际位移（被方块截断后会小于请求值） */
    dx: number
    dy: number
    dz: number
    blockedX: boolean
    blockedY: boolean
    blockedZ: boolean
    /** 向下移动被挡（踩到地面） */
    onGround: boolean
}

/**
 * 把 `box` 按 (dx, dy, dz) 移动并做方块碰撞，原地修改 `box`。
 * 调用方负责把碰撞箱同步回实体位置。
 */
export function moveAABB(
    world: CollisionWorld,
    box: AABB,
    dx: number,
    dy: number,
    dz: number,
    stepHeight = 0,
    wasOnGround = false,
): MoveResult {
    const start = stepHeight > 0 && dy <= 0 ? box.clone() : undefined
    // Y：向下被挡视为落地，向上被挡清零垂直速度
    let moveY = dy
    if (moveY !== 0) {
        const boxes = world.getCollisionBoxes(box.expandToward(0, moveY, 0))
        for (const block of boxes) {
            moveY = block.clipYCollide(box, moveY)
        }
        box.move(0, moveY, 0)
    }

    // Also recover entities loaded from saves that already fell below the floor.
    const floorY = world.floorY
    const hitFloor = floorY !== undefined && dy < 0 && box.y0 <= floorY
    if (floorY !== undefined && box.y0 < floorY) {
        const correction = floorY - box.y0
        box.move(0, correction, 0)
        moveY += correction
    }
    const blockedY = moveY !== dy || hitFloor

    let moveX = dx
    if (moveX !== 0) {
        const boxes = world.getCollisionBoxes(box.expandToward(moveX, 0, 0))
        for (const block of boxes) {
            moveX = block.clipXCollide(box, moveX)
        }
        box.move(moveX, 0, 0)
    }

    let moveZ = dz
    if (moveZ !== 0) {
        const boxes = world.getCollisionBoxes(box.expandToward(0, 0, moveZ))
        for (const block of boxes) {
            moveZ = block.clipZCollide(box, moveZ)
        }
        box.move(0, 0, moveZ)
    }

    if (start && (wasOnGround || (dy < 0 && blockedY)) && (moveX !== dx || moveZ !== dz)) {
        const rise = moveAABB(world, start, 0, stepHeight, 0)
        if (rise.dy > 0) {
            const across = moveAABB(world, start, dx, 0, dz)
            if (across.dx ** 2 + across.dz ** 2 > moveX ** 2 + moveZ ** 2) {
                const down = moveAABB(world, start, 0, -rise.dy + dy, 0)
                box.setFrom(start)
                return { ...across, dy: rise.dy + down.dy, blockedY: down.blockedY, onGround: down.onGround }
            }
        }
    }

    return {
        dx: moveX,
        dy: moveY,
        dz: moveZ,
        blockedX: moveX !== dx,
        blockedY,
        blockedZ: moveZ !== dz,
        onGround: dy < 0 && blockedY,
    }
}
