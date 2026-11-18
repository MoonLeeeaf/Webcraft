import { CubeBlock } from './CubeBlock'

/** 矿物块族：煤/铁/金/钻石/红石/青金石/绿宝石，只差贴图与硬度 */
export class MineralBlock extends CubeBlock {
    constructor(name: string, texture: string, hardness = 5) {
        super({
            name,
            sound: 'stone',
            hardness,
            texTop: texture,
            texSide: texture,
            texBottom: texture,
        })
    }
}
