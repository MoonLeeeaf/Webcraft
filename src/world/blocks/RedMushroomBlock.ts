import { CrossBlock } from './CrossBlock'

/** 红色蘑菇 */
export class RedMushroomBlock extends CrossBlock {
    constructor() {
        super({
            name: 'red_mushroom',
            sound: 'grass',
            hardness: 0,
            texture: 'mushroom_red',
        })
    }
}
