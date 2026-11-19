import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import type { WorldOptions } from '@/world/WorldOptions'
import { CreateWorldPage } from './CreateWorldPage'
import { createButton, createTitle } from './helpers'

/**
 * 暂时用固定列表代替世界列表。
 * TODO: 存档支持多槽位后改成读取 SaveManager 里的真实世界。
 * 列表为空时（例如清空这张表），单人游戏会直接进入创建页。
 */
export const TEMP_WORLDS = ['World 1', 'World 2', 'World 3']

/** 单人游戏的入口：有世界就进选择页，没有世界直接去创建页。 */
export function openWorldSelect(
    stack: MenuPageStack,
    onPlay: (options?: WorldOptions) => void
): void {
    stack.push(TEMP_WORLDS.length === 0
        ? new CreateWorldPage(stack, onPlay)
        : new WorldSelectPage(stack, onPlay))
}

export class WorldSelectPage extends MenuPage {
    constructor(
        private stack: MenuPageStack,
        private onPlay: (options?: WorldOptions) => void
    ) {
        super()
    }

    public build() {
        this.element.appendChild(createTitle('Select World'))

        // 占位世界：点击后沿用现有存档逻辑（有存档读存档，没有就新建）
        for (const name of TEMP_WORLDS) {
            this.element.appendChild(createButton(name, () => this.onPlay()))
        }

        this.element.appendChild(createButton('Create New World', () => {
            this.stack.push(new CreateWorldPage(this.stack, this.onPlay))
        }))

        this.element.appendChild(createButton('Cancel', () => {
            this.stack.pop()
        }))
    }
}
