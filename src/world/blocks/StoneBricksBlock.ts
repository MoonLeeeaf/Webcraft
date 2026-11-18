import { CubeBlock } from './CubeBlock'

/** 石砖 */
export class StoneBricksBlock extends CubeBlock {
    constructor() {
        super({
            name: 'stone_bricks',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stonebrick',
            texSide: 'stonebrick',
            texBottom: 'stonebrick',
        })
    }
}
