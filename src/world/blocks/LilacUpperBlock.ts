import { DoublePlantUpperBlock } from './DoublePlantUpperBlock'

export class LilacUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = 'lilac_lower'

    constructor() {
        super({ name: 'lilac_upper', sound: 'grass', hardness: 0, texture: 'double_plant_syringa_top' })
    }
}
