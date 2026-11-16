import { Player } from '@/player/Player'

export class DebugHud {
    private frames = 0
    private fpsTimer = 0
    private fps = 0

    constructor(
        private el: HTMLElement,
        private player: Player
    ) { }

    update(frameDt: number, tickCount: number) {
        this.frames++
        this.fpsTimer += frameDt
        if (this.fpsTimer >= 500) {
            this.fps = Math.round(this.frames * 1000 / this.fpsTimer)
            this.frames = 0
            this.fpsTimer = 0
        }
        this.el.textContent =
            `FPS: ${this.fps}\nTick: ${tickCount}\n` +
            `XYZ: ${this.player.position.x.toFixed(2)} ${this.player.position.y.toFixed(2)} ${this.player.position.z.toFixed(2)}`
    }

    dispose() {
        this.el.remove()
    }
}
