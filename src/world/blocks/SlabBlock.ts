import type { BlockBox, PlacementContext } from './Block'
import { ShapedBlock } from './ShapedBlock'
import { upper } from './placement'

const SLABS: readonly BlockBox[] = [
    { x0: 0, y0: 0, z0: 0, x1: 1, y1: 0.5, z1: 1 },
    { x0: 0, y0: 0.5, z0: 0, x1: 1, y1: 1, z1: 1 },
    { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 },
]

export class SlabBlock extends ShapedBlock {
    isValidData(data: number) { return data === 0 || data === 1 || data === 2 }
    getPlacementStates(context: PlacementContext) { return [upper(context) ? 1 : 0] }
    getModelBoxes(data: number) { return [SLABS[data]] }
    supportsTorch(data: number) { return data !== 0 }
    blocksLight(data: number) { return data === 2 }

    getMergedData(state: number, context: PlacementContext, adjacent: boolean) {
        if (state === 2) return undefined
        if (adjacent || (state === 0 ? context.normal.y > 0 : context.normal.y < 0)) return 2
        return undefined
    }
}
