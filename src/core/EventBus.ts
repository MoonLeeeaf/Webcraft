import type { UiSoundName } from '@/config/assets'

type Handler<T = any> = (payload: T) => void

export class EventBus {
    private listeners = new Map<string, Set<Handler>>()

    on<T = any>(event: string, handler: Handler<T>) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, new Set())
        }
        this.listeners.get(event)!.add(handler)
    }

    off(event: string, handler: Handler) {
        const handlers = this.listeners.get(event)
        if (handlers) {
            handlers.delete(handler)
        }
    }

    emit<T = any>(event: string, payload?: T) {
        const handlers = this.listeners.get(event)
        if (handlers) {
            handlers.forEach(handler => handler(payload))
        }
    }
}

// 导出一个全局的 EventBus 单例
export const gameEvents = new EventBus()

// 定义我们所有的全局事件类型，方便查错
export interface GameEventMap {
    'spawn-falling-block': { id: number, x: number, y: number, z: number }
    'pause-game': void
    /** 界面音效请求：由 UI 层发出，main.ts 转给 SoundManager */
    'ui-sound': { name: UiSoundName }
    // 以后可以在这里继续加：
    // 'player-died': void
    // 'spawn-mob': { type: string, x: number, y: number, z: number }
}