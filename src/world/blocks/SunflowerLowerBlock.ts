import { DoublePlantLowerBlock } from './DoublePlantLowerBlock'

export class SunflowerLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = 'sunflower_upper'

    constructor() {
        super({ name: 'sunflower_lower', sound: 'grass', hardness: 0, texture: 'double_plant_sunflower_bottom' })
    }
}
