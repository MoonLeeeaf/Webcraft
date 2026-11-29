import { DoublePlantLowerBlock } from './DoublePlantLowerBlock'

export class LilacLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = 'lilac_upper'

    constructor() {
        super({ name: 'lilac_lower', sound: 'grass', hardness: 0, texture: 'double_plant_syringa_bottom' })
    }
}
