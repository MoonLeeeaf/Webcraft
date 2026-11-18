import { CubeBlock } from './CubeBlock'

/** 圆石 */
export class CobblestoneBlock extends CubeBlock {
    constructor() {
        super({
            name: 'cobblestone',
            sound: 'stone',
            hardness: 2,
            texTop: 'cobblestone',
            texSide: 'cobblestone',
            texBottom: 'cobblestone',
        })
    }
}
