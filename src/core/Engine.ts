import { TICK_MS, MAX_DT } from '@/config/constants'
import { EventBus } from './EventBus'

export class Engine {
    readonly events = new EventBus()
    private running = false
    private lastTime = 0
    private accumulator = 0

    /** 固定步长逻辑更新 */
    onTick: (dt: number) => void = () => { }
    /** 每帧渲染，alpha 是 [0,1) 的插值因子 */
    onRender: (alpha: number, frameDt: number) => void = () => { }

    start() {
        this.running = true
        this.lastTime = performance.now()
        this.accumulator = 0
        requestAnimationFrame(this.frame)
    }

    stop() { this.running = false }

    private frame = (now: number) => {
        if (!this.running) return

        let frameDt = now - this.lastTime
        this.lastTime = now
        if (frameDt > MAX_DT) frameDt = MAX_DT

        this.accumulator += frameDt

        // 固定 tick
        let ticked = 0
        while (this.accumulator >= TICK_MS && ticked < 5) {
            this.onTick(TICK_MS)
            this.accumulator -= TICK_MS
            ticked++
        }

        // 防止死循环（切标签页回来）
        if (ticked === 5) this.accumulator = 0

        const alpha = this.accumulator / TICK_MS
        this.onRender(alpha, frameDt)

        requestAnimationFrame(this.frame)
    }
}