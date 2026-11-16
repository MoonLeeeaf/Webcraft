import { Scene } from './Scene'

/**
 * 场景栈。
 *
 * - tick：只驱动栈顶场景。
 * - render：从最上方的非 overlay 场景开始，向上依次渲染。
 *   这样暂停覆盖层压上来时，游戏画面仍然可见。
 */
export class SceneManager {
    private stack: Scene[] = []

    get active(): Scene | undefined {
        return this.stack[this.stack.length - 1]
    }

    get depth(): number {
        return this.stack.length
    }

    push(scene: Scene): void {
        const before = this.active
        this.stack.push(scene)

        if (before && !before.isOverlay) before.onPause()

        scene.onEnter()
    }

    pop(): void {
        const scene = this.stack.pop()
        if (!scene) return

        scene.onExit()

        const next = this.stack[this.stack.length - 1]
        if (next) next.onResume()
    }

    /** 清空整个栈并载入新场景，不触发下层场景的 onResume。 */
    replaceAll(scene: Scene): void {
        while (this.stack.length > 0) {
            this.stack.pop()!.onExit()
        }
        this.stack.push(scene)
        scene.onEnter()
    }

    tick(dt: number): void {
        this.stack[this.stack.length - 1]?.tick(dt)
    }

    render(alpha: number, frameDt: number): void {
        const base = this.baseIndex()
        if (base < 0) return

        for (let i = base; i < this.stack.length; i++) {
            this.stack[i].render(alpha, frameDt)
        }
    }

    /** 最上方非 overlay 场景的下标 */
    private baseIndex(): number {
        for (let i = this.stack.length - 1; i >= 0; i--) {
            if (!this.stack[i].isOverlay) return i
        }
        return -1
    }
}
