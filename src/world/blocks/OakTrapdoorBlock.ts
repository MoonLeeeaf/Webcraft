import type { BlockWorld, PlacementContext } from './Block'
import { WoodenPanel, OPEN, UPPER, PANELS, PANEL_THICKNESS } from './WoodenPanel'
import { facing, upper } from './placement'

const LOWER_PANEL = { x0: 0, y0: 0, z0: 0, x1: 1, y1: PANEL_THICKNESS, z1: 1 }
const UPPER_PANEL = { ...LOWER_PANEL, y0: 1 - PANEL_THICKNESS, y1: 1 }

export class OakTrapdoorBlock extends WoodenPanel {
    constructor() { super('oak_trapdoor', 'trapdoor') }

    isValidData(data: number) { return Number.isInteger(data) && data >= 0 && data < 16 }

    getPlacementStates(context: PlacementContext) {
        const { normal, direction } = context
        const edge = normal.y ? facing(direction.x, direction.z) : facing(-normal.x, -normal.z)
        return [edge | (upper(context) ? UPPER : 0)]
    }

    getModelBoxes(data: number) {
        return [data & OPEN ? PANELS[data & 3] : data & UPPER ? UPPER_PANEL : LOWER_PANEL]
    }

    use(world: BlockWorld, x: number, y: number, z: number) {
        const data = world.getBlockData(x, y, z)
        if (!world.setBlock(x, y, z, this.id, 'silent', data ^ OPEN)) return false
        return data & OPEN ? 'trapdoorClose' as const : 'trapdoorOpen' as const
    }
}
