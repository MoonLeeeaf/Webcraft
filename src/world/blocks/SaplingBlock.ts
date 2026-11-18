import { CrossBlock } from './CrossBlock'

/** 树苗族：十字模型，暂时不会长成树 */
export class SaplingBlock extends CrossBlock {
    constructor(name: string, texture: string) {
        super({
            name,
            sound: 'grass',
            hardness: 0,
            texture,
        })
    }
}
