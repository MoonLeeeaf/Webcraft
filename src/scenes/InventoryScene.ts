import { Scene } from '@/core/scene/Scene'
import type { SceneManager } from '@/core/scene/SceneManager'
import { CreativeInventory } from '@/ui/inventory/CreativeInventory'
import type { Hotbar } from '@/ui/hud/Hotbar'
import type { ItemIconCache } from '@/ui/hud/ItemIconCache'

export class InventoryScene extends Scene {
    readonly isOverlay = true
    private inventory?: CreativeInventory

    constructor(private scenes: SceneManager, private hotbar: Hotbar, private icons: ItemIconCache, private onChange: () => void) {
        super()
    }

    onEnter() {
        if (document.pointerLockElement) document.exitPointerLock()
        this.inventory = new CreativeInventory(this.hotbar, this.icons, () => this.scenes.pop(), this.onChange)
        this.inventory.mount()
    }

    onExit() {
        this.inventory?.dispose()
    }
}
