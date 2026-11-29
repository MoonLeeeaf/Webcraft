import { CubeBlock } from './CubeBlock'
import type { BlockAxis } from './Block'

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

    getPlacementData(axis: BlockAxis) {
        return axis === 1 ? 0 : axis === 0 ? 1 : 2
    }

    isValidData(data: number) {
        return data === 0 || data === 1 || data === 2
    }

    getFaceMaterial(axis: BlockAxis, _direction: number, data: number) {
        return this.getMaterial(axis === this.logAxis(data) ? 'top' : 'side')
    }

    swapsFaceUV(faceAxis: BlockAxis, data: number) {
        // The mesher's V coordinate follows Y on side faces and X on horizontal faces.
        const axis = this.logAxis(data)
        return faceAxis !== axis && axis !== (faceAxis === 1 ? 0 : 1)
    }

    private logAxis(data: number): BlockAxis {
        return data === 1 ? 0 : data === 2 ? 2 : 1
    }
}
