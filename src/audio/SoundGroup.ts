/**
 * 方块材质音效组。对应 assets/minecraft/sounds/dig/<group><1-N>.ogg。
 * 命名沿用 Minecraft 1.12 的 SoundType 分组。
 */
export type DigSoundGroup = 'cloth' | 'grass' | 'gravel' | 'sand' | 'snow' | 'stone' | 'wood' | 'glass'

export const DIG_SOUND_GROUPS: readonly DigSoundGroup[] = [
    'cloth',
    'grass',
    'gravel',
    'sand',
    'snow',
    'stone',
    'wood',
    'glass',
]

/** 每组音效的变体数量（<group>1.ogg ~ <group><n>.ogg） */
export const DIG_SOUND_VARIANTS: Record<DigSoundGroup, number> = {
    cloth: 4,
    grass: 4,
    gravel: 4,
    sand: 4,
    snow: 4,
    stone: 4,
    wood: 4,
    glass: 3,
}
