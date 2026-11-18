import { CrossBlock } from './CrossBlock'
import { GRASS_COLOR } from './colors'

/** 单格矮草 */
export class ShortGrassBlock extends CrossBlock {
    constructor() {
        super({
            name: 'short_grass',
            sound: 'grass',
            hardness: 0,
            texture: 'tallgrass',
            color: GRASS_COLOR,
        })
    }
}
