/**
 * 方块材质音效组。对应 assets/minecraft/sounds/dig/<group><1-4>.ogg。
 * 命名沿用 Minecraft 1.12 的 SoundType 分组。
 */
export type DigSoundGroup = 'cloth' | 'grass' | 'gravel' | 'sand' | 'snow' | 'stone' | 'wood'

export const DIG_SOUND_GROUPS: readonly DigSoundGroup[] = [
    'cloth',
    'grass',
    'gravel',
    'sand',
    'snow',
    'stone',
    'wood',
]

/** 每组音效的变体数量（<group>1.ogg ~ <group>4.ogg） */
export const DIG_SOUND_VARIANTS = 4
