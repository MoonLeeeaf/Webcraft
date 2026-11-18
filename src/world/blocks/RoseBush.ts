import { DoublePlantLowerBlock, DoublePlantUpperBlock } from './DoublePlant'

const LOWER = 'rose_bush_lower'
const UPPER = 'rose_bush_upper'

/** 玫瑰丛下半段 */
export class RoseBushLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = UPPER

    constructor() {
        super({
            name: LOWER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_rose_bottom',
        })
    }
}

/** 玫瑰丛上半段 */
export class RoseBushUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = LOWER

    constructor() {
        super({
            name: UPPER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_rose_top',
        })
    }
}
