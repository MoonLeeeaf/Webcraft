import { DoublePlantLowerBlock, DoublePlantUpperBlock } from './DoublePlant'
import { GRASS_COLOR } from './colors'

const LOWER = 'tall_grass_lower'
const UPPER = 'tall_grass_upper'

/** 高草丛下半段 */
export class TallGrassLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = UPPER

    constructor() {
        super({
            name: LOWER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_grass_bottom',
            color: GRASS_COLOR,
        })
    }
}

/** 高草丛上半段 */
export class TallGrassUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = LOWER

    constructor() {
        super({
            name: UPPER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_grass_top',
            color: GRASS_COLOR,
        })
    }
}
