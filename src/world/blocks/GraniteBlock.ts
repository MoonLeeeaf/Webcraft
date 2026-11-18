import { CubeBlock } from './CubeBlock'

/** granite：石头变种 */
export class GraniteBlock extends CubeBlock {
    constructor() {
        super({
            name: 'granite',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stone_granite',
            texSide: 'stone_granite',
            texBottom: 'stone_granite',
        })
    }
}
