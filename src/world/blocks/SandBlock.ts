import { FallingBlock } from './FallingBlock'

/** 沙子：悬空时变成掉落实体 */
export class SandBlock extends FallingBlock {
    constructor() {
        super({
            name: 'sand',
            sound: 'sand',
            hardness: 0.5,
            texTop: 'sand',
            texSide: 'sand',
            texBottom: 'sand',
        })
    }
}
