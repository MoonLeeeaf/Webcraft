import { CubeBlock } from './CubeBlock'

/** 灰化土：顶面是枯叶层，侧面带过渡，底面是泥土 */
export class PodzolBlock extends CubeBlock {
    constructor() {
        super({
            name: 'podzol',
            sound: 'gravel',
            hardness: 0.5,
            texTop: 'dirt_podzol_top',
            texSide: 'dirt_podzol_side',
            texBottom: 'dirt',
        })
    }
}
