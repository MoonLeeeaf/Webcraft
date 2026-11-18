import { DoublePlantLowerBlock, DoublePlantUpperBlock } from './DoublePlant'

const LOWER = 'sunflower_lower'
const UPPER = 'sunflower_upper'

/** 向日葵下半段 */
export class SunflowerLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = UPPER

    constructor() {
        super({
            name: LOWER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_sunflower_bottom',
        })
    }
}

/** 向日葵上半段 */
export class SunflowerUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = LOWER

    constructor() {
        super({
            name: UPPER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_sunflower_top',
        })
    }
}
