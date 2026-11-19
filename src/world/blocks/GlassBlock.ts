import { CubeBlock } from './CubeBlock'

/**
 * 玻璃族：透明立方体。
 * 清玻璃与 16 色染色玻璃只差贴图，行为完全一致，因此共用这个基类。
 */
export class GlassBlock extends CubeBlock {
    constructor(name: string, texture: string) {
        super({
            name,
            // 放置玻璃是石头声（原版 block.glass.place → dig/stone1-4）
            sound: 'stone',
            // 破碎才是玻璃声（原版 block.glass.break → random/glass1-3）
            breakSound: 'glass',
            hardness: 0.3,
            opaque: false,
            texTop: texture,
            texSide: texture,
            texBottom: texture,
            // 染色玻璃的贴图带半透明像素，必须真正混合；
            // 同时丢弃全透明像素，避免整面都参与排序。
            material: {
                alphaTest: 0.1,
                transparent: true,
                depthWrite: false,
            },
        })
        // 相邻玻璃之间不出面，否则内部会出现一层层重叠的边框
        this.cullSame = true
    }
}
