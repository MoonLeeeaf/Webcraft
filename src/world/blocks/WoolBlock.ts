import { CubeBlock } from './CubeBlock'

/** 羊毛族：16 色只差贴图，材质音为布料 */
export class WoolBlock extends CubeBlock {
    constructor(name: string, texture: string) {
        super({
            name,
            sound: 'cloth',
            hardness: 0.8,
            texTop: texture,
            texSide: texture,
            texBottom: texture,
        })
    }
}
