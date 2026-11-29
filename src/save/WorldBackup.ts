import { CHUNK_SIZE } from '@/config/constants'
import { parseChunkKey, unpackChunk, type PackedChunk } from './ChunkCodec'
import { SaveManager, type SaveData, type WorldBackup } from './SaveManager'

const FORMAT = 'webcraft-world-backup'
const VERSION = 3
const MAX_JSON_BYTES = 256 * 1024 * 1024
const MAX_CHUNK_BYTES = CHUNK_SIZE ** 3 * 4

export async function exportBackup(id?: string): Promise<Blob> {
    const worlds = await SaveManager.exportWorlds(id)
    if (!worlds.length) throw new Error('No worlds to export.')
    const json = new Blob([JSON.stringify({
        format: FORMAT, version: VERSION, chunkSize: CHUNK_SIZE,
        worlds: worlds.map(({ name, data, chunks }) => ({ name, data,
            chunks: Array.from(chunks, ([key, { palette, states, encoding, bytes }]) => ({
                key, palette, states, encoding, bytes: btoa(String.fromCharCode(...bytes)),
            })),
        })),
    })])
    if (json.size > MAX_JSON_BYTES) throw new Error('Backup is too large. Try exporting worlds individually.')
    return new Response(json.stream().pipeThrough(new CompressionStream('gzip')), {
        headers: { 'Content-Type': 'application/gzip' },
    }).blob()
}

export async function importBackup(file: Blob): Promise<number> {
    let worlds: WorldBackup[]
    try {
        const reader = file.stream().pipeThrough(new DecompressionStream('gzip')).getReader()
        const decoder = new TextDecoder('utf-8', { fatal: true })
        const parts: string[] = []
        let size = 0
        try {
            while (true) {
                const { done, value } = await reader.read()
                if (done) break
                size += value.byteLength
                if (size > MAX_JSON_BYTES) throw new Error('Backup is too large.')
                parts.push(decoder.decode(value, { stream: true }))
            }
            parts.push(decoder.decode())
        } catch (error) {
            await reader.cancel().catch(() => {})
            throw error
        } finally {
            reader.releaseLock()
        }
        worlds = validateBackup(JSON.parse(parts.join('')))
    } catch (error) {
        throw new Error('Invalid or unsupported Webcraft backup.', { cause: error })
    }
    await SaveManager.importWorlds(worlds)
    return worlds.length
}

function record(value: unknown): Record<string, unknown> {
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid backup record.')
    return value as Record<string, unknown>
}

function finite(value: unknown): number {
    if (typeof value !== 'number' || !Number.isFinite(value)) throw new Error('Invalid save number.')
    return value
}

function validateBackup(input: unknown): WorldBackup[] {
    const { format, version, chunkSize, worlds } = record(input)
    if (format !== FORMAT || (version !== 1 && version !== 2 && version !== VERSION) || chunkSize !== CHUNK_SIZE || !Array.isArray(worlds) || !worlds.length) {
        throw new Error('Unsupported backup version.')
    }
    return worlds.map(entry => {
        const { name, data: value, chunks: sections } = record(entry)
        if (typeof name !== 'string' || !name.trim() || name.length > 32 || !Array.isArray(sections)) {
            throw new Error('Invalid world.')
        }
        const state = record(value)
        const position = record(state.playerPosition)
        const [x, y, z] = [finite(position.x), finite(position.y), finite(position.z)]
        const data: SaveData = {
            seed: finite(state.seed), timestamp: finite(state.timestamp),
            playerPosition: { x, y, z },
            playerYaw: finite(state.playerYaw), playerPitch: finite(state.playerPitch),
        }
        if (state.terrain !== undefined) {
            if (state.terrain !== 'legacy' && state.terrain !== 'mcpe-0.11-v1' && state.terrain !== 'mcpe-0.11-v2' && state.terrain !== 'mcpe-0.11-v3' && state.terrain !== 'mcpe-0.11-v4') throw new Error('Unsupported terrain generator.')
            data.terrain = state.terrain
        }
        if (state.hotbar !== undefined) {
            if (!Array.isArray(state.hotbar) || state.hotbar.length !== 9 ||
                state.hotbar.some(key => key !== null && (typeof key !== 'string' || !/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(key)))) {
                throw new Error('Invalid hotbar.')
            }
            data.hotbar = state.hotbar
        }
        if (Math.abs(data.timestamp) > 8.64e15 || [x, y, z].some(n => !Number.isSafeInteger(Math.floor(n)))) {
            throw new Error('Invalid player position or timestamp.')
        }
        const chunks = new Map<string, PackedChunk>()
        for (const section of sections) {
            const { key, encoding, palette, states, bytes } = record(section)
            if (typeof key !== 'string' || chunks.has(key) || (encoding !== 'rle' && encoding !== 'raw') ||
                !Array.isArray(palette) || palette.length > CHUNK_SIZE ** 3 || palette.some(name => typeof name !== 'string') ||
                (states !== undefined && (version === 1 || !Array.isArray(states) || states.length !== palette.length)) ||
                typeof bytes !== 'string' || bytes.length > Math.ceil(MAX_CHUNK_BYTES / 3) * 4) {
                throw new Error('Invalid chunk entry.')
            }
            parseChunkKey(key)
            const chunk: PackedChunk = { encoding, palette, ...(states === undefined ? {} : { states }), bytes: Uint8Array.from(atob(bytes), char => char.charCodeAt(0)) }
            unpackChunk(chunk)
            chunks.set(key, chunk)
        }
        return { name, data, chunks }
    })
}
