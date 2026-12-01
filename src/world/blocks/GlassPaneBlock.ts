import type { BlockAxis, BlockBox, ShapeContext } from './Block'
import { ShapedBlock } from './ShapedBlock'
import { GlassBlock } from './GlassBlock'
import { box16, connections, fullWall, turnBox } from './connectedShape'
import { registry } from '../BlockRegistry'

const CENTER = box16(7, 0, 7, 9, 16, 9)
const ARM = box16(7, 0, 0, 9, 16, 7)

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
        return [CENTER, ...arms.map(direction => turnBox(ARM, direction))]
    }

    getFaceMaterial(axis: BlockAxis, direction: number, data: number, box?: BlockBox) {
        // Java's pane_post + pane_noside use glass on the exposed center
        // faces. Only the horizontal surfaces and the outer arm caps use edge.
        if (box && box !== CENTER && axis !== 1 &&
            (axis === 0 ? box.z1 - box.z0 : box.x1 - box.x0) === 2 / 16) return this.getMaterial('top')
        return super.getFaceMaterial(axis, direction, data)
    }

    getModelUV(axis: BlockAxis, direction: number, data: number, x: number, y: number, z: number, box?: BlockBox): readonly [number, number] {
        if (axis === 1 && box && box.x1 - box.x0 > box.z1 - box.z0) {
            // The edge texture is opaque only in its two center columns.
            // Rotate the UVs with east/west arms so U still spans their thickness.
            return [z, 1 - x]
        }
        const material = this.getFaceMaterial(axis, direction, data, box)
        if (material.key === 'glass_pane_side') {
            // Use the same texture coordinate at the center/arm joint. This
            // maps the Java side and side_alt strips without a visible seam.
            return [axis === 0 ? 1 - z : x, y]
        }
        return super.getModelUV(axis, direction, data, x, y, z)
    }
}
