import { DoublePlantLowerBlock } from './DoublePlantLowerBlock'

export class PeonyLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = 'peony_upper'

    constructor() {
        super({ name: 'peony_lower', sound: 'grass', hardness: 0, texture: 'double_plant_paeonia_bottom' })
    }
}
