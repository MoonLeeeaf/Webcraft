import { CubeBlock } from './CubeBlock'

/** 基岩：硬度 -1，数据上不可破坏 */
export class BedrockBlock extends CubeBlock {
    constructor() {
        super({
            name: 'bedrock',
            hardness: -1,
            texTop: 'bedrock',
            texSide: 'bedrock',
            texBottom: 'bedrock',
        })
    }
}
