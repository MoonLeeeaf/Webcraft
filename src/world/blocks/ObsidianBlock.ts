import { CubeBlock } from './CubeBlock'

/** 黑曜石：硬度 50，留给以后的生存挖掘计时 */
export class ObsidianBlock extends CubeBlock {
    constructor() {
        super({
            name: 'obsidian',
            sound: 'stone',
            hardness: 50,
            texTop: 'obsidian',
            texSide: 'obsidian',
            texBottom: 'obsidian',
        })
    }
}
