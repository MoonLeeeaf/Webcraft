import { DoublePlantLowerBlock } from './DoublePlantLowerBlock'
import { GRASS_COLOR } from './colors'

export class TallGrassLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = 'tall_grass_upper'

    constructor() {
        super({ name: 'tall_grass_lower', sound: 'grass', hardness: 0, texture: 'double_plant_grass_bottom', color: GRASS_COLOR })
    }
}
