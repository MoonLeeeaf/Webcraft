import type { WorldOptions } from '@/world/WorldOptions'
import { CHUNK_SIZE, WORLD_HEIGHT } from '@/config/constants'
import { Chunk } from '@/world/Chunk'
import { TerrainGenerator } from '@/world/generator/TerrainGenerator'
import { packChunk, type PackedChunk } from './ChunkCodec'

export interface SaveData {
    seed: number
    playerPosition: { x: number, y: number, z: number }
    playerYaw: number
    playerPitch: number
    timestamp: number
}

export interface WorldSummary {
    id: string
    name: string
    timestamp: number
}

export interface WorldSession {
    id: string
    data: SaveData
}

export interface WorldBackup {
    name: string
    data: SaveData
    chunks: Map<string, PackedChunk>
}

interface StoredChunk {
    worldId: string
    key: string
    chunk: PackedChunk
}

export class SaveManager {
    private static readonly DB_NAME = 'WebcraftDB'
    private static readonly SAVES = 'saves'
    private static readonly WORLDS = 'worlds'
    private static readonly CHUNKS = 'chunks'
    private static connection?: Promise<IDBDatabase>

    private static getDB(): Promise<IDBDatabase> {
        if (this.connection) return this.connection
        this.connection = this.openDB().catch(error => {
            this.connection = undefined
            throw error
        })
        return this.connection
    }

    private static openDB(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.DB_NAME, 3)
            request.onupgradeneeded = () => {
                const db = request.result
                const tx = request.transaction!
                if (!db.objectStoreNames.contains(this.SAVES)) db.createObjectStore(this.SAVES)
                if (!db.objectStoreNames.contains(this.WORLDS)) db.createObjectStore(this.WORLDS, { keyPath: 'id' })
                const worlds = tx.objectStore(this.WORLDS)
                const chunks = db.createObjectStore(this.CHUNKS, { keyPath: ['worldId', 'key'] })
                chunks.createIndex('worldId', 'worldId')
                const saves = tx.objectStore(this.SAVES)
                for (const id of ['legacy_world', 'world_slot_1']) {
                    worlds.delete(id)
                    saves.delete(id)
                }
                // Named worlds from v2 only have edits. Materialize those sections while the old generator is still available.
                const requestCursor = saves.openCursor()
                requestCursor.onsuccess = () => {
                    const cursor = requestCursor.result
                    if (!cursor) return
                    const { changedBlocks, ...data } = cursor.value as SaveData & { changedBlocks?: Record<string, number> }
                    if (changedBlocks) {
                        const generator = new TerrainGenerator(data.seed)
                        const edited = new Map<string, Chunk>()
                        for (const [pos, block] of Object.entries(changedBlocks)) {
                            const [x, y, z] = pos.split(',').map(Number)
                            if (![x, y, z].every(Number.isSafeInteger) || y < 0 || y >= WORLD_HEIGHT) continue
                            const [cx, cy, cz] = [x, y, z].map(n => Math.floor(n / CHUNK_SIZE))
                            const key = `${cx},${cy},${cz}`
                            let chunk = edited.get(key)
                            if (!chunk) {
                                chunk = new Chunk(cx, cy, cz)
                                generator.fillChunk(chunk)
                                edited.set(key, chunk)
                            }
                            chunk.set(x - cx * CHUNK_SIZE, y - cy * CHUNK_SIZE, z - cz * CHUNK_SIZE, block)
                        }
                        for (const [key, chunk] of edited) chunks.add({ worldId: cursor.primaryKey, key, chunk: packChunk(chunk) })
                        cursor.update(data)
                    }
                    cursor.continue()
                }
            }
            request.onsuccess = () => {
                const db = request.result
                if (blocked) db.close()
                else {
                    const forget = () => { db.close(); this.connection = undefined }
                    db.onversionchange = forget
                    db.onclose = forget
                    resolve(db)
                }
            }
            request.onerror = () => reject(request.error)
            let blocked = false
            request.onblocked = () => {
                blocked = true
                reject(new Error('Close other Webcraft tabs and try again.'))
            }
        })
    }

    private static async transaction<T>(
        stores: string | string[], mode: IDBTransactionMode,
        run: (tx: IDBTransaction, setResult: (value: T) => void) => void
    ): Promise<T> {
        const db = await this.getDB()
        return new Promise<T>((resolve, reject) => {
            const tx = db.transaction(stores, mode)
            let result: T
            tx.oncomplete = () => resolve(result)
            tx.onabort = () => reject(tx.error ?? new Error('Save transaction aborted.'))
            try { run(tx, value => { result = value }) }
            catch (error) { tx.abort(); reject(error) }
        })
    }

    private static newId() {
        return Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2, '0')).join('')
    }

    static async create({ name, seed }: WorldOptions): Promise<WorldSession> {
        const id = this.newId()
        const data: SaveData = {
            seed, timestamp: Date.now(),
            playerPosition: { x: 0, y: 40, z: 0 }, playerYaw: 0, playerPitch: 0,
        }
        await this.transaction<void>([this.WORLDS, this.SAVES], 'readwrite', tx => {
            tx.objectStore(this.WORLDS).add({ id, name, timestamp: data.timestamp })
            tx.objectStore(this.SAVES).add(data, id)
        })
        return { id, data }
    }

    static list(): Promise<WorldSummary[]> {
        return this.transaction(this.WORLDS, 'readonly', (tx, done) => {
            const request = tx.objectStore(this.WORLDS).getAll()
            request.onsuccess = () => done((request.result as WorldSummary[]).sort((a, b) => b.timestamp - a.timestamp))
        })
    }

    static async load(id: string): Promise<WorldSession> {
        const data = await this.transaction<SaveData | undefined>(this.SAVES, 'readonly', (tx, done) => {
            const request = tx.objectStore(this.SAVES).get(id)
            request.onsuccess = () => done(request.result)
        })
        if (!data) throw new Error('This world no longer exists.')
        return { id, data }
    }

    static readChunk(worldId: string, key: string): Promise<PackedChunk | undefined> {
        return this.transaction(this.CHUNKS, 'readonly', (tx, done) => {
            const request = tx.objectStore(this.CHUNKS).get([worldId, key])
            request.onsuccess = () => done((request.result as StoredChunk | undefined)?.chunk)
        })
    }

    static save(id: string, data: SaveData, chunks: ReadonlyMap<string, PackedChunk>): Promise<void> {
        return this.updateWorld(id, [this.WORLDS, this.SAVES, this.CHUNKS], (world, tx) => {
            world.timestamp = data.timestamp
            tx.objectStore(this.SAVES).put(data, id)
            const store = tx.objectStore(this.CHUNKS)
            for (const [key, chunk] of chunks) store.put({ worldId: id, key, chunk })
        })
    }

    static rename(id: string, name: string): Promise<void> {
        return this.updateWorld(id, [this.WORLDS], world => { world.name = name })
    }

    static exportWorlds(id?: string): Promise<WorldBackup[]> {
        return this.transaction([this.WORLDS, this.SAVES, this.CHUNKS], 'readonly', (tx, done) => {
            const worlds = tx.objectStore(this.WORLDS)
            const saves = tx.objectStore(this.SAVES)
            const chunks = tx.objectStore(this.CHUNKS).index('worldId')
            const summaries = id ? worlds.getAll(IDBKeyRange.only(id)) : worlds.getAll()
            const backup: WorldBackup[] = []
            done(backup)
            summaries.onsuccess = () => {
                for (const world of summaries.result as WorldSummary[]) {
                    const state = saves.get(world.id)
                    const sections = chunks.getAll(IDBKeyRange.only(world.id))
                    sections.onsuccess = () => {
                        if (!state.result) { tx.abort(); return }
                        backup.push({ name: world.name, data: state.result, chunks: new Map(
                            (sections.result as StoredChunk[]).map(({ key, chunk }) => [key, chunk])
                        ) })
                    }
                }
            }
        })
    }

    static importWorlds(backup: WorldBackup[]): Promise<void> {
        return this.transaction([this.WORLDS, this.SAVES, this.CHUNKS], 'readwrite', tx => {
            const worlds = tx.objectStore(this.WORLDS)
            const saves = tx.objectStore(this.SAVES)
            const chunks = tx.objectStore(this.CHUNKS)
            for (const { name, data, chunks: sections } of backup) {
                const id = this.newId()
                worlds.add({ id, name, timestamp: data.timestamp })
                saves.add(data, id)
                for (const [key, chunk] of sections) chunks.add({ worldId: id, key, chunk })
            }
        })
    }

    private static async updateWorld(id: string, stores: string[], update: (world: WorldSummary, tx: IDBTransaction) => void) {
        const found = await this.transaction<boolean>(stores, 'readwrite', (tx, done) => {
            const worlds = tx.objectStore(this.WORLDS)
            const request = worlds.get(id)
            request.onsuccess = () => {
                const world = request.result as WorldSummary | undefined
                done(!!world)
                if (!world) return
                update(world, tx)
                worlds.put(world)
            }
        })
        if (!found) throw new Error('This world no longer exists.')
    }

    static delete(id: string): Promise<void> {
        return this.transaction([this.WORLDS, this.SAVES, this.CHUNKS], 'readwrite', tx => {
            tx.objectStore(this.WORLDS).delete(id)
            tx.objectStore(this.SAVES).delete(id)
            const store = tx.objectStore(this.CHUNKS)
            const req = store.index('worldId').openKeyCursor(IDBKeyRange.only(id))
            req.onsuccess = () => {
                const cursor = req.result
                if (!cursor) return
                store.delete(cursor.primaryKey)
                cursor.continue()
            }
        })
    }
}
