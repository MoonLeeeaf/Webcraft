import { CubeBlock } from './CubeBlock'

/** 黏土块 */
export class ClayBlock extends CubeBlock {
    constructor() {
        super({
            name: 'clay',
            sound: 'gravel',
            hardness: 0.6,
            texTop: 'clay',
            texSide: 'clay',
            texBottom: 'clay',
        })
    }
}
