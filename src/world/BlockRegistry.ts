import type { Block } from './blocks/Block'

function hashKey(key: string): number {
    let hash = 0x811c9dc5
    for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 0x01000193)
    return hash >>> 0
}

export class BlockRegistry {
    private blocks = new Map<number, Block>()
    private nameMap = new Map<string, Block>()

    register(block: Block): number {
        if (!/^[a-z0-9_.-]+:[a-z0-9_./-]+$/.test(block.key)) throw new Error(`Invalid block key: ${block.key}`)
        if (this.nameMap.has(block.key)) throw new Error(`Duplicate block key: ${block.key}`)
        const air = block.key === 'minecraft:air'
        const id = air ? 0 : hashKey(block.key)
        const existing = this.blocks.get(id)
        if (existing || (!air && id === 0)) throw new Error(`Block ID collision: ${block.key} and ${existing?.key ?? 'minecraft:air'}`)
        block.id = id
        this.blocks.set(id, block)
        this.nameMap.set(block.key, block)
        return id
    }

    get(id: number): Block | undefined {
        return this.blocks.get(id)
    }

    getAllBlocks(): readonly Block[] {
        return [...this.blocks.values()]
    }

    getByName(name: string): Block | undefined {
        return this.nameMap.get(name.includes(':') ? name : `minecraft:${name}`)
    }
    
    // 兼容旧的判断方式
    isOpaque(id: number): boolean {
        return this.get(id)?.opaque ?? false
    }

    isSolid(id: number): boolean {
        return this.get(id)?.solid ?? false
    }
}

export const registry = new BlockRegistry()
