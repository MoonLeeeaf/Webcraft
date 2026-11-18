import { CrossBlock } from './CrossBlock'

/** 棕色蘑菇 */
export class BrownMushroomBlock extends CrossBlock {
    constructor() {
        super({
            name: 'brown_mushroom',
            sound: 'grass',
            hardness: 0,
            texture: 'mushroom_brown',
        })
    }
}
