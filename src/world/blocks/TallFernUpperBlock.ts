import { DoublePlantUpperBlock } from './DoublePlantUpperBlock'
import { GRASS_COLOR } from './colors'

export class TallFernUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = 'tall_fern_lower'

    constructor() {
        super({ name: 'tall_fern_upper', sound: 'grass', hardness: 0, texture: 'double_plant_fern_top', color: GRASS_COLOR })
    }
}
