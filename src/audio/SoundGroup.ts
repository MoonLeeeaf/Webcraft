import { DIG_SOUNDS, RANDOM_SOUNDS } from '@/config/assets'

/**
 * 方块材质音效组。
 * 命名沿用 Minecraft 1.12 的 SoundType 分组（cloth / grass / gravel / sand /
 * snow / stone / wood），玻璃破坏音在 Java 里单独放在 `random/glass1-3`。
 */
export type DigSoundGroup = 'cloth' | 'grass' | 'gravel' | 'sand' | 'snow' | 'stone' | 'wood' | 'glass'

export interface DigSoundGroupDef {
    /** 素材所在目录（相对 assets/minecraft/sounds） */
    base: string
    /** 变体数量：<group>1.ogg ~ <group><n>.ogg */
    variants: number
}

/**
 * 每个音效组的目录与变体数。
 * 注意 glass 是「破坏专用」，路径刻意对齐原版 `sounds/random/glass1-3.ogg`；
 * 放置玻璃走 stone（`dig/stone1-4.ogg`），见 GlassBlock。
 */
export const DIG_SOUND_GROUPS: Record<DigSoundGroup, DigSoundGroupDef> = {
    cloth: { base: DIG_SOUNDS, variants: 4 },
    grass: { base: DIG_SOUNDS, variants: 4 },
    gravel: { base: DIG_SOUNDS, variants: 4 },
    sand: { base: DIG_SOUNDS, variants: 4 },
    snow: { base: DIG_SOUNDS, variants: 4 },
    stone: { base: DIG_SOUNDS, variants: 4 },
    wood: { base: DIG_SOUNDS, variants: 4 },
    glass: { base: RANDOM_SOUNDS, variants: 3 },
}

/** 所有音效组名，预加载时按它遍历 */
export const DIG_SOUND_GROUP_NAMES = Object.keys(DIG_SOUND_GROUPS) as DigSoundGroup[]
