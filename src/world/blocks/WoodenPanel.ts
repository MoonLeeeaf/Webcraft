import type { BlockBox } from './Block'
import { ShapedBlock } from './ShapedBlock'

export const PANEL_THICKNESS = 3 / 16
export const OPEN = 4
export const UPPER = 8
const T = PANEL_THICKNESS

// North, east, south, west.
export const PANELS: readonly BlockBox[] = [
    { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: T },
    { x0: 1 - T, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 },
    { x0: 0, y0: 0, z0: 1 - T, x1: 1, y1: 1, z1: 1 },
    { x0: 0, y0: 0, z0: 0, x1: T, y1: 1, z1: 1 },
]

export abstract class WoodenPanel extends ShapedBlock {
    constructor(name: string, texture: string, topTexture = texture) {
        super({ name, texSide: texture, texBottom: texture, texTop: topTexture,
            material: { alphaTest: 0.5 }, sound: 'wood', hardness: 3 })
    }
}
