import { CubeBlock } from './CubeBlock'

/** 苔石 */
export class MossyCobblestoneBlock extends CubeBlock {
    constructor() {
        super({
            name: 'mossy_cobblestone',
            sound: 'stone',
            hardness: 2,
            texTop: 'cobblestone_mossy',
            texSide: 'cobblestone_mossy',
            texBottom: 'cobblestone_mossy',
        })
    }
}
