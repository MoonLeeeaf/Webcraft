import { DoublePlantUpperBlock } from './DoublePlantUpperBlock'
import { GRASS_COLOR } from './colors'

export class TallGrassUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = 'tall_grass_lower'

    constructor() {
        super({ name: 'tall_grass_upper', sound: 'grass', hardness: 0, texture: 'double_plant_grass_top', color: GRASS_COLOR })
    }
}
