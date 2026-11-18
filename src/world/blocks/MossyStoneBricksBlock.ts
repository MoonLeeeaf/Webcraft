import { CubeBlock } from './CubeBlock'

/** 苔石砖 */
export class MossyStoneBricksBlock extends CubeBlock {
    constructor() {
        super({
            name: 'mossy_stone_bricks',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stonebrick_mossy',
            texSide: 'stonebrick_mossy',
            texBottom: 'stonebrick_mossy',
        })
    }
}
