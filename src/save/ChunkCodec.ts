import { CHUNK_LAYERS, CHUNK_SIZE } from '@/config/constants'
import { registry } from '@/world/BlockRegistry'
import type { Chunk } from '@/world/Chunk'

const VOLUME = CHUNK_SIZE ** 3

export interface PackedChunk {
    palette: string[]
    states?: number[] // parallel to palette; omitted for all-default states
    encoding: 'raw' | 'rle'
    bytes: Uint8Array<ArrayBuffer>
}

export function parseChunkKey(key: string): [number, number, number] {
    const coords = key.split(',').map(Number)
    if (coords.length !== 3 || coords.join(',') !== key ||
        coords.some(n => !Number.isSafeInteger(n) || !Number.isSafeInteger(n * CHUNK_SIZE)) ||
        coords[1] < 0 || coords[1] >= CHUNK_LAYERS) throw new Error('Invalid chunk coordinates.')
    return [coords[0], coords[1], coords[2]]
}

/** Only the 16³ interior is saved. X is the fast axis, then Y, then Z. */
export function packChunk(chunk: Chunk): PackedChunk {
    if (chunk.isEmpty) return { palette: ['minecraft:air'], encoding: 'rle', bytes: new Uint8Array([0, VOLUME & 255, VOLUME >> 8]) }
    const palette: string[] = []
    const states: number[] = []
    const indices = new Map<number, number>()
    const values = new Uint16Array(VOLUME)
    let runs = 0
    let i = 0
    for (let z = 0; z < CHUNK_SIZE; z++) for (let y = 0; y < CHUNK_SIZE; y++) for (let x = 0; x < CHUNK_SIZE; x++) {
        const id = chunk.get(x, y, z)
        const state = chunk.getBlockData(x, y, z)
        const key = id * 256 + state
        let index = indices.get(key)
        if (index === undefined) {
            const block = registry.get(id)
            if (!block?.isValidData(state)) throw new Error(`Invalid block state: ${id}/${state}`)
            index = palette.length
            indices.set(key, index)
            palette.push(block.key)
            states.push(state)
        }
        if (i === 0 || values[i - 1] !== index) runs++
        values[i++] = index
    }
    const width = palette.length <= 256 ? 1 : 2
    const useRuns = runs * (width + 2) < VOLUME * width
    const bytes = new Uint8Array(useRuns ? runs * (width + 2) : VOLUME * width)
    let offset = 0
    for (let start = 0; start < VOLUME;) {
        const index = values[start]
        bytes[offset++] = index & 255
        if (width === 2) bytes[offset++] = index >> 8
        let end = start + 1
        if (useRuns) {
            while (end < VOLUME && values[end] === index) end++
            const count = end - start
            bytes[offset++] = count & 255
            bytes[offset++] = count >> 8
        }
        start = end
    }
    return { palette, ...(states.some(Boolean) ? { states } : {}), encoding: useRuns ? 'rle' : 'raw', bytes }
}

/** Validates the encoded data even if only checking an import, without allocating a chunk. */
export function unpackChunk({ palette, states, encoding, bytes }: PackedChunk, chunk?: Chunk) {
    if (palette.length === 0 || palette.length > VOLUME || (states && states.length !== palette.length)) throw new Error('Invalid chunk palette.')
    const keys = new Set<number>()
    const ids = palette.map((name, index) => {
        const block = registry.getByName(name)
        if (!block) throw new Error(`Unknown block in backup: ${name}`)
        const state = states ? states[index] : 0
        if (!Number.isInteger(state) || state < 0 || state > 255 || !block.isValidData(state)) throw new Error('Invalid block state.')
        const key = block.id * 256 + state
        if (keys.has(key)) throw new Error('Duplicate block state in palette.')
        keys.add(key)
        return block.id
    })
    const width = palette.length <= 256 ? 1 : 2
    const stride = width + (encoding === 'rle' ? 2 : 0)
    if (!bytes.length || bytes.length % stride || bytes.length > VOLUME * stride) throw new Error('Invalid chunk data.')
    let i = 0
    for (let offset = 0; offset < bytes.length; offset += stride) {
        const index = bytes[offset] | (width === 2 ? bytes[offset + 1] << 8 : 0)
        const count = encoding === 'rle' ? bytes[offset + width] | bytes[offset + width + 1] << 8 : 1
        if (index >= ids.length || !count || i + count > VOLUME) throw new Error('Invalid chunk data.')
        const end = i + count
        if (chunk && ids[index] !== 0) {
            for (; i < end; i++) chunk.set(i % CHUNK_SIZE, Math.floor(i / CHUNK_SIZE) % CHUNK_SIZE, Math.floor(i / CHUNK_SIZE ** 2), ids[index], states?.[index] ?? 0)
        }
        i = end
    }
    if (i !== VOLUME) throw new Error('Incomplete chunk data.')
}
