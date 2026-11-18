import { CubeBlock } from './CubeBlock'

/** 空气：不渲染、不碰撞，只用来占注册表 0 号位 */
export class AirBlock extends CubeBlock {
    constructor() {
        super({
            name: 'air',
            opaque: false,
            solid: false,
            hardness: 0,
            texTop: '',
            texSide: '',
            texBottom: '',
        })
    }
}
