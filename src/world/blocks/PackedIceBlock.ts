import { CubeBlock } from './CubeBlock'

/** 浮冰：不透明，和普通冰区分开 */
export class PackedIceBlock extends CubeBlock {
    constructor() {
        super({
            name: 'packed_ice',
            sound: 'stone',
            hardness: 0.5,
            texTop: 'ice_packed',
            texSide: 'ice_packed',
            texBottom: 'ice_packed',
        })
    }
}
