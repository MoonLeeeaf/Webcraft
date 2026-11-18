import { CubeBlock } from './CubeBlock'

/** andesite：石头变种 */
export class AndesiteBlock extends CubeBlock {
    constructor() {
        super({
            name: 'andesite',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stone_andesite',
            texSide: 'stone_andesite',
            texBottom: 'stone_andesite',
        })
    }
}
