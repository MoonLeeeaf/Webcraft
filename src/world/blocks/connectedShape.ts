import type { BlockBox, ShapeContext } from './Block'
import { registry } from '../BlockRegistry'
import { DIRECTIONS } from './placement'

export function box16(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): BlockBox {
    return { x0: x0 / 16, y0: y0 / 16, z0: z0 / 16, x1: x1 / 16, y1: y1 / 16, z1: z1 / 16 }
}

export function turnBox(box: BlockBox, turns: number): BlockBox {
    for (let i = 0; i < turns; i++) {
        box = { ...box, x0: 1 - box.z1, x1: 1 - box.z0, z0: box.x0, z1: box.x1 }
    }
    return box
}

export function connections(context: ShapeContext | undefined, connects: (id: number, data: number, direction: number) => boolean) {
    if (!context) return []
    const { world, x, y, z } = context
    return DIRECTIONS.flatMap(([dx, dz], direction) => {
        const id = world.getBlock(x + dx, y, z + dz)
        return id && connects(id, world.getBlockData(x + dx, y, z + dz), direction) ? [direction] : []
    })
}

export function fullWall(id: number, data: number) {
    return registry.get(id)?.blocksLight(data) ?? false
}
