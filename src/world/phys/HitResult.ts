/**
 * 移植自 MCPE 0.11.1 `world/phys/HitResult.{h,cpp}`（0.11.1 的字段顺序）。
 *
 * `type` 为 `ENTITY` 时，构造函数会用实体当前位置填充 `pos`，
 * 方便射线/实体拾取直接拿到命中点；方块命中则沿用 Tile 坐标 + 面号。
 */
import { Vec3 } from './Vec3'

export enum HitResultType {
    TILE,
    ENTITY,
    NO_HIT,
}

/** 只需位置的最小实体接口，避免 phys 层反向依赖实体系统 */
export interface HitResultEntity {
    position: { x: number; y: number; z: number }
}

export class HitResult {
    type: HitResultType
    /** 命中面：0 = -Y，1 = +Y，2 = -Z，3 = +Z，4 = -X，5 = +X（与原版一致） */
    f: number
    x: number
    y: number
    z: number
    pos: Vec3
    entity: HitResultEntity | null
    indirectHit: boolean

    constructor()
    constructor(x: number, y: number, z: number, f: number, pos: Vec3)
    constructor(entity: HitResultEntity)
    constructor(
        xOrEntity?: number | HitResultEntity,
        y = 0,
        z = 0,
        f = 0,
        pos = new Vec3(),
    ) {
        if (typeof xOrEntity === 'object' && xOrEntity !== null) {
            this.type = HitResultType.ENTITY
            this.f = 0
            this.x = Math.floor(xOrEntity.position.x)
            this.y = Math.floor(xOrEntity.position.y)
            this.z = Math.floor(xOrEntity.position.z)
            this.pos = new Vec3(
                xOrEntity.position.x,
                xOrEntity.position.y,
                xOrEntity.position.z,
            )
            this.entity = xOrEntity
        } else {
            this.type = xOrEntity === undefined ? HitResultType.NO_HIT : HitResultType.TILE
            this.f = f
            this.x = xOrEntity ?? 0
            this.y = y
            this.z = z
            this.pos = pos
            this.entity = null
        }
        this.indirectHit = false
    }

    static miss(): HitResult {
        return new HitResult()
    }

    isHit(): boolean {
        return this.type !== HitResultType.NO_HIT
    }

    distanceTo(entity: HitResultEntity): number {
        return this.pos.distanceTo(entity.position)
    }

    /** 命中面转成单位法线，供放置方块 / 朝向判断使用 */
    faceNormal(): Vec3 {
        switch (this.f) {
            case 0: return new Vec3(0, -1, 0)
            case 1: return new Vec3(0, 1, 0)
            case 2: return new Vec3(0, 0, -1)
            case 3: return new Vec3(0, 0, 1)
            case 4: return new Vec3(-1, 0, 0)
            case 5: return new Vec3(1, 0, 0)
            default: return new Vec3()
        }
    }
}
