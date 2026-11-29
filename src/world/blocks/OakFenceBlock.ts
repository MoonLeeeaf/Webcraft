import { localToWorld, type BlockWorld, type ShapeContext } from './Block'
import { ShapedBlock } from './ShapedBlock'
import { box16, connections, fullWall, turnBox } from './connectedShape'
import { OakFenceGateBlock } from './OakFenceGateBlock'
import { registry } from '../BlockRegistry'

const POST = box16(6, 0, 6, 10, 16, 10)
const RAILS = [box16(7, 6, 0, 9, 9, 6), box16(7, 12, 0, 9, 15, 6)]
const BARRIER = box16(6, 0, 0, 10, 24, 6)

export class OakFenceBlock extends ShapedBlock {
    constructor() {
        super({ name: 'oak_fence', texTop: 'planks_oak', texSide: 'planks_oak', texBottom: 'planks_oak', sound: 'wood', hardness: 2 })
    }

    private connected(context?: ShapeContext) {
        return connections(context, (id, data, direction) => {
            const neighbor = registry.get(id)
            return id === this.id || fullWall(id, data) ||
                (neighbor instanceof OakFenceGateBlock && neighbor.connectsFrom(data, direction))
        })
    }

    getModelBoxes(_data: number, context?: ShapeContext) {
        return [POST, ...this.connected(context).flatMap(direction => RAILS.map(rail => turnBox(rail, direction)))]
    }

    getCollisionBoxes(x: number, y: number, z: number, _data = 0, world?: BlockWorld) {
        const arms = this.connected(world && { world, x, y, z }).map(direction => turnBox(BARRIER, direction))
        return localToWorld([{ ...POST, y1: 1.5 }, ...arms], x, y, z)
    }

    getSelectionBoxes(x: number, y: number, z: number, data = 0, world?: BlockWorld) {
        return localToWorld(this.getModelBoxes(data, world && { world, x, y, z }), x, y, z)
    }
}
