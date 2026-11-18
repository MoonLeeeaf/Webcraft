import { CubeBlock } from './CubeBlock'

/** 矿石族：石头底 + 矿物斑点，只差贴图 */
export class OreBlock extends CubeBlock {
    constructor(name: string, texture: string) {
        super({
            name,
            sound: 'stone',
            hardness: 3,
            texTop: texture,
            texSide: texture,
            texBottom: texture,
        })
    }
}
