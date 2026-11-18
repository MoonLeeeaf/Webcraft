import { CubeBlock } from './CubeBlock'

/** 红砖块 */
export class BricksBlock extends CubeBlock {
    constructor() {
        super({
            name: 'bricks',
            sound: 'stone',
            hardness: 2,
            texTop: 'brick',
            texSide: 'brick',
            texBottom: 'brick',
        })
    }
}
