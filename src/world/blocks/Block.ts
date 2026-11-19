import { MaterialDesc } from './MaterialDesc'
import type { DigSoundGroup } from '@/audio/SoundGroup'

export type FaceType = 'top' | 'bottom' | 'side'
export type RenderType = 'CUBE' | 'CROSS' | 'CUSTOM'

export interface BlockOptions {
    name: string
    opaque?: boolean
    solid?: boolean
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
}

// 引入 World 的类型（暂时用 any 避免循环依赖，或者你从 world 导入）
export interface BlockWorld {
    getBlock(x: number, y: number, z: number): number
    setBlock(x: number, y: number, z: number, id: number, cause?: BlockChangeCause): boolean
}

/**
 * 方块变化的原因，驱动表现层（音效等）：
 * - player-break / player-place：玩家交互
 * - auto：连锁反应（植物失去支撑、沙子悬空等），仍然应该有声音
 * - silent：纯逻辑上的移除（例如转化成一个掉落实体），不该出声
 * - rollback：放置被自己的 onPlace 撤销（无支撑的植物），代表“没放成”，不该出声
 */
export type BlockChangeCause = 'player-break' | 'player-place' | 'auto' | 'silent' | 'rollback'

export abstract class Block {
    id = -1
    name: string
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

    constructor(options: BlockOptions) {
        this.name = options.name
        this.opaque = options.opaque ?? true
        this.solid = options.solid ?? true
        this.sound = options.sound ?? 'stone'
        this.breakSound = options.breakSound ?? this.sound
        this.hardness = options.hardness ?? 1
    }

    abstract getMaterial(face: FaceType): MaterialDesc

    // 【新增】：当这个方块被放置时触发
    onPlace(_world: BlockWorld, _x: number, _y: number, _z: number): void {}

    // 【新增】：当这个方块被玩家破坏时触发
    onBreak(_world: BlockWorld, _x: number, _y: number, _z: number): void {}

    // 【新增】：当周围（上下左右）的方块发生变化时触发
    onNeighborChanged(_world: BlockWorld, _x: number, _y: number, _z: number): void {}

    getCustomGeometry(_x: number, _y: number, _z: number): unknown {
        return null
    }
}