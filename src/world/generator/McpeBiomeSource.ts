export const BIOME = { OCEAN: 0, PLAINS: 1, HILLS: 3, FOREST: 4, RIVER: 7, BEACH: 16, STONE_BEACH: 25, DEEP_OCEAN: 24 } as const
export type BiomeId = typeof BIOME[keyof typeof BIOME]

export const BIOME_TERRAIN: Record<BiomeId, { height: number; variation: number; trees: number }> = {
    0: { height: -1, variation: 0.1, trees: 0 },
    1: { height: 0.125, variation: 0.05, trees: 5 },
    3: { height: 1, variation: 0.5, trees: 18 },
    4: { height: 0.1, variation: 0.2, trees: 80 },
    7: { height: -0.5, variation: 0, trees: 0 },
    16: { height: 0, variation: 0.025, trees: 0 },
    24: { height: -1.8, variation: 0.1, trees: 0 },
    25: { height: 0.1, variation: 0.2, trees: 0 },
}

type Sample = (x: number, z: number) => number
type Random = (bound: number) => number
const mix = (seed: bigint, salt: bigint) => BigInt.asIntN(64,
    seed * (seed * 6364136223846793005n + 1442695040888963407n) + salt)

/** Layer::Layer, init, initRandom and nextRandom, with signed 64-bit wraparound. */
export function layerRandom(seed: number, salt: number) {
    const s = BigInt(salt), base = mix(mix(mix(s, s), s), s)
    const world = BigInt(seed | 0), seeded = mix(mix(mix(world, base), base), base)
    return (x: number, z: number): Random => {
        const a = BigInt(x), b = BigInt(z)
        let cell = mix(mix(mix(mix(seeded, a), b), a), b)
        return bound => {
            const n = Number((cell >> 24n) % BigInt(bound))
            cell = mix(cell, seeded)
            return n < 0 ? n + bound : n
        }
    }
}

function layer(sample: Sample): Sample {
    const cache = new Map<string, number>()
    return (x, z) => {
        const key = `${x},${z}`
        const value = cache.get(key)
        if (value !== undefined) return value
        const result = sample(x, z)
        if (cache.size >= 4096) cache.delete(cache.keys().next().value!)
        cache.set(key, result)
        return result
    }
}

function mode(a: number, b: number, c: number, d: number, next: Random) {
    if (b === c && c === d) return b
    if (a === b && (a === c || a === d || c !== d)) return a
    if (a === c && (a === d || b !== d)) return a
    if (a === d && b !== c) return a
    if (b === c && a !== d || b === d && a !== c) return b
    if (c === d && a !== b) return c
    return [a, b, c, d][next(4)]
}

function zoom(seed: number, salt: number, parent: Sample, fuzzy = false): Sample {
    const random = layerRandom(seed, salt)
    return layer((x, z) => {
        const px = Math.floor(x / 2), pz = Math.floor(z / 2)
        const ix = x - px * 2, iz = z - pz * 2
        const a = parent(px, pz)
        if (!ix && !iz) return a
        const next = random(px * 2, pz * 2)
        const c = parent(px, pz + 1)
        const south = next(2) ? c : a
        if (!ix) return south
        const b = parent(px + 1, pz)
        const east = next(2) ? b : a
        if (!iz) return east
        const d = parent(px + 1, pz + 1)
        return fuzzy ? [a, b, c, d][next(4)] : mode(a, b, c, d, next)
    })
}

function addIsland(seed: number, salt: number, parent: Sample): Sample {
    const random = layerRandom(seed, salt)
    return layer((x, z) => {
        const center = parent(x, z)
        const corners = [parent(x - 1, z - 1), parent(x + 1, z - 1), parent(x - 1, z + 1), parent(x + 1, z + 1)]
        if (center) return corners.includes(0) && center !== 4 && random(x, z)(5) === 0 ? 0 : center
        if (corners.every(value => value === 0)) return 0
        const next = random(x, z)
        let chosen = 1, count = 1
        for (const value of corners) if (value && next(count++) === 0) chosen = value
        return next(3) === 0 || chosen === 4 ? chosen : 0
    })
}

function smoothLayer(seed: number, parent: Sample): Sample {
    const random = layerRandom(seed, 1000)
    return layer((x, z) => {
        const west = parent(x - 1, z), east = parent(x + 1, z), north = parent(x, z - 1), south = parent(x, z + 1)
        if (west === east && north === south) return random(x, z)(2) === 0 ? west : north
        return west === east ? west : north === south ? north : parent(x, z)
    })
}

const ocean = (biome: number) => biome === BIOME.OCEAN || biome === BIOME.DEEP_OCEAN

/** RiverInit → two zoom passes → parity edge detection → Smooth → RiverMixer. */
function riverLayer(seed: number, land: Sample): Sample {
    const random = layerRandom(seed, 100)
    let region = layer((x, z) => land(x, z) ? random(x, z)(299999) + 2 : 0)
    for (const count of [2, 4]) for (let i = 0; i < count; i++) region = zoom(seed, 1000 + i, region)
    const parity = (x: number, z: number) => {
        const value = region(x, z)
        return value < 2 ? value : 2 + (value & 1)
    }
    return smoothLayer(seed, layer((x, z) => {
        const center = parity(x, z)
        return center === parity(x - 1, z) && center === parity(x + 1, z) &&
            center === parity(x, z - 1) && center === parity(x, z + 1) ? -1 : BIOME.RIVER
    }))
}

/** First overworld slice of Layer::getDefaultLayers; biome sampling is at four-block resolution. */
export class McpeBiomeSource {
    private readonly sample: Sample

    constructor(seed: number, riversAndCoasts = false) {
        const island = layerRandom(seed, 1)
        let land = layer((x, z) => (island(x, z)(10) === 0 || (x === 0 && z === 0)) ? 1 : 0)
        land = addIsland(seed, 1, zoom(seed, 2000, land, true))
        land = addIsland(seed, 2, zoom(seed, 2001, land))
        land = addIsland(seed, 70, addIsland(seed, 50, land))
        const coast = land, fillOcean = layerRandom(seed, 2)
        land = layer((x, z) => {
            const value = coast(x, z)
            return !value && !coast(x - 1, z) && !coast(x + 1, z) && !coast(x, z - 1) && !coast(x, z + 1) && fillOcean(x, z)(2) === 0 ? 1 : value
        })
        const climate = land, snow = layerRandom(seed, 2)
        land = layer((x, z) => {
            if (!climate(x, z)) return 0
            const roll = snow(x, z)(6)
            return roll === 0 ? 4 : roll === 1 ? 3 : 1
        })
        land = addIsland(seed, 3, land)
        land = addIsland(seed, 4, zoom(seed, 2003, zoom(seed, 2002, land)))

        const mask = land, assign = layerRandom(seed, 200)
        let biomes = layer((x, z) => {
            const climate = mask(x, z)
            if (!climate) return !mask(x - 1, z) && !mask(x + 1, z) && !mask(x, z - 1) && !mask(x, z + 1) ? BIOME.DEEP_OCEAN : BIOME.OCEAN
            const roll = assign(x, z)(6)
            return climate >= 3 ? (roll < 4 ? BIOME.HILLS : BIOME.FOREST) : [BIOME.PLAINS, BIOME.PLAINS, BIOME.PLAINS, BIOME.FOREST, BIOME.FOREST, BIOME.HILLS][roll]
        })
        // Biome-init and final map magnification are separate stages in the native pipeline.
        for (let i = 0; i < 2; i++) biomes = zoom(seed, 1000 + i, biomes)
        for (let i = 0; i < 4; i++) biomes = zoom(seed, 1000 + i, biomes)
        const raw = smoothLayer(seed, biomes)
        if (!riversAndCoasts) {
            this.sample = raw
            return
        }

        const river = riverLayer(seed, mask)
        this.sample = layer((x, z) => {
            const id = raw(x, z)
            if (ocean(id)) return id
            if (river(x, z) === BIOME.RIVER) return BIOME.RIVER
            if (ocean(raw(x - 1, z)) || ocean(raw(x + 1, z)) || ocean(raw(x, z - 1)) || ocean(raw(x, z + 1))) {
                return id === BIOME.HILLS ? BIOME.STONE_BEACH : BIOME.BEACH
            }
            return id
        })
    }

    atGrid(x: number, z: number): BiomeId { return this.sample(x, z) as BiomeId }

    atBlock(x: number, z: number): BiomeId { return this.atGrid(Math.floor(x / 4), Math.floor(z / 4)) }
}
