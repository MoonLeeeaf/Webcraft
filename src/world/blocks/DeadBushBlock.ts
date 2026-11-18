import { CrossBlock } from './CrossBlock'

/** 枯萎的灌木 */
export class DeadBushBlock extends CrossBlock {
    constructor() {
        super({
            name: 'dead_bush',
            sound: 'grass',
            hardness: 0,
            texture: 'deadbush',
        })
    }
}
