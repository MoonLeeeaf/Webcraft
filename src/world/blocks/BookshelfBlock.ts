import { CubeBlock } from './CubeBlock'

/** 书架：上下是木板，侧面是书 */
export class BookshelfBlock extends CubeBlock {
    constructor() {
        super({
            name: 'bookshelf',
            sound: 'wood',
            hardness: 1.5,
            texTop: 'planks_oak',
            texSide: 'bookshelf',
            texBottom: 'planks_oak',
        })
    }
}
