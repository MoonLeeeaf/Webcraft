import { DoublePlantUpperBlock } from './DoublePlantUpperBlock'

export class SunflowerUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = 'sunflower_lower'

    constructor() {
        super({ name: 'sunflower_upper', sound: 'grass', hardness: 0, texture: 'double_plant_sunflower_top' })
    }
}
