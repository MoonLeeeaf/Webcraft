import type { BlockAxis, BlockBox, ShapeContext } from './Block'
import { ShapedBlock } from './ShapedBlock'
import { GlassBlock } from './GlassBlock'
import { box16, connections, fullWall, turnBox } from './connectedShape'
import { registry } from '../BlockRegistry'

const CENTER = box16(7, 0, 7, 9, 16, 9)
const ARM = box16(7, 0, 0, 9, 16, 7)
const STRAIGHT = box16(7, 0, 0, 9, 16, 16)

export class GlassPaneBlock extends ShapedBlock {
    constructor() {
        super({ name: 'glass_pane', texSide: 'glass', texTop: 'glass_pane_top', texBottom: 'glass_pane_top',
            sound: 'stone', breakSound: 'glass', hardness: 0.3, material: { alphaTest: 0.1 } })
        this.cullSame = true
    }

    getMaterial(face: 'top' | 'bottom' | 'side') {
        const material = super.getMaterial(face)
        // Glass blocks blend; the clear pane uses a cutout and writes depth.
        return face === 'side' ? { ...material, key: 'glass_pane_side' } : material
    }

    getModelBoxes(_data: number, context?: ShapeContext) {
        const arms = connections(context, (id, data) => id === this.id || fullWall(id, data) || registry.get(id) instanceof GlassBlock)
        // A straight run needs one continuous glass face, not a separate edge-textured post.
        if (arms.length === 2 && arms[1] - arms[0] === 2) return [turnBox(STRAIGHT, arms[0])]
        return [CENTER, ...arms.map(direction => turnBox(ARM, direction))]
    }

    getFaceMaterial(axis: BlockAxis, direction: number, data: number, box?: BlockBox) {
        if (box && axis !== 1 && (axis === 0 ? box.z1 - box.z0 : box.x1 - box.x0) === 2 / 16) return this.getMaterial('top')
        return super.getFaceMaterial(axis, direction, data)
    }
}
