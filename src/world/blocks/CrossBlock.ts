import { Block, BlockOptions, BlockWorld, FaceType } from './Block'
import { MaterialDesc } from './MaterialDesc'
import { registry } from '../BlockRegistry'

export interface CrossBlockOptions extends BlockOptions {
    texture: string
    /** 生物群系染色（草、蕨等）；花朵不要设置 */
    color?: number
}

export class CrossBlock extends Block {
    private desc: MaterialDesc

    constructor(options: CrossBlockOptions) {
        super({ solid: false, opaque: false, ...options })
        this.renderType = 'CROSS'
        this.desc = {
            key: options.color !== undefined ? `${options.texture}_tinted` : options.texture,
            type: 'simple',
            texture: options.texture,
            color: options.color,
            alphaTest: 0.5,
            doubleSide: true,
        }
    }

    getMaterial(_face: FaceType): MaterialDesc {
        return this.desc
    }

    /** 十字植物：脚下不再是实心方块就自毁（挖掉支撑物时跟着消失） */
    onNeighborChanged(world: BlockWorld, x: number, y: number, z: number): void {
        if (!this.hasSupport(world, x, y, z)) {
            world.setBlock(x, y, z, 0)
        }
    }

    /** 没有支撑时不允许放置（放下去立刻消失，标记 rollback 让外层知道“没放成”） */
    onPlace(world: BlockWorld, x: number, y: number, z: number): void {
        if (!this.hasSupport(world, x, y, z)) {
            world.setBlock(x, y, z, 0, 'rollback')
        }
    }

    private hasSupport(world: BlockWorld, x: number, y: number, z: number): boolean {
        const belowDef = registry.get(world.getBlock(x, y - 1, z))
        return !!belowDef && belowDef.solid
    }
}
