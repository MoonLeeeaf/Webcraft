/**
 * 应用级场景。Scene 代表一个完整的状态（主菜单 / 游戏），不是 UI 页面。
 * 场景内的菜单页请使用 MenuPageStack，常驻叠加 UI 请使用 HudLayer。
 */
export abstract class Scene {
    /** 覆盖层场景（如暂停菜单）不会暂停自己的 tick，下层场景停止 tick 但继续渲染 */
    readonly isOverlay: boolean = false

    /** 场景被放入栈顶时调用。负责创建自己的全部资源。 */
    onEnter(): void { }

    /** 场景离开栈时调用。必须释放 onEnter 中创建的资源。 */
    onExit(): void { }

    /** 有覆盖层场景压在自己上面时调用。 */
    onPause(): void { }

    /** 上方的覆盖层场景被弹出时调用。 */
    onResume(): void { }

    /** 固定步长逻辑更新，dt 单位为毫秒。 */
    tick(_dt: number): void { }

    render(_alpha: number, _frameDt: number): void { }
}
