import { CubeBlock } from './CubeBlock'
import { GRASS_COLOR } from './colors'

/**
 * 树叶族：立方体 + 镂空贴图 + 生物群系染色。
 * 不做树叶腐烂（需要随机 tick），只作为可放置的方块。
 */
export class LeavesBlock extends CubeBlock {
    constructor(name: string, texture: string) {
        super({
            name,
            sound: 'grass',
            hardness: 0.2,
            opaque: false,
            texTop: texture,
            texSide: texture,
            texBottom: texture,
            material: {
                alphaTest: 0.5,
                color: GRASS_COLOR,
            },
        })
    }
}
