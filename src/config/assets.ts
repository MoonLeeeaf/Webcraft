/**
 * 静态资源路径。
 *
 * 目录结构参照 Minecraft 1.12.2 资源包（见 minecraft-assets-1.12.2）：
 *   assets/minecraft/textures/blocks/...
 *   assets/minecraft/textures/gui/...
 *   assets/minecraft/sounds/dig/...
 *   assets/minecraft/font/...
 *
 * vite.config.ts 把 publicDir 指向仓库根目录的 assets/，
 * 因此开发服务器与构建产物的运行时 URL 形如 /minecraft/textures/...。
 */
const MINECRAFT_ASSETS = `${import.meta.env.BASE_URL}minecraft`
export const BLOCK_TEXTURES = `${MINECRAFT_ASSETS}/textures/blocks`
export const GUI_TEXTURES = `${MINECRAFT_ASSETS}/textures/gui`
/** 主菜单全景图的 6 个面（panorama_0-5.png） */
export const PANORAMA_TEXTURES = `${GUI_TEXTURES}/title/background`
export const SOUNDS = `${MINECRAFT_ASSETS}/sounds`
export const DIG_SOUNDS = `${SOUNDS}/dig`
export const RANDOM_SOUNDS = `${SOUNDS}/random`

/**
 * 界面音效，路径沿用 Java 资源包（`sounds/random/`）。
 * - click：菜单按钮
 * - pop：拾取物品（暂未接入）
 */
export const UI_SOUNDS = {
    click: `${RANDOM_SOUNDS}/click.ogg`,
    pop: `${RANDOM_SOUNDS}/pop.ogg`,
} as const

/**
 * 玩家音效，路径沿用 Java 资源包（`sounds/damage/`）。
 * 落地时按摔落高度选择轻落地或重落地音效。
 */
export const PLAYER_SOUNDS = {
    fallSmall: `${SOUNDS}/damage/fallsmall.ogg`,
    fallBig: `${SOUNDS}/damage/fallbig.ogg`,
    fallBig2: `${SOUNDS}/damage/fallbig2.ogg`,
} as const

export const BLOCK_SOUNDS = {
    doorOpen: `${SOUNDS}/block/wooden_door/open.ogg`,
    doorClose: `${SOUNDS}/block/wooden_door/close.ogg`,
    trapdoorOpen: `${SOUNDS}/block/wooden_trapdoor/open1.ogg`,
    trapdoorClose: `${SOUNDS}/block/wooden_trapdoor/close1.ogg`,
    fenceGateOpen: `${SOUNDS}/block/fence_gate/open1.ogg`,
    fenceGateClose: `${SOUNDS}/block/fence_gate/close1.ogg`,
} as const

export type UiSoundName = keyof typeof UI_SOUNDS
export type PlayerSoundName = keyof typeof PLAYER_SOUNDS
export type BlockSoundName = keyof typeof BLOCK_SOUNDS
export type OneShotSoundName = UiSoundName | PlayerSoundName | BlockSoundName
