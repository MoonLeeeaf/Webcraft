import { BlockWorld } from './Block'
import { registry } from '../BlockRegistry'
import { CrossBlock } from './CrossBlock'

// ==========================================
// 高草丛下半段
// ==========================================
export class TallGrassLowerBlock extends CrossBlock {
    constructor() {
        super({ name: 'tall_grass_lower', sound: 'grass', hardness: 0, texture: 'double_plant_grass_bottom' })
    }

    onPlace(world: BlockWorld, x: number, y: number, z: number): void {
        // 1. 检查脚下是不是实心方块（且不是草自己）
        const belowId = world.getBlock(x, y - 1, z)
        const belowDef = registry.get(belowId)
        
        // 如果底下没东西，或者底下也是植物，直接取消放置
        if (!belowDef || !belowDef.solid) {
            world.setBlock(x, y, z, 0, 'rollback')
            return
        }

        // 2. 检查上方有没有空间
        const upperId = registry.getByName('tall_grass_upper')?.id ?? 0
        if (world.getBlock(x, y + 1, z) === 0) {
            // 上方有空间，长出上半段
            world.setBlock(x, y + 1, z, upperId)
        } else {
            // 上方被挡住了，取消放置
            world.setBlock(x, y, z, 0, 'rollback')
        }
    }

    onBreak(world: BlockWorld, x: number, y: number, z: number): void {
        const upperId = registry.getByName('tall_grass_upper')?.id ?? 0
        if (world.getBlock(x, y + 1, z) === upperId) {
            // 同一株植物的另一半，跟着消失但不再重复出声
            world.setBlock(x, y + 1, z, 0, 'silent')
        }
    }

    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number): void {
        // 如果下方的方块被挖了，自己悬空，就自毁
        const belowId = world.getBlock(x, y - 1, z)
        const belowDef = registry.get(belowId)
        if (!belowDef || !belowDef.solid) {
            world.setBlock(x, y, z, 0) 
        }
    }
}

// ==========================================
// 高草丛上半段
// ==========================================
export class TallGrassUpperBlock extends CrossBlock {
    constructor() {
        super({ name: 'tall_grass_upper', sound: 'grass', hardness: 0, texture: 'double_plant_grass_top' })
    }

    onPlace(world: BlockWorld, x: number, y: number, z: number): void {
        const lowerId = registry.getByName('tall_grass_lower')?.id ?? 0
        // 如果玩家试图直接把上半段放在空气里（或者草上面），底部没有对应下半段，直接死掉
        if (world.getBlock(x, y - 1, z) !== lowerId) {
            world.setBlock(x, y, z, 0, 'rollback')
        }
    }

    onBreak(world: BlockWorld, x: number, y: number, z: number): void {
        const lowerId = registry.getByName('tall_grass_lower')?.id ?? 0
        if (world.getBlock(x, y - 1, z) === lowerId) {
            // 同一株植物的另一半，跟着消失但不再重复出声
            world.setBlock(x, y - 1, z, 0, 'silent')
        }
    }

    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number): void {
        const lowerId = registry.getByName('tall_grass_lower')?.id ?? 0
        // 如果底下的下半段没了，自己也就死掉
        if (world.getBlock(x, y - 1, z) !== lowerId) {
            world.setBlock(x, y, z, 0)
        }
    }
}