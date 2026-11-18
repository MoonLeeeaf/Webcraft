import { CubeBlock } from './CubeBlock'

/** 石头 */
export class StoneBlock extends CubeBlock {
    constructor() {
        super({
            name: 'stone',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stone',
            texSide: 'stone',
            texBottom: 'stone',
        })
    }
}
