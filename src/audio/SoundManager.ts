import { DIG_SOUND_GROUPS, DIG_SOUND_VARIANTS, DigSoundGroup } from './SoundGroup'
import { DIG_SOUNDS } from '@/config/assets'

export interface SoundPosition {
    x: number
    y: number
    z: number
}

/** 能被听见的最大距离（格），原版方块音效也是 16 格线性衰减到 0 */
const MAX_AUDIBLE_DISTANCE = 16

/**
 * 应用级音效播放器（生命周期与页面一致，不随场景销毁）。
 *
 * 用 Web Audio 而不是 <audio>：破坏方块可能连续多次触发，
 * 需要低延迟和自由重叠播放。
 *
 * 浏览器要求 AudioContext 在用户手势里创建/恢复，所以真正初始化推迟到
 * 第一次 pointerdown / keydown / touchstart；同一个手势里顺带预加载音效。
 *
 * 距离衰减：由外部注入"听者位置"（通常是摄像机），按 16 格线性衰减；
 * 暂时只做远近、不做左右声像。
 */
export class SoundManager {
    private ctx: AudioContext | null = null
    private master: GainNode | null = null
    private buffers = new Map<DigSoundGroup, AudioBuffer[]>()
    private preloading: Promise<void> | null = null
    private lastVariant = new Map<DigSoundGroup, number>()
    private listenerProvider: (() => SoundPosition) | null = null

    constructor(private volume = 0.6) {
        const unlock = () => this.unlock()
        window.addEventListener('pointerdown', unlock, { passive: true })
        window.addEventListener('keydown', unlock)
        window.addEventListener('touchstart', unlock, { passive: true })
    }

    public get ready(): boolean {
        return this.buffers.size > 0
    }

    public setVolume(volume: number) {
        this.volume = Math.max(0, Math.min(1, volume))
        if (this.master) this.master.gain.value = this.volume
    }

    /** 注入听者位置（摄像机），用于计算距离衰减；不设置则所有声音按满音量播放 */
    public setListenerProvider(provider: () => SoundPosition) {
        this.listenerProvider = provider
    }

    /** 播放一次方块被破坏的音效 */
    public playBlockBreak(group: DigSoundGroup, position?: SoundPosition) {
        this.playDig(group, position)
    }

    /** 播放一次方块放置的音效（原版 1.12 的 .place 事件与 .break 共用 dig/* 素材） */
    public playBlockPlace(group: DigSoundGroup, position?: SoundPosition) {
        this.playDig(group, position)
    }

    private playDig(group: DigSoundGroup, position?: SoundPosition) {
        const list = this.buffers.get(group)
        if (!list || list.length === 0) return

        const ctx = this.ctx
        if (!ctx || ctx.state === 'closed') return
        // 切后台回来时上下文可能又挂起，这里补一次恢复
        if (ctx.state === 'suspended') void ctx.resume()

        const distanceGain = this.attenuationAt(position)
        if (distanceGain <= 0.02) return

        const source = ctx.createBufferSource()
        source.buffer = list[this.pickVariant(group, list.length)]
        // 轻微随机音高/音量，避免连续操作同一方块时听起来像机关枪
        source.playbackRate.value = 0.9 + Math.random() * 0.2

        const gain = ctx.createGain()
        gain.gain.value = distanceGain * (0.85 + Math.random() * 0.15)

        source.connect(gain)
        gain.connect(this.master!)
        source.start()
    }

    /** 16 格内线性衰减；没有位置信息或听者时按满音量 */
    private attenuationAt(position?: SoundPosition): number {
        if (!position || !this.listenerProvider) return 1

        const listener = this.listenerProvider()
        const dx = position.x - listener.x
        const dy = position.y - listener.y
        const dz = position.z - listener.z
        const distance = Math.sqrt(dx * dx + dy * dy + dz * dz)

        return Math.max(0, 1 - distance / MAX_AUDIBLE_DISTANCE)
    }

    /** 首次用户手势时初始化上下文并预加载 */
    private unlock() {
        if (!this.ctx) {
            this.ctx = new AudioContext()
            this.master = this.ctx.createGain()
            this.master.gain.value = this.volume
            this.master.connect(this.ctx.destination)
        }
        if (this.ctx.state === 'suspended') void this.ctx.resume()

        if (!this.preloading) {
            this.preloading = this.preload().catch((err) => {
                console.warn('[sound] 音效预加载失败', err)
            })
        }
    }

    private async preload() {
        await Promise.all(DIG_SOUND_GROUPS.map((group) => this.loadGroup(group)))
    }

    private async loadGroup(group: DigSoundGroup) {
        const ctx = this.ctx
        if (!ctx) return

        const list: AudioBuffer[] = []
        for (let i = 1; i <= DIG_SOUND_VARIANTS; i++) {
            const url = `${DIG_SOUNDS}/${group}${i}.ogg`
            try {
                const res = await fetch(url)
                if (!res.ok) continue
                list.push(await ctx.decodeAudioData(await res.arrayBuffer()))
            } catch (err) {
                console.warn(`[sound] 解码失败：${url}`, err)
            }
        }
        if (list.length > 0) this.buffers.set(group, list)
    }

    /** 随机取一个变体，并尽量不和上一次重复 */
    private pickVariant(group: DigSoundGroup, count: number): number {
        const last = this.lastVariant.get(group)
        let index = Math.floor(Math.random() * count)
        if (count > 1 && index === last) {
            index = (index + 1 + Math.floor(Math.random() * (count - 1))) % count
        }
        this.lastVariant.set(group, index)
        return index
    }
}
