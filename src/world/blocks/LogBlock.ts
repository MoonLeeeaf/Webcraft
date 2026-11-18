import { CubeBlock } from './CubeBlock'

/** 原木族：上下截面与侧面贴图不同 */
export class LogBlock extends CubeBlock {
    constructor(name: string, side: string, top: string) {
        super({
            name,
            sound: 'wood',
            hardness: 2,
            texTop: top,
            texSide: side,
            texBottom: top,
        })
    }
}
