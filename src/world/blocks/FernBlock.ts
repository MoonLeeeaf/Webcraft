import { CrossBlock } from './CrossBlock'
import { GRASS_COLOR } from './colors'

/** 蕨：单格，绿色染色 */
export class FernBlock extends CrossBlock {
    constructor() {
        super({
            name: 'fern',
            sound: 'grass',
            hardness: 0,
            texture: 'fern',
            color: GRASS_COLOR,
        })
    }
}
