import { registry } from '../BlockRegistry'
import { CrossBlock } from './CrossBlock'
import { CubeBlock } from './CubeBlock'
import { FallingBlock } from './FallingBlock'
import { GrassBlock } from './GrassBlock'
import { TallGrassLowerBlock, TallGrassUpperBlock } from './TallGrass'

export const AIR = registry.register(new CubeBlock({
    name: 'air',
    opaque: false,
    solid: false,
    hardness: 0,
    texTop: '',
    texSide: '',
    texBottom: ''
}))

export const STONE = registry.register(new CubeBlock({
    name: 'stone',
    hardness: 1.5,
    texTop: 'stone',
    texSide: 'stone',
    texBottom: 'stone'
}))

export const DIRT = registry.register(new CubeBlock({
    name: 'dirt',
    sound: 'gravel',
    hardness: 0.5,
    texTop: 'dirt',
    texSide: 'dirt',
    texBottom: 'dirt'
}))

export const SAND = registry.register(new FallingBlock({
    name: 'sand',
    sound: 'sand',
    hardness: 0.5,
    texTop: 'sand',
    texSide: 'sand',
    texBottom: 'sand'
}))

export const GRASS_BLOCK = registry.register(new GrassBlock())

// 1. 单格矮草
export const SHORT_GRASS = registry.register(new CrossBlock({
    name: 'short_grass',
    sound: 'grass',
    hardness: 0,
    texture: 'tallgrass'
}))

// 2. 双格高草（下半段）
export const TALL_GRASS_LOWER = registry.register(new TallGrassLowerBlock())

// 3. 双格高草（上半段）
export const TALL_GRASS_UPPER = registry.register(new TallGrassUpperBlock())

// 4. 基岩：世界底层，硬度 -1 表示玩家无法破坏
export const BEDROCK = registry.register(new CubeBlock({
    name: 'bedrock',
    hardness: -1,
    texTop: 'bedrock',
    texSide: 'bedrock',
    texBottom: 'bedrock'
}))
