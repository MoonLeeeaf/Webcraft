import { CubeBlock } from './CubeBlock'

/** 干草块：上下截面与侧面不同 */
export class HayBlock extends CubeBlock {
    constructor() {
        super({
            name: 'hay_block',
            sound: 'grass',
            hardness: 0.5,
            texTop: 'hay_block_top',
            texSide: 'hay_block_side',
            texBottom: 'hay_block_top',
        })
    }
}
