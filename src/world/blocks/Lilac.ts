import { DoublePlantLowerBlock, DoublePlantUpperBlock } from './DoublePlant'

const LOWER = 'lilac_lower'
const UPPER = 'lilac_upper'

/** 丁香（1.12 贴图名 syringa）下半段 */
export class LilacLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = UPPER

    constructor() {
        super({
            name: LOWER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_syringa_bottom',
        })
    }
}

/** 丁香上半段 */
export class LilacUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = LOWER

    constructor() {
        super({
            name: UPPER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_syringa_top',
        })
    }
}
