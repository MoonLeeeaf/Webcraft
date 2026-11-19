export interface SaveData {
    seed: number
    playerPosition: { x: number, y: number, z: number }
    playerYaw: number
    playerPitch: number
    changedBlocks: Record<string, number>
    timestamp: number
}

export class SaveManager {
    private static DB_NAME = 'WebcraftDB'
    private static STORE_NAME = 'saves'
    private static KEY = 'world_slot_1'

    private static async getDB(): Promise<IDBDatabase> {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.DB_NAME, 1)
            request.onupgradeneeded = () => {
                const db = request.result
                if (!db.objectStoreNames.contains(this.STORE_NAME)) {
                    db.createObjectStore(this.STORE_NAME)
                }
            }
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
        })
    }

    public static async save(data: SaveData): Promise<void> {
        const db = await this.getDB()
        return new Promise((resolve, reject) => {
            const tx = db.transaction(this.STORE_NAME, 'readwrite')
            const store = tx.objectStore(this.STORE_NAME)
            const req = store.put(data, this.KEY)
            req.onsuccess = () => resolve()
            req.onerror = () => reject(req.error)
        })
    }

    public static async load(): Promise<SaveData | null> {
        const db = await this.getDB()
        return new Promise((resolve, reject) => {
            const tx = db.transaction(this.STORE_NAME, 'readonly')
            const store = tx.objectStore(this.STORE_NAME)
            const req = store.get(this.KEY)
            req.onsuccess = () => resolve(req.result || null)
            req.onerror = () => reject(req.error)
        })
    }

    public static async delete(): Promise<void> {
        const db = await this.getDB()
        return new Promise((resolve, reject) => {
            const tx = db.transaction(this.STORE_NAME, 'readwrite')
            const store = tx.objectStore(this.STORE_NAME)
            const req = store.delete(this.KEY)
            req.onsuccess = () => resolve()
            req.onerror = () => reject(req.error)
        })
    }
}
