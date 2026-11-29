import type { BlockWorld, BlockAxis, PlacementContext } from './Block'
import { registry } from '../BlockRegistry'
import { facing } from './placement'
import { WoodenPanel, PANELS, OPEN, UPPER } from './WoodenPanel'

const HINGE = 16

export class OakDoorBlock extends WoodenPanel {
    constructor() { super('oak_door', 'door_wood_lower', 'door_wood_upper') }

    isValidData(data: number) { return Number.isInteger(data) && data >= 0 && data < 32 }

    getPlacementStates({ direction, localX, localZ }: PlacementContext) {
        const heading = facing(direction.x, direction.z)
        // Java's FACING is the player's heading, but its closed panel is at the opposite edge.
        const edge = (heading + 2) & 3
        const right = [localX > 0.5, localZ > 0.5, localX < 0.5, localZ < 0.5][heading]
        const data = edge | (right ? HINGE : 0)
        return [data, data | UPPER]
    }

    private panelEdge(data: number) {
        // Seen from the placement side, the open panel stays on the clicked hinge side.
        return ((data & 3) + (data & OPEN ? (data & HINGE ? 3 : 1) : 0)) & 3
    }

    getModelBoxes(data: number) {
        return [PANELS[this.panelEdge(data)]]
    }

    getModelUV(axis: BlockAxis, direction: number, data: number, x: number, y: number, z: number): readonly [number, number] {
        const edge = this.panelEdge(data)
        if (axis !== (edge & 1 ? 0 : 2)) return super.getModelUV(axis, direction, data, x, y, z)

        // Rotate the Java west-edge model's U axis with the panel. The RH model
        // reverses U on both broad faces; opening switches to the opposite model.
        const u = [1 - x, 1 - z, x, z][edge]
        const mirrored = Boolean(data & HINGE) !== Boolean(data & OPEN)
        return [mirrored ? 1 - u : u, y]
    }

    getFaceMaterial(_axis: BlockAxis, _direction: number, data: number) {
        return this.getMaterial(data & UPPER ? 'top' : 'side')
    }

    onPlace(world: BlockWorld, x: number, y: number, z: number) {
        const data = world.getBlockData(x, y, z)
        if (data & UPPER) {
            if (world.getBlock(x, y - 1, z) !== this.id || world.getBlockData(x, y - 1, z) & UPPER) {
                world.setBlock(x, y, z, 0, 'rollback')
            }
        } else if (!registry.isOpaque(world.getBlock(x, y - 1, z)) || world.getBlock(x, y + 1, z) !== 0 ||
            !world.setBlock(x, y + 1, z, this.id, 'silent', data | UPPER)) {
            world.setBlock(x, y, z, 0, 'rollback')
        }
    }

    onBreak(world: BlockWorld, x: number, y: number, z: number, data = 0) {
        const otherY = y + (data & UPPER ? -1 : 1)
        if (world.getBlock(x, otherY, z) === this.id && ((world.getBlockData(x, otherY, z) ^ data) & UPPER)) {
            world.setBlock(x, otherY, z, 0, 'silent')
        }
    }

    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number) {
        if (!(world.getBlockData(x, y, z) & UPPER) && !registry.isOpaque(world.getBlock(x, y - 1, z))) {
            world.setBlock(x, y, z, 0)
        }
    }

    use(world: BlockWorld, x: number, y: number, z: number) {
        const data = world.getBlockData(x, y, z)
        const otherY = y + (data & UPPER ? -1 : 1)
        if (world.getBlock(x, otherY, z) !== this.id) return true
        const other = world.getBlockData(x, otherY, z)
        if (!((other ^ data) & UPPER)) return true
        world.setBlock(x, y, z, this.id, 'silent', data ^ OPEN)
        world.setBlock(x, otherY, z, this.id, 'silent', (data ^ OPEN ^ UPPER))
        return data & OPEN ? 'doorClose' as const : 'doorOpen' as const
    }
}
