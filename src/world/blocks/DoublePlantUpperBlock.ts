import type { BlockWorld } from './Block'
import { DoublePlantBlock } from './DoublePlantBlock'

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
