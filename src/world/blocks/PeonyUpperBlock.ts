import { DoublePlantUpperBlock } from './DoublePlantUpperBlock'

export class PeonyUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = 'peony_lower'

    constructor() {
        super({ name: 'peony_upper', sound: 'grass', hardness: 0, texture: 'double_plant_paeonia_top' })
    }
}
