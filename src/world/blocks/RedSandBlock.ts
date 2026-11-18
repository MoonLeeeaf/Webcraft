import { FallingBlock } from './FallingBlock'

/** 红沙：和沙子一样会下落 */
export class RedSandBlock extends FallingBlock {
    constructor() {
        super({
            name: 'red_sand',
            sound: 'sand',
            hardness: 0.5,
            texTop: 'red_sand',
            texSide: 'red_sand',
            texBottom: 'red_sand',
        })
    }
}
