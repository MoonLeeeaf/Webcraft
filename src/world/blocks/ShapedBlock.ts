import { localToWorld, type BlockWorld } from './Block'
import { CubeBlock, type CubeBlockOptions } from './CubeBlock'

export abstract class ShapedBlock extends CubeBlock {
    renderType = 'CUSTOM' as const

    constructor(options: CubeBlockOptions) { super({ ...options, opaque: false }) }

    getCollisionBoxes(x: number, y: number, z: number, data = 0, world?: BlockWorld) {
        return localToWorld(this.getModelBoxes(data, world && { world, x, y, z }), x, y, z)
    }

    getSelectionBoxes(x: number, y: number, z: number, data = 0, world?: BlockWorld) {
        return this.getCollisionBoxes(x, y, z, data, world)
    }
}
