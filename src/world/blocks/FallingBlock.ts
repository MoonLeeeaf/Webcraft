import { CubeBlock, CubeBlockOptions } from './CubeBlock'
import { BlockWorld } from './Block'
import { gameEvents } from '@/core/EventBus' // 【引入】

export class FallingBlock extends CubeBlock {
    constructor(options: CubeBlockOptions) {
        super(options)
    }

    onPlace(world: BlockWorld, x: number, y: number, z: number): void {
        if (world.getBlock(x, y - 1, z) === 0) {
            world.setBlock(x, y, z, 0)
            // 【替换】：通过 EventBus 发送
            gameEvents.emit('spawn-falling-block', { id: this.id, x, y, z })
        }
    }

    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number): void {
        if (world.getBlock(x, y - 1, z) === 0) {
            world.setBlock(x, y, z, 0)
            // 【替换】：通过 EventBus 发送
            gameEvents.emit('spawn-falling-block', { id: this.id, x, y, z })
        }
    }
}