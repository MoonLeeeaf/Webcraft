/**
 * 全局设置存储。
 *
 * 所有设置共用同一个 IndexedDB：`Webcraft_settings`。
 * 对象仓库 `settings` 采用「设置键 → 值」的形式，一个键一条记录，
 * 这样新增设置不需要升级数据库版本，也不会和别的设置互相覆盖。
 *
 * 用法：
 *   await SettingsStore.load()
 *   const volume = SettingsStore.get('soundVolume')
 *   await SettingsStore.set('soundVolume', 0.5)
 */

const DB_NAME = 'Webcraft_settings'
const DB_VERSION = 1
const STORE_NAME = 'settings'

/** 新增设置时在这里补一行，并在 DEFAULTS 里给默认值。 */
export interface SettingsSchema {
    /** 主音量，0..1 */
    soundVolume: number
}

const DEFAULTS: SettingsSchema = {
    soundVolume: 0.6,
}

export class SettingsStore {
    private static dbPromise: Promise<IDBDatabase> | null = null
    private static loadPromise: Promise<void> | null = null
    private static values = new Map<string, unknown>()

    /** 启动时调用一次：把数据库里的设置读进内存。读取失败时使用默认值。 */
    static load(): Promise<void> {
        if (!this.loadPromise) {
            this.loadPromise = this.readFromDb()
        }
        return this.loadPromise
    }

    /** 同步读取（load 之后），没有存过则返回默认值。 */
    static get<K extends keyof SettingsSchema>(key: K): SettingsSchema[K] {
        const value = this.values.has(key) ? this.values.get(key) : DEFAULTS[key]
        return value as SettingsSchema[K]
    }

    /** 写入内存缓存并异步落库。数据库不可用时只保留内存值。 */
    static async set<K extends keyof SettingsSchema>(key: K, value: SettingsSchema[K]): Promise<void> {
        this.values.set(key, value)

        try {
            const db = await this.open()
            await new Promise<void>((resolve, reject) => {
                const tx = db.transaction(STORE_NAME, 'readwrite')
                tx.objectStore(STORE_NAME).put(value, key)
                tx.oncomplete = () => resolve()
                tx.onerror = () => reject(tx.error)
                tx.onabort = () => reject(tx.error)
            })
        } catch (err) {
            console.warn(`[settings] 保存 ${key} 失败`, err)
        }
    }

    private static async readFromDb(): Promise<void> {
        try {
            const db = await this.open()
            const records = await this.readAll(db)

            // 读取期间可能已经有 set() 写入，别用旧值覆盖新值
            for (const [key, value] of records) {
                if (!this.values.has(key)) this.values.set(key, value)
            }
        } catch (err) {
            console.warn('[settings] 读取失败，使用默认设置', err)
        }
    }

    private static open(): Promise<IDBDatabase> {
        if (this.dbPromise) return this.dbPromise

        this.dbPromise = new Promise((resolve, reject) => {
            const request = indexedDB.open(DB_NAME, DB_VERSION)
            request.onupgradeneeded = () => {
                const db = request.result
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    db.createObjectStore(STORE_NAME)
                }
            }
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
        })

        return this.dbPromise
    }

    private static readAll(db: IDBDatabase): Promise<Map<string, unknown>> {
        return new Promise((resolve, reject) => {
            const values = new Map<string, unknown>()
            const tx = db.transaction(STORE_NAME, 'readonly')
            const request = tx.objectStore(STORE_NAME).openCursor()

            request.onsuccess = () => {
                const cursor = request.result
                if (!cursor) {
                    resolve(values)
                    return
                }

                values.set(cursor.key as string, cursor.value)
                cursor.continue()
            }
            request.onerror = () => reject(request.error)
        })
    }
}
