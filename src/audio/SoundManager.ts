import { DIG_SOUND_GROUPS, DIG_SOUND_VARIANTS, DigSoundGroup } from './SoundGroup'

/**
 * 应用级音效播放器（生命周期与页面一致，不随场景销毁）。
 *
 * 用 Web Audio 而不是 <audio>：破坏方块可能连续多次触发，
 * 需要低延迟和自由重叠播放。
 *
 * 浏览器要求 AudioContext 在用户手势里创建/恢复，所以真正初始化推迟到
 * 第一次 pointerdown / keydown / touchstart；同一个手势里顺带预加载音效。
 */
export class SoundManager {
    private ctx: AudioContext | null = null
    private master: GainNode | null = null
    private buffers = new Map<DigSoundGroup, AudioBuffer[]>()
    private preloading: Promise<void> | null = null
    private lastVariant = new Map<DigSoundGroup, number>()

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

    /** 播放一次方块被破坏的音效 */
    public playBlockBreak(group: DigSoundGroup) {
        this.playDig(group)
    }

    /** 播放一次方块放置的音效（原版 1.12 的 .place 事件与 .break 共用 dig/* 素材） */
    public playBlockPlace(group: DigSoundGroup) {
        this.playDig(group)
    }

    private playDig(group: DigSoundGroup) {
        const list = this.buffers.get(group)
        if (!list || list.length === 0) return

        const ctx = this.ctx
        if (!ctx || ctx.state === 'closed') return
        // 切后台回来时上下文可能又挂起，这里补一次恢复
        if (ctx.state === 'suspended') void ctx.resume()

        const source = ctx.createBufferSource()
        source.buffer = list[this.pickVariant(group, list.length)]
        // 轻微随机音高/音量，避免连续操作同一方块时听起来像机关枪
        source.playbackRate.value = 0.9 + Math.random() * 0.2

        const gain = ctx.createGain()
        gain.gain.value = 0.85 + Math.random() * 0.15

        source.connect(gain)
        gain.connect(this.master!)
        source.start()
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
            const url = `/sounds/dig/${group}${i}.ogg`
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
