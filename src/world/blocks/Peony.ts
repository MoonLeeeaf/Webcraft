import { DoublePlantLowerBlock, DoublePlantUpperBlock } from './DoublePlant'

const LOWER = 'peony_lower'
const UPPER = 'peony_upper'

/** 牡丹下半段 */
export class PeonyLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = UPPER

    constructor() {
        super({
            name: LOWER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_paeonia_bottom',
        })
    }
}

/** 牡丹上半段 */
export class PeonyUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = LOWER

    constructor() {
        super({
            name: UPPER,
            sound: 'grass',
            hardness: 0,
            texture: 'double_plant_paeonia_top',
        })
    }
}
