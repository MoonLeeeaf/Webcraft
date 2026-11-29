import { DoublePlantLowerBlock } from './DoublePlantLowerBlock'
import { GRASS_COLOR } from './colors'

export class TallFernLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = 'tall_fern_upper'

    constructor() {
        super({ name: 'tall_fern_lower', sound: 'grass', hardness: 0, texture: 'double_plant_fern_bottom', color: GRASS_COLOR })
    }
}
