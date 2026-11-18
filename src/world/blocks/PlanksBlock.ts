import { CubeBlock } from './CubeBlock'

/** 木板族：六种木材只差贴图 */
export class PlanksBlock extends CubeBlock {
    constructor(name: string, texture: string) {
        super({
            name,
            sound: 'wood',
            hardness: 2,
            texTop: texture,
            texSide: texture,
            texBottom: texture,
        })
    }
}
