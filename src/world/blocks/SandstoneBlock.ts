import { CubeBlock } from './CubeBlock'

/**
 * 砂岩族：普通/雕纹/平滑，红砂岩也复用。
 * 上下截面固定，只有侧面贴图不同。
 */
export class SandstoneBlock extends CubeBlock {
    constructor(name: string, side: string, top = 'sandstone_top', bottom = 'sandstone_bottom') {
        super({
            name,
            sound: 'stone',
            hardness: 0.8,
            texTop: top,
            texSide: side,
            texBottom: bottom,
        })
    }
}
