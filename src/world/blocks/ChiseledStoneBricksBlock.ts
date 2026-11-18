import { CubeBlock } from './CubeBlock'

/** 雕纹石砖 */
export class ChiseledStoneBricksBlock extends CubeBlock {
    constructor() {
        super({
            name: 'chiseled_stone_bricks',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stonebrick_carved',
            texSide: 'stonebrick_carved',
            texBottom: 'stonebrick_carved',
        })
    }
}
