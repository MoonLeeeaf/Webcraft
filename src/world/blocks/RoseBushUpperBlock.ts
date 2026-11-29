import { DoublePlantUpperBlock } from './DoublePlantUpperBlock'

export class RoseBushUpperBlock extends DoublePlantUpperBlock {
    protected readonly counterpartName = 'rose_bush_lower'

    constructor() {
        super({ name: 'rose_bush_upper', sound: 'grass', hardness: 0, texture: 'double_plant_rose_top' })
    }
}
