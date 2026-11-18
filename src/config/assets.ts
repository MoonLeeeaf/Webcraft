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
export const BLOCK_TEXTURES = '/minecraft/textures/blocks'
export const GUI_TEXTURES = '/minecraft/textures/gui'
export const DIG_SOUNDS = '/minecraft/sounds/dig'
