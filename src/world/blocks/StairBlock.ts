import type { PlacementContext, ShapeContext } from './Block'
import { ShapedBlock } from './ShapedBlock'
import { DIRECTIONS, facing, upper } from './placement'
import { registry } from '../BlockRegistry'

const TOP = 4
// Quarter cells let the model omit every internal face, even at stair corners.
const QUARTERS = Array.from({ length: 8 }, (_, i) => {
    const x = (i & 1) / 2, y = ((i >> 1) & 1) / 2, z = ((i >> 2) & 1) / 2
    return { x0: x, y0: y, z0: z, x1: x + 0.5, y1: y + 0.5, z1: z + 0.5 }
})
const side = (x: number, z: number, dir: number) => [z === 0, x === 1, z === 1, x === 0][dir]

export class StairBlock extends ShapedBlock {
    isValidData(data: number) { return Number.isInteger(data) && data >= 0 && data < 8 }
    supportsTorch(data: number) { return Boolean(data & TOP) }

    getPlacementStates(context: PlacementContext) {
        return [facing(context.direction.x, context.direction.z) | (upper(context) ? TOP : 0)]
    }

    getModelBoxes(data: number, context?: ShapeContext) {
        const direction = data & 3
        const neighbor = (dir: number) => {
            if (!context) return -1
            const { world, x, y, z } = context
            const [dx, dz] = DIRECTIONS[dir]
            if (!(registry.get(world.getBlock(x + dx, y, z + dz)) instanceof StairBlock)) return -1
            const state = world.getBlockData(x + dx, y, z + dz)
            return (state & TOP) === (data & TOP) ? state & 3 : -1
        }
        const forward = neighbor(direction), back = neighbor((direction + 2) & 3)
        const perpendicular = (dir: number) => dir >= 0 && (dir & 1) !== (direction & 1)
        const outer = perpendicular(forward) && neighbor((forward + 2) & 3) !== direction
        const inner = !outer && perpendicular(back) && neighbor(back) !== direction
        return QUARTERS.filter((_, i) => {
            if (((i & 2) !== 0) === Boolean(data & TOP)) return true
            const x = i & 1, z = i >> 2
            const straight = side(x, z, direction)
            return outer ? straight && side(x, z, forward) : straight || (inner && side(x, z, back))
        })
    }
}
