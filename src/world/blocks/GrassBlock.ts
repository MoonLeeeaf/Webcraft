import { Block, FaceType } from './Block'
import { MaterialDesc } from './MaterialDesc'

const GRASS_COLOR = 0x5c9a38

export class GrassBlock extends Block {
    constructor() {
        super({
            name: 'grass',
            opaque: true,
            solid: true,
            sound: 'gravel',
            hardness: 0.6
        })
    }

    getMaterial(face: FaceType): MaterialDesc {
        if (face === 'top') {
            return {
                key: 'grass_top_tinted',
                type: 'simple',
                texture: 'grass_top',
                color: GRASS_COLOR,
            }
        }
        if (face === 'bottom') {
            return { key: 'dirt', type: 'simple', texture: 'dirt' }
        }
        return {
            key: 'grass_side_comp',
            type: 'composite',
            base: 'grass_side',
            overlay: 'grass_side_overlay',
            color: GRASS_COLOR,
        }
    }
}