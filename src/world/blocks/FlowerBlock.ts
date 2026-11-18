import { CrossBlock } from './CrossBlock'

/**
 * 单格花族：蒲公英、虞美人、郁金香等，全部是十字模型、瞬间破坏。
 * 不染色（染色只给草和蕨这类绿色植物）。
 */
export class FlowerBlock extends CrossBlock {
    constructor(name: string, texture: string) {
        super({
            name,
            sound: 'grass',
            hardness: 0,
            texture,
        })
    }
}
