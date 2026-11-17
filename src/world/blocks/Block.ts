import { MaterialDesc } from './MaterialDesc'
import type { DigSoundGroup } from '@/audio/SoundGroup'

export type FaceType = 'top' | 'bottom' | 'side'
export type RenderType = 'CUBE' | 'CROSS' | 'CUSTOM'

export interface BlockOptions {
    name: string
    opaque?: boolean
    solid?: boolean
    /** 被破坏时播放的音效组，默认 stone */
    sound?: DigSoundGroup
}

// 引入 World 的类型（暂时用 any 避免循环依赖，或者你从 world 导入）
export interface BlockWorld {
    getBlock(x: number, y: number, z: number): number
    setBlock(x: number, y: number, z: number, id: number): boolean
}

export abstract class Block {
    id = -1
    name: string
    opaque: boolean
    solid: boolean
    renderType: RenderType = 'CUBE'
    /** 破坏音效组，只描述“听起来像什么材质”，由 GameScene 在破坏时播放 */
    sound: DigSoundGroup

    constructor(options: BlockOptions) {
        this.name = options.name
        this.opaque = options.opaque ?? true
        this.solid = options.solid ?? true
        this.sound = options.sound ?? 'stone'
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