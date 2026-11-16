import { Block, BlockOptions, FaceType } from './Block'
import { MaterialDesc } from './MaterialDesc'

export interface CubeBlockOptions extends BlockOptions {
    texTop: string
    texSide: string
    texBottom: string
}

export class CubeBlock extends Block {
    private descs: Record<FaceType, MaterialDesc>

    constructor(options: CubeBlockOptions) {
        super(options)
        this.descs = {
            top:    { key: options.texTop,    type: 'simple', texture: options.texTop },
            side:   { key: options.texSide,   type: 'simple', texture: options.texSide },
            bottom: { key: options.texBottom, type: 'simple', texture: options.texBottom },
        }
    }

    getMaterial(face: FaceType): MaterialDesc {
        return this.descs[face]
    }
}