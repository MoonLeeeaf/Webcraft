import { CubeBlock } from './CubeBlock'

/** 冰：贴图本身带 62% alpha，用半透明混合渲染 */
export class IceBlock extends CubeBlock {
    constructor() {
        super({
            name: 'ice',
            sound: 'stone',
            hardness: 0.5,
            opaque: false,
            texTop: 'ice',
            texSide: 'ice',
            texBottom: 'ice',
            material: {
                alphaTest: 0.1,
                transparent: true,
                depthWrite: false,
            },
        })
        this.cullSame = true
    }
}
