import { Block, BlockOptions, FaceType } from './Block'
import { MaterialDesc, MaterialExtras } from './MaterialDesc'

export interface CubeBlockOptions extends BlockOptions {
    texTop: string
    texSide: string
    texBottom: string
    /** 三面共用的附加材质选项（染色、透明、alphaTest 等） */
    material?: MaterialExtras
}

export class CubeBlock extends Block {
    private descs: Record<FaceType, MaterialDesc>

    constructor(options: CubeBlockOptions) {
        super(options)

        const extras = options.material ?? {}
        const make = (texture: string): MaterialDesc => {
            if (!texture) return { key: '', type: 'simple', texture: '' }
            // 染色的材质不能和原贴图共用 key，否则会互相覆盖
            const key = extras.color !== undefined ? `${texture}_tinted` : texture
            return { key, type: 'simple', texture, ...extras }
        }

        this.descs = {
            top: make(options.texTop),
            side: make(options.texSide),
            bottom: make(options.texBottom),
        }
    }

    getMaterial(face: FaceType): MaterialDesc {
        return this.descs[face]
    }
}
