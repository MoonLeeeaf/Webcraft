import { CubeBlock } from './CubeBlock'

/** 泥土 */
export class DirtBlock extends CubeBlock {
    constructor() {
        super({
            name: 'dirt',
            sound: 'gravel',
            hardness: 0.5,
            texTop: 'dirt',
            texSide: 'dirt',
            texBottom: 'dirt',
        })
    }
}
