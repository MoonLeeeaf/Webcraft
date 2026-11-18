import { DoublePlantLowerBlock, DoublePlantUpperBlock } from './DoublePlant'
import { GRASS_COLOR } from './colors'

const LOWER = 'tall_fern_lower'
const UPPER = 'tall_fern_upper'

/** 大型蕨下半段（染色） */
export class TallFernLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = UPPER

    constructor() {
        super({
            name: LOWER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_fern_bottom',
            color: GRASS_COLOR,
        })
    }
}

/** 大型蕨上半段（染色） */
export class TallFernUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = LOWER

    constructor() {
        super({
            name: UPPER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_fern_top',
            color: GRASS_COLOR,
        })
    }
}
