import { FallingBlock } from './FallingBlock'

/** 砂砾：悬空时变成掉落实体 */
export class GravelBlock extends FallingBlock {
    constructor() {
        super({
            name: 'gravel',
            sound: 'gravel',
            hardness: 0.6,
            texTop: 'gravel',
            texSide: 'gravel',
            texBottom: 'gravel',
        })
    }
}
