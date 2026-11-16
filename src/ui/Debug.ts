import { Player } from "@/player/Player"

export class DebugHud {
    private el: HTMLElement
    private player?: Player
    private frames = 0
    private fpsTimer = 0
    private fps = 0

    constructor(el: HTMLElement) {
        this.el = el
    }

    setPlayer(player: Player) {
        this.player = player
    }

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
            `XYZ: ${this.player?.position.x.toFixed(2)} ${this.player?.position.y.toFixed(2)} ${this.player?.position.z.toFixed(2)}`  // 玩家坐标，后面接 Player
    }
}