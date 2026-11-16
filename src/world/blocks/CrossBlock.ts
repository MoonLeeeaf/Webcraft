import { Block, BlockOptions, FaceType } from './Block'
import { MaterialDesc } from './MaterialDesc'

export interface CrossBlockOptions extends BlockOptions {
    texture: string
}

export class CrossBlock extends Block {
    private desc: MaterialDesc

    constructor(options: CrossBlockOptions) {
        super({ solid: false, opaque: false, ...options })
        this.renderType = 'CROSS'
        this.desc = { key: options.texture, type: 'simple', texture: options.texture }
    }

    getMaterial(_face: FaceType): MaterialDesc {
        return this.desc
    }
}