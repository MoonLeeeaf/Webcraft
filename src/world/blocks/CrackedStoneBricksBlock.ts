import { CubeBlock } from './CubeBlock'

/** 裂纹石砖 */
export class CrackedStoneBricksBlock extends CubeBlock {
    constructor() {
        super({
            name: 'cracked_stone_bricks',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stonebrick_cracked',
            texSide: 'stonebrick_cracked',
            texBottom: 'stonebrick_cracked',
        })
    }
}
