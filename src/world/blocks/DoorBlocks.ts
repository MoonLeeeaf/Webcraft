import { type BlockBox, type BlockWorld, type BlockAxis, type PlacementContext, localToWorld } from './Block'
import { CubeBlock } from './CubeBlock'
import { registry } from '../BlockRegistry'

const T = 3 / 16
const OPEN = 4
const UPPER = 8
const HINGE = 16

// The panel lies at the indicated edge: north, east, south, west.
const PANELS: readonly BlockBox[] = [
    { x0: 0, y0: 0, z0: 0, x1: 1, y1: 1, z1: T },
    { x0: 1 - T, y0: 0, z0: 0, x1: 1, y1: 1, z1: 1 },
    { x0: 0, y0: 0, z0: 1 - T, x1: 1, y1: 1, z1: 1 },
    { x0: 0, y0: 0, z0: 0, x1: T, y1: 1, z1: 1 },
]
const LOWER_PANEL = { x0: 0, y0: 0, z0: 0, x1: 1, y1: T, z1: 1 }
const UPPER_PANEL = { ...LOWER_PANEL, y0: 1 - T, y1: 1 }

function facing(x: number, z: number) {
    return Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : (z > 0 ? 2 : 0)
}

abstract class WoodenPanel extends CubeBlock {
    renderType = 'CUSTOM' as const

    constructor(name: string, texture: string, topTexture = texture) {
        super({ name, texSide: texture, texBottom: texture, texTop: topTexture,
            material: { alphaTest: 0.5 }, opaque: false, sound: 'wood', hardness: 3 })
    }

    getCollisionBoxes(x: number, y: number, z: number, data = 0) {
        return localToWorld(this.getModelBoxes(data), x, y, z)
    }

    getSelectionBoxes(x: number, y: number, z: number, data = 0) {
        return this.getCollisionBoxes(x, y, z, data)
    }
}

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

export class OakTrapdoorBlock extends WoodenPanel {
    constructor() { super('oak_trapdoor', 'trapdoor') }

    isValidData(data: number) { return Number.isInteger(data) && data >= 0 && data < 16 }

    getPlacementStates({ normal, direction, hitY }: PlacementContext) {
        const edge = normal.y ? facing(direction.x, direction.z) : facing(-normal.x, -normal.z)
        return [edge | ((normal.y < 0 || (!normal.y && hitY > 0.5)) ? UPPER : 0)]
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
