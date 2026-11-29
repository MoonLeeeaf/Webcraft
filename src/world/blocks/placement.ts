import type { PlacementContext } from './Block'

export const DIRECTIONS = [[0, -1], [1, 0], [0, 1], [-1, 0]] as const

export function upper({ normal, hitY }: PlacementContext) {
    return normal.y < 0 || (normal.y === 0 && hitY > 0.5)
}

export function facing(x: number, z: number) {
    return Math.abs(x) > Math.abs(z) ? (x > 0 ? 1 : 3) : (z > 0 ? 2 : 0)
}
