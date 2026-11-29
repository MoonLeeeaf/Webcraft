import { localToWorld, type BlockWorld, type PlacementContext } from './Block'
import { ShapedBlock } from './ShapedBlock'
import { facing } from './placement'
import { box16, turnBox } from './connectedShape'

const OPEN = 4
const POSTS = [box16(0, 5, 7, 2, 16, 9), box16(14, 5, 7, 16, 16, 9)]
const CLOSED_LEAVES = [box16(6, 6, 7, 10, 15, 9),
    ...[6, 12].flatMap(y => [box16(2, y, 7, 6, y + 3, 9), box16(10, y, 7, 14, y + 3, 9)])]
const OPEN_LEAVES = [0, 14].flatMap(x => [box16(x, 6, 1, x + 2, 15, 3),
    ...[6, 12].map(y => box16(x, y, 3, x + 2, y + 3, 7))])
const BARRIER = box16(0, 0, 6, 16, 24, 10)

export class OakFenceGateBlock extends ShapedBlock {
    constructor() {
        super({ name: 'oak_fence_gate', texTop: 'planks_oak', texSide: 'planks_oak', texBottom: 'planks_oak', sound: 'wood', hardness: 2 })
    }

    isValidData(data: number) { return Number.isInteger(data) && data >= 0 && data < 8 }

    getPlacementStates({ direction }: PlacementContext) { return [facing(direction.x, direction.z)] }

    connectsFrom(data: number, direction: number) { return (data & 1) !== (direction & 1) }

    getModelBoxes(data: number) {
        return [...POSTS, ...(data & OPEN ? OPEN_LEAVES : CLOSED_LEAVES)].map(box => turnBox(box, data & 3))
    }

    getCollisionBoxes(x: number, y: number, z: number, data = 0) {
        return data & OPEN ? [] : localToWorld([turnBox(BARRIER, data & 3)], x, y, z)
    }

    getSelectionBoxes(x: number, y: number, z: number, data = 0) {
        return localToWorld(this.getModelBoxes(data), x, y, z)
    }

    use(world: BlockWorld, x: number, y: number, z: number, direction?: PlacementContext['direction']) {
        const data = world.getBlockData(x, y, z)
        let next = data ^ OPEN
        if (!(data & OPEN) && direction && facing(direction.x, direction.z) === ((data + 2) & 3)) next ^= 2
        if (!world.setBlock(x, y, z, this.id, 'silent', next)) return false
        return data & OPEN ? 'fenceGateClose' as const : 'fenceGateOpen' as const
    }
}
