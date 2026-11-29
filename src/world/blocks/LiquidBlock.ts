import type { BlockWorld, ShapeContext } from './Block'
import { ShapedBlock } from './ShapedBlock'

export const FALLING_LIQUID = 8

export class LiquidBlock extends ShapedBlock {
    constructor(name: string, texture: string, readonly spreadCost: number, readonly tickDelay: number, lightEmission = 0) {
        super({ name, texTop: texture, texSide: texture, texBottom: texture, solid: false, hardness: -1,
            lightEmission, material: { transparent: name === 'water', doubleSide: name === 'water' } })
    }

    isValidData(data: number) {
        return Number.isInteger(data) && data >= 0 && data <= FALLING_LIQUID && (data === FALLING_LIQUID || data % this.spreadCost === 0)
    }

    getHeight(data: number, covered: boolean) {
        return covered || data === FALLING_LIQUID ? 1 : (8 - data) / 9
    }

    getModelBoxes(data: number, context?: ShapeContext) {
        return [{ x0: 0, y0: 0, z0: 0, x1: 1, y1: this.getHeight(data,
            !!context && context.world.getBlock(context.x, context.y + 1, context.z) === this.id), z1: 1 }]
    }

    getCollisionBoxes() { return [] }
    getSelectionBoxes() { return [] }

    getLiquidSelection(x: number, y: number, z: number, data: number, world: BlockWorld) {
        return super.getCollisionBoxes(x, y, z, data, world)
    }
}
