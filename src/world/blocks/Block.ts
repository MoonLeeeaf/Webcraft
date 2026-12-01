import { MaterialDesc } from './MaterialDesc'
import type { DigSoundGroup } from '@/audio/SoundGroup'
import { AABB } from '@/world/phys'
import type { BlockSoundName } from '@/config/assets'

export type FaceType = 'top' | 'bottom' | 'side'
export type BlockAxis = 0 | 1 | 2 // X, Y, Z
export type RenderType = 'CUBE' | 'CROSS' | 'CUSTOM'

/**
 * 方块内局部坐标的碰撞箱（0..1，y 从方块底部算起）。
 * 例如下半砖：{ x0:0, y0:0, z0:0, x1:1, y1:0.5, z1:1 }。
 */
export interface BlockBox {
    x0: number
    y0: number
    z0: number
    x1: number
    y1: number
    z1: number
}

export function localToWorld(boxes: readonly BlockBox[], x: number, y: number, z: number): AABB[] {
    return boxes.map(box => new AABB(
        x + box.x0, y + box.y0, z + box.z0,
        x + box.x1, y + box.y1, z + box.z1,
    ))
}

export interface BlockOptions {
    name: string
    opaque?: boolean
    solid?: boolean
    /**
     * 非整格碰撞箱（局部坐标）。
     * 不填时按 `solid` 决定：实心方块 = 整格，非实心方块 = 无碰撞。
     * 填空数组表示「实心但不可碰撞」（例如以后可穿过的特殊方块）。
     */
    collisionBoxes?: readonly BlockBox[]
    /**
     * 射线拾取用的选取箱（局部坐标）。
     * 不填时优先复用 collisionBoxes；没有碰撞箱的方块（花草等）回退成整格，
     * 保证仍可被准星选中。
     */
    selectionBoxes?: readonly BlockBox[]
    /** 放置音效组（以后的敲击/脚步声也用它），默认 stone */
    sound?: DigSoundGroup
    /**
     * 破坏音效组，不填则与 `sound` 相同。
     * 玻璃是「放置像石头、破碎像玻璃」，所以两个字段分开。
     */
    breakSound?: DigSoundGroup
    /**
     * 硬度，沿用 Minecraft 口径：负数表示不可破坏（基岩 -1），
     * 0 表示瞬间破坏（花草），其余为挖掘耗时系数。
     */
    hardness?: number
    /** Emitted voxel light (0–15). */
    lightEmission?: number
}

// 引入 World 的类型（暂时用 any 避免循环依赖，或者你从 world 导入）
export interface BlockWorld {
    getBlock(x: number, y: number, z: number): number
    getBlockData(x: number, y: number, z: number): number
    setBlock(x: number, y: number, z: number, id: number, cause?: BlockChangeCause, data?: number): boolean
}

/**
 * 方块变化的原因，驱动表现层（音效等）：
 * - player-break / player-place：玩家交互
 * - auto：连锁反应（植物失去支撑、沙子悬空等），仍然应该有声音
 * - silent：纯逻辑上的移除（例如转化成一个掉落实体），不该出声
 * - rollback：放置被自己的 onPlace 撤销（无支撑的植物），代表“没放成”，不该出声
 */
export type BlockChangeCause = 'player-break' | 'player-place' | 'auto' | 'silent' | 'rollback'

export interface PlacementContext {
    normal: { x: number; y: number; z: number }
    direction: { x: number; z: number }
    hitY: number
    localX: number
    localZ: number
}

export interface ShapeContext {
    world: BlockWorld
    x: number
    y: number
    z: number
}

export abstract class Block {
    id = -1
    readonly name: string
    readonly key: string
    opaque: boolean
    solid: boolean
    renderType: RenderType = 'CUBE'
    /** 相邻的同种方块是否合并面：玻璃、冰这类透明方块用，避免内部面重叠 */
    cullSame = false
    /** 放置音效组，只描述“听起来像什么材质”，由 GameScene 在摆放时播放 */
    sound: DigSoundGroup
    /** 破坏音效组，默认与 sound 相同（玻璃是例外：石头放置音 + 玻璃碎裂声） */
    breakSound: DigSoundGroup
    /** 硬度：< 0 不可破坏，0 瞬间破坏，> 0 供以后的生存挖掘计时使用 */
    hardness: number
    readonly lightEmission: number
    /** 方块局部坐标碰撞箱；不填则按 solid 生成整格或无碰撞 */
    protected readonly collisionBoxes?: readonly BlockBox[]
    /** 方块局部坐标选取箱；不填则复用碰撞箱或回退整格 */
    protected readonly selectionBoxes?: readonly BlockBox[]

    constructor(options: BlockOptions) {
        this.name = options.name
        this.key = this.name.includes(':') ? this.name : `minecraft:${this.name}`
        this.opaque = options.opaque ?? true
        this.solid = options.solid ?? true
        this.sound = options.sound ?? 'stone'
        this.breakSound = options.breakSound ?? this.sound
        this.hardness = options.hardness ?? 1
        this.lightEmission = Math.max(0, Math.min(15, Math.floor(options.lightEmission ?? 0)))
        this.collisionBoxes = options.collisionBoxes
        this.selectionBoxes = options.selectionBoxes
    }

    abstract getMaterial(face: FaceType): MaterialDesc

    getPlacementData(_axis: BlockAxis): number {
        return 0
    }

    getPlacementStates(context: PlacementContext): readonly number[] {
        const { normal } = context
        return [this.getPlacementData(normal.x ? 0 : normal.z ? 2 : 1)]
    }

    getMergedData(_state: number, _context: PlacementContext, _adjacent: boolean): number | undefined { return undefined }

    supportsTorch(_state: number): boolean { return this.opaque }

    blocksLight(_state: number): boolean { return this.opaque }

    /** False passes through to placement; a sound name consumes the click and plays it. */
    use(_world: BlockWorld, _x: number, _y: number, _z: number, _direction?: PlacementContext['direction']): boolean | BlockSoundName { return false }

    isValidData(data: number): boolean {
        return data === 0
    }

    getFaceMaterial(axis: BlockAxis, direction: number, _data: number, _box?: BlockBox): MaterialDesc {
        return this.getMaterial(axis === 1 ? (direction > 0 ? 'top' : 'bottom') : 'side')
    }

    swapsFaceUV(_axis: BlockAxis, _data: number): boolean {
        return false
    }

    /**
     * 返回方块在世界坐标中的碰撞箱。
     * 需要随邻居变化形状的方块（栅栏、楼梯等）可以重写此方法。
     */
    getCollisionBoxes(x: number, y: number, z: number, _data = 0, _world?: BlockWorld): AABB[] {
        if (this.collisionBoxes !== undefined) {
            return localToWorld(this.collisionBoxes, x, y, z)
        }
        if (!this.solid) return []
        return [new AABB(x, y, z, x + 1, y + 1, z + 1)]
    }

    /**
     * 返回射线拾取用的世界坐标选取箱。
     * 没有配置选取箱时优先用碰撞箱；花草这类无碰撞方块回退为整格，
     * 与旧的「非空气即可选中」行为保持一致。需要动态形状时可重写。
     */
    getSelectionBoxes(x: number, y: number, z: number, _data = 0, _world?: BlockWorld): AABB[] {
        if (this.selectionBoxes !== undefined) {
            return localToWorld(this.selectionBoxes, x, y, z)
        }
        if (this.collisionBoxes !== undefined && this.collisionBoxes.length > 0) {
            return localToWorld(this.collisionBoxes, x, y, z)
        }
        return [new AABB(x, y, z, x + 1, y + 1, z + 1)]
    }

    // 【新增】：当这个方块被放置时触发
    onPlace(_world: BlockWorld, _x: number, _y: number, _z: number): void {}

    // 【新增】：当这个方块被玩家破坏时触发
    onBreak(_world: BlockWorld, _x: number, _y: number, _z: number, _data = 0): void {}

    // 【新增】：当周围（上下左右）的方块发生变化时触发
    onNeighborChanged(_world: BlockWorld, _x: number, _y: number, _z: number): void {}

    getModelBoxes(_data: number, _context?: ShapeContext): readonly BlockBox[] { return [] }

    transformModelVertex(_data: number, _vertex: number[]) { }

    getModelUV(axis: BlockAxis, _direction: number, _data: number, x: number, y: number, z: number, _box?: BlockBox): readonly [number, number] {
        return [axis === 0 ? z : x, axis === 1 ? z : y]
    }
}
