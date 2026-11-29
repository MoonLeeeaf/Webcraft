import { DIG_SOUND_GROUPS, DIG_SOUND_GROUP_NAMES, DigSoundGroup } from './SoundGroup'
import {
    UI_SOUNDS, PLAYER_SOUNDS, BLOCK_SOUNDS,
    UiSoundName, OneShotSoundName, BlockSoundName,
} from '@/config/assets'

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
 * 浏览器要求 AudioContext 在用户手势之后才能出声，但创建和 decodeAudioData
 * 不需要手势。所以启动时就建好上下文并预加载，只把 resume 留到第一次
 * pointerdown / keydown / touchstart；否则第一次点菜单按钮会来不及解码而没有声音。
 *
 * 距离衰减：由外部注入"听者位置"（通常是摄像机），按 16 格线性衰减；
 * 暂时只做远近、不做左右声像。
 */
export class SoundManager {
    private ctx: AudioContext | null = null
    private master: GainNode | null = null
    private buffers = new Map<DigSoundGroup, AudioBuffer[]>()
    private oneShotBuffers = new Map<OneShotSoundName, AudioBuffer>()
    private readonly oneShotPaths = { ...UI_SOUNDS, ...PLAYER_SOUNDS, ...BLOCK_SOUNDS }
    private preloading: Promise<void> | null = null
    private lastVariant = new Map<DigSoundGroup, number>()
    private listenerProvider: (() => SoundPosition) | null = null

    constructor(private volume = 0.6) {
        this.createContext()
        this.startPreload()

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

    /** 播放一次方块放置的音效（放置音与破坏音可以属于不同组，例如玻璃） */
    public playBlockPlace(group: DigSoundGroup, position?: SoundPosition) {
        this.playDig(group, position)
    }

    /** 播放界面音效（菜单按钮等），不参与距离衰减 */
    public playUi(name: UiSoundName) {
        this.playOneShot(name)
    }

    public playBlockSound(name: BlockSoundName, position: SoundPosition) {
        const volume = this.attenuationAt(position)
        if (volume > 0) this.playOneShot(name, volume)
    }

    /**
     * 落地音效。原版口径（MCPE 0.11 `Mob::causeFallDamage` / Java 1.12）：
     * 伤害 = ceil(下落距离 - 跳跃提升 - 3)，只有 > 0 才出声；
     * 伤害 ≤ 4 用 fallsmall，否则随机选择一个 fallbig 变体，音量 0.75。
     */
    public playFall(distance: number) {
        const damage = Math.ceil(distance - 3)
        if (damage <= 0) return
        const sound = damage <= 4 ? 'fallSmall' : Math.random() < 0.5 ? 'fallBig' : 'fallBig2'
        this.playOneShot(sound, 0.75)
    }

    private playOneShot(name: OneShotSoundName, volume = 1) {
        const buffer = this.oneShotBuffers.get(name)
        const ctx = this.ctx
        if (!buffer || !ctx || ctx.state === 'closed') return
        if (ctx.state === 'suspended') void ctx.resume()

        const source = ctx.createBufferSource()
        source.buffer = buffer
        const gain = ctx.createGain()
        gain.gain.value = volume
        source.connect(gain)
        gain.connect(this.master!)
        source.start()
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
        // 不需要其实
        // source.playbackRate.value = 0.9 + Math.random() * 0.2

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

    /** 首次用户手势时恢复上下文（如果启动时创建失败，在这里重试） */
    private unlock() {
        if (!this.createContext()) return

        this.startPreload()
        if (this.ctx!.state === 'suspended') void this.ctx!.resume()
    }

    /** 创建上下文与 master 增益；浏览器拒绝无手势创建时留到 unlock 再试 */
    private createContext(): AudioContext | null {
        if (this.ctx) return this.ctx

        try {
            this.ctx = new AudioContext()
        } catch (err) {
            console.warn('[sound] 无法创建 AudioContext，将在首次手势后重试', err)
            return null
        }

        this.master = this.ctx.createGain()
        this.master.gain.value = this.volume
        this.master.connect(this.ctx.destination)
        return this.ctx
    }

    private startPreload() {
        if (this.preloading || !this.ctx) return

        this.preloading = this.preload().catch((err) => {
            console.warn('[sound] 音效预加载失败', err)
        })
    }

    private async preload() {
        const oneShotNames = Object.keys(this.oneShotPaths) as OneShotSoundName[]
        await Promise.all([
            ...DIG_SOUND_GROUP_NAMES.map((group) => this.loadGroup(group)),
            ...oneShotNames.map((name) => this.loadOneShot(name)),
        ])
    }

    private async loadGroup(group: DigSoundGroup) {
        const { base, variants } = DIG_SOUND_GROUPS[group]
        const list: AudioBuffer[] = []
        for (let i = 1; i <= variants; i++) {
            const buffer = await this.loadBuffer(`${base}/${group}${i}.ogg`)
            if (buffer) list.push(buffer)
        }
        if (list.length > 0) this.buffers.set(group, list)
    }

    private async loadOneShot(name: OneShotSoundName) {
        const buffer = await this.loadBuffer(this.oneShotPaths[name])
        if (buffer) this.oneShotBuffers.set(name, buffer)
    }

    private async loadBuffer(url: string): Promise<AudioBuffer | null> {
        const ctx = this.ctx
        if (!ctx) return null

        try {
            const res = await fetch(url)
            if (!res.ok) return null
            return await ctx.decodeAudioData(await res.arrayBuffer())
        } catch (err) {
            console.warn(`[sound] 解码失败：${url}`, err)
            return null
        }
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
