/** 材质附加选项，由方块描述符传给渲染层 */
export interface MaterialExtras {
    /** 乘法染色（生物群系、有色玻璃等） */
    color?: number
    /** 低于该 alpha 的像素丢弃；十字植物、玻璃用 */
    alphaTest?: number
    /** 需要真正的半透明混合（染色玻璃、冰） */
    transparent?: boolean
    /** 是否写深度；默认跟随 transparent（半透明不写深度） */
    depthWrite?: boolean
    /** 双面渲染（十字植物的两个平面） */
    doubleSide?: boolean
}

export type MaterialDesc =
    | ({ key: string, type: 'simple', texture: string } & MaterialExtras)
    | { key: string, type: 'composite', base: string, overlay: string, color: number }
