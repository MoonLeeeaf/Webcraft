import { localToWorld, type BlockAxis, type BlockBox, type BlockWorld, type PlacementContext } from './Block'
import { ShapedBlock } from './ShapedBlock'
import { DIRECTIONS, facing } from './placement'
import { registry } from '../BlockRegistry'

const TORCH: BlockBox = { x0: 7 / 16, y0: 0, z0: 7 / 16, x1: 9 / 16, y1: 10 / 16, z1: 9 / 16 }

export class TorchBlock extends ShapedBlock {
    constructor() {
        super({ name: 'torch', texTop: 'torch_on', texSide: 'torch_on', texBottom: 'torch_on',
            solid: false, hardness: 0, sound: 'wood', lightEmission: 14, material: { alphaTest: 0.5 } })
    }

    isValidData(data: number) { return Number.isInteger(data) && data >= 0 && data <= 4 }

    getPlacementStates({ normal }: PlacementContext) {
        if (normal.y < 0) return []
        return [normal.y > 0 ? 0 : facing(-normal.x, -normal.z) + 1]
    }

    getModelBoxes() { return [TORCH] }
    getCollisionBoxes() { return [] }

    transformModelVertex(data: number, vertex: number[]) {
        if (!data) return
        const [dx, dz] = DIRECTIONS[data - 1]
        const radial = (vertex[0] - 0.5) * dx + (vertex[2] - 0.5) * dz
        const cos = Math.sqrt(0.75)
        const offset = 0.5 - cos / 16 - vertex[1] * 0.5 + radial * (cos - 1)
        vertex[0] += dx * offset
        vertex[2] += dz * offset
        vertex[1] = 0.1875 + vertex[1] * cos + radial * 0.5
    }

    getSelectionBoxes(x: number, y: number, z: number, data = 0) {
        if (!data) return localToWorld([TORCH], x, y, z)
        const points: number[][] = []
        for (const u of [TORCH.x0, TORCH.x1]) for (const v of [TORCH.y0, TORCH.y1]) for (const w of [TORCH.z0, TORCH.z1]) {
            const p = [u, v, w]
            this.transformModelVertex(data, p)
            points.push(p)
        }
        const mins = [0, 1, 2].map(i => Math.min(...points.map(p => p[i])))
        const maxs = [0, 1, 2].map(i => Math.max(...points.map(p => p[i])))
        return localToWorld([{ x0: mins[0], y0: mins[1], z0: mins[2], x1: maxs[0], y1: maxs[1], z1: maxs[2] }], x, y, z)
    }

    getModelUV(axis: BlockAxis, dir: number, _data: number, x: number, y: number, z: number): readonly [number, number] {
        return [axis === 0 ? z : x, axis === 1 ? z + (dir > 0 ? 1 : -6) / 16 : y]
    }

    private supported(world: BlockWorld, x: number, y: number, z: number) {
        const data = world.getBlockData(x, y, z)
        if (!data) return registry.get(world.getBlock(x, y - 1, z))?.supportsTorch(world.getBlockData(x, y - 1, z)) ?? false
        const [dx, dz] = DIRECTIONS[data - 1]
        return registry.isOpaque(world.getBlock(x + dx, y, z + dz))
    }

    onPlace(world: BlockWorld, x: number, y: number, z: number) {
        if (!this.supported(world, x, y, z)) world.setBlock(x, y, z, 0, 'rollback')
    }

    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number) {
        if (!this.supported(world, x, y, z)) world.setBlock(x, y, z, 0)
    }
}
