import { CubeBlock } from './CubeBlock'

/** 雪块 */
export class SnowBlock extends CubeBlock {
    constructor() {
        super({
            name: 'snow_block',
            sound: 'snow',
            hardness: 0.2,
            texTop: 'snow',
            texSide: 'snow',
            texBottom: 'snow',
        })
    }
}
