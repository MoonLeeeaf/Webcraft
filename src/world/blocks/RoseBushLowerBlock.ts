import { DoublePlantLowerBlock } from './DoublePlantLowerBlock'

export class RoseBushLowerBlock extends DoublePlantLowerBlock {
    protected readonly counterpartName = 'rose_bush_upper'

    constructor() {
        super({ name: 'rose_bush_lower', sound: 'grass', hardness: 0, texture: 'double_plant_rose_bottom' })
    }
}
