import { BlockWorld } from './Block'
import { registry } from '../BlockRegistry'
import { CrossBlock, CrossBlockOptions } from './CrossBlock'

/**
 * 双格植物基类（高草、向日葵、丁香、玫瑰丛、牡丹、大型蕨）。
 *
 * 两半共用一套规则：
 * - 下半段放置时占用上方一格；上方被挡或脚下没支撑则撤销
 * - 上半段必须踩在同一株的下半段上
 * - 破坏任意一半会静默移除另一半，不重复出声
 */
abstract class DoublePlantBlock extends CrossBlock {
    /** 另一半的注册名 */
    protected abstract readonly counterpartName: string

    constructor(options: CrossBlockOptions) {
        super(options)
    }

    protected get counterpartId(): number {
        return registry.getByName(this.counterpartName)?.id ?? 0
    }
}

/** 双格植物的下半段 */
export abstract class DoublePlantLowerBlock extends DoublePlantBlock {
    onPlace(world: BlockWorld, x: number, y: number, z: number): void {
        const below = registry.get(world.getBlock(x, y - 1, z))
        if (!below || !below.solid) {
            world.setBlock(x, y, z, 0, 'rollback')
            return
        }

        const upperId = this.counterpartId
        if (upperId === 0 || world.getBlock(x, y + 1, z) !== 0) {
            // 上方没有空间，整株放不下
            world.setBlock(x, y, z, 0, 'rollback')
            return
        }

        world.setBlock(x, y + 1, z, upperId)
    }

    onBreak(world: BlockWorld, x: number, y: number, z: number): void {
        if (world.getBlock(x, y + 1, z) === this.counterpartId) {
            world.setBlock(x, y + 1, z, 0, 'silent')
        }
    }

    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number): void {
        const below = registry.get(world.getBlock(x, y - 1, z))
        if (!below || !below.solid) {
            world.setBlock(x, y, z, 0)
        }
    }
}

/** 双格植物的上半段 */
export abstract class DoublePlantUpperBlock extends DoublePlantBlock {
    onPlace(world: BlockWorld, x: number, y: number, z: number): void {
        if (world.getBlock(x, y - 1, z) !== this.counterpartId) {
            world.setBlock(x, y, z, 0, 'rollback')
        }
    }

    onBreak(world: BlockWorld, x: number, y: number, z: number): void {
        if (world.getBlock(x, y - 1, z) === this.counterpartId) {
            world.setBlock(x, y - 1, z, 0, 'silent')
        }
    }

    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number): void {
        if (world.getBlock(x, y - 1, z) !== this.counterpartId) {
            world.setBlock(x, y, z, 0)
        }
    }
}
