import { Block } from './blocks/Block'

class BlockRegistry {
    private blocks: Block[] = []
    private nameMap = new Map<string, Block>()

    // 注册新方块并自动分配 ID
    register(block: Block): number {
        block.id = this.blocks.length
        this.blocks.push(block)
        this.nameMap.set(block.name, block)
        return block.id
    }

    get(id: number): Block | undefined {
        return this.blocks[id]
    }

    getAllBlocks(): readonly Block[] {
        return this.blocks
    }

    getByName(name: string): Block | undefined {
        return this.nameMap.get(name)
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