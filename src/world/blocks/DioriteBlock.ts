import { CubeBlock } from './CubeBlock'

/** diorite：石头变种 */
export class DioriteBlock extends CubeBlock {
    constructor() {
        super({
            name: 'diorite',
            sound: 'stone',
            hardness: 1.5,
            texTop: 'stone_diorite',
            texSide: 'stone_diorite',
            texBottom: 'stone_diorite',
        })
    }
}
