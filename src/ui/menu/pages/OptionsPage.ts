import { gameEvents } from '@/core/EventBus'
import { SettingsStore } from '@/settings/SettingsStore'
import { Slider } from '@/ui/widgets/Slider'
import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { ControlsPage } from './ControlsPage'
import { createButton, createTitle } from './helpers'

export class OptionsPage extends MenuPage {
    constructor(private stack: MenuPageStack) {
        super()
    }

    public build() {
        // 主菜单没有世界，原版会铺泥土背景；游戏中的选项页则保留世界
        if (!this.stack.inGame) {
            this.element.classList.add('menu-screen--options')
        }

        this.element.appendChild(createTitle('Options'))

        const volume = new Slider({
            width: 200,
            height: 20,
            unitSize: 2,
            value: SettingsStore.get('soundVolume'),
            label: (value) => `Sound: ${Math.round(value * 100)}%`,
            onChange: (value) => {
                void SettingsStore.set('soundVolume', value)
                gameEvents.emit('sound-volume', value)
            },
        })
        volume.element.style.marginBottom = '12px'
        this.element.appendChild(volume.element)

        this.element.appendChild(createButton('Video Settings...', () => {
            // 视频设置页后续再补
        }))

        this.element.appendChild(createButton('Controls...', () => {
            this.stack.push(new ControlsPage(this.stack))
        }))

        this.element.appendChild(createButton('Done', () => {
            this.stack.pop()
        }))
    }
}
