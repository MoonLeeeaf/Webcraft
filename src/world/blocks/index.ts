import { registry } from '../BlockRegistry'
import { AirBlock } from './AirBlock'
import { StoneBlock } from './StoneBlock'
import { DirtBlock } from './DirtBlock'
import { SandBlock } from './SandBlock'
import { GrassBlock } from './GrassBlock'
import { BedrockBlock } from './BedrockBlock'
import { ShortGrassBlock } from './ShortGrassBlock'
import { TallGrassLowerBlock } from './TallGrassLowerBlock'
import { TallGrassUpperBlock } from './TallGrassUpperBlock'
import { CobblestoneBlock } from './CobblestoneBlock'
import { GraniteBlock } from './GraniteBlock'
import { DioriteBlock } from './DioriteBlock'
import { AndesiteBlock } from './AndesiteBlock'
import { MossyCobblestoneBlock } from './MossyCobblestoneBlock'
import { StoneBricksBlock } from './StoneBricksBlock'
import { MossyStoneBricksBlock } from './MossyStoneBricksBlock'
import { CrackedStoneBricksBlock } from './CrackedStoneBricksBlock'
import { ChiseledStoneBricksBlock } from './ChiseledStoneBricksBlock'
import { BricksBlock } from './BricksBlock'
import { ClayBlock } from './ClayBlock'
import { ObsidianBlock } from './ObsidianBlock'
import { GravelBlock } from './GravelBlock'
import { RedSandBlock } from './RedSandBlock'
import { SandstoneBlock } from './SandstoneBlock'
import { SnowBlock } from './SnowBlock'
import { IceBlock } from './IceBlock'
import { PackedIceBlock } from './PackedIceBlock'
import { PodzolBlock } from './PodzolBlock'
import { BookshelfBlock } from './BookshelfBlock'
import { HayBlock } from './HayBlock'
import { OreBlock } from './OreBlock'
import { MineralBlock } from './MineralBlock'
import { PlanksBlock } from './PlanksBlock'
import { LogBlock } from './LogBlock'
import { LeavesBlock } from './LeavesBlock'
import { WoolBlock } from './WoolBlock'
import { GlassBlock } from './GlassBlock'
import { FlowerBlock } from './FlowerBlock'
import { SaplingBlock } from './SaplingBlock'
import { SunflowerLowerBlock } from './SunflowerLowerBlock'
import { SunflowerUpperBlock } from './SunflowerUpperBlock'
import { LilacLowerBlock } from './LilacLowerBlock'
import { LilacUpperBlock } from './LilacUpperBlock'
import { RoseBushLowerBlock } from './RoseBushLowerBlock'
import { RoseBushUpperBlock } from './RoseBushUpperBlock'
import { PeonyLowerBlock } from './PeonyLowerBlock'
import { PeonyUpperBlock } from './PeonyUpperBlock'
import { TallFernLowerBlock } from './TallFernLowerBlock'
import { TallFernUpperBlock } from './TallFernUpperBlock'
import { BrownMushroomBlock } from './BrownMushroomBlock'
import { RedMushroomBlock } from './RedMushroomBlock'
import { FernBlock } from './FernBlock'
import { DeadBushBlock } from './DeadBushBlock'
import { CubeBlock } from './CubeBlock'
import { OakDoorBlock } from './OakDoorBlock'
import { OakTrapdoorBlock } from './OakTrapdoorBlock'
import { SlabBlock } from './SlabBlock'
import { StairBlock } from './StairBlock'
import { TorchBlock } from './TorchBlock'
import { OakFenceBlock } from './OakFenceBlock'
import { OakFenceGateBlock } from './OakFenceGateBlock'
import { GlassPaneBlock } from './GlassPaneBlock'
import { WaterBlock } from './WaterBlock'
import { LavaBlock } from './LavaBlock'

// ==========================================
// 基础 / 地形
// 方块 ID 由命名空间和名称决定，注册顺序不影响 ID。
// ==========================================

export const AIR = registry.register(new AirBlock())
export const STONE = registry.register(new StoneBlock())
export const DIRT = registry.register(new DirtBlock())
export const SAND = registry.register(new SandBlock())
export const GRASS_BLOCK = registry.register(new GrassBlock())
export const SHORT_GRASS = registry.register(new ShortGrassBlock())
export const TALL_GRASS_LOWER = registry.register(new TallGrassLowerBlock())
export const TALL_GRASS_UPPER = registry.register(new TallGrassUpperBlock())
export const BEDROCK = registry.register(new BedrockBlock())

// ==========================================
// 石质建材
// ==========================================

export const COBBLESTONE = registry.register(new CobblestoneBlock())
export const GRANITE = registry.register(new GraniteBlock())
export const DIORITE = registry.register(new DioriteBlock())
export const ANDESITE = registry.register(new AndesiteBlock())
export const MOSSY_COBBLESTONE = registry.register(new MossyCobblestoneBlock())
export const STONE_BRICKS = registry.register(new StoneBricksBlock())
export const MOSSY_STONE_BRICKS = registry.register(new MossyStoneBricksBlock())
export const CRACKED_STONE_BRICKS = registry.register(new CrackedStoneBricksBlock())
export const CHISELED_STONE_BRICKS = registry.register(new ChiseledStoneBricksBlock())
export const BRICKS = registry.register(new BricksBlock())
export const CLAY = registry.register(new ClayBlock())
export const OBSIDIAN = registry.register(new ObsidianBlock())
export const GRAVEL = registry.register(new GravelBlock())
export const RED_SAND = registry.register(new RedSandBlock())

export const SANDSTONE = registry.register(new SandstoneBlock('sandstone', 'sandstone_normal'))
export const CHISELED_SANDSTONE = registry.register(new SandstoneBlock('chiseled_sandstone', 'sandstone_carved'))
export const SMOOTH_SANDSTONE = registry.register(new SandstoneBlock('smooth_sandstone', 'sandstone_smooth'))
export const RED_SANDSTONE = registry.register(new SandstoneBlock(
    'red_sandstone', 'red_sandstone_normal', 'red_sandstone_top', 'red_sandstone_bottom'
))
export const CHISELED_RED_SANDSTONE = registry.register(new SandstoneBlock(
    'chiseled_red_sandstone', 'red_sandstone_carved', 'red_sandstone_top', 'red_sandstone_bottom'
))
export const SMOOTH_RED_SANDSTONE = registry.register(new SandstoneBlock(
    'smooth_red_sandstone', 'red_sandstone_smooth', 'red_sandstone_top', 'red_sandstone_bottom'
))

export const SNOW_BLOCK = registry.register(new SnowBlock())
export const ICE = registry.register(new IceBlock())
export const PACKED_ICE = registry.register(new PackedIceBlock())
export const PODZOL = registry.register(new PodzolBlock())
export const BOOKSHELF = registry.register(new BookshelfBlock())
export const HAY_BLOCK = registry.register(new HayBlock())

// ==========================================
// 矿石与矿物块
// ==========================================

export const COAL_ORE = registry.register(new OreBlock('coal_ore', 'coal_ore'))
export const IRON_ORE = registry.register(new OreBlock('iron_ore', 'iron_ore'))
export const GOLD_ORE = registry.register(new OreBlock('gold_ore', 'gold_ore'))
export const DIAMOND_ORE = registry.register(new OreBlock('diamond_ore', 'diamond_ore'))
export const REDSTONE_ORE = registry.register(new OreBlock('redstone_ore', 'redstone_ore'))
export const LAPIS_ORE = registry.register(new OreBlock('lapis_ore', 'lapis_ore'))
export const EMERALD_ORE = registry.register(new OreBlock('emerald_ore', 'emerald_ore'))

export const COAL_BLOCK = registry.register(new MineralBlock('coal_block', 'coal_block'))
export const IRON_BLOCK = registry.register(new MineralBlock('iron_block', 'iron_block'))
export const GOLD_BLOCK = registry.register(new MineralBlock('gold_block', 'gold_block'))
export const DIAMOND_BLOCK = registry.register(new MineralBlock('diamond_block', 'diamond_block'))
export const REDSTONE_BLOCK = registry.register(new MineralBlock('redstone_block', 'redstone_block'))
export const LAPIS_BLOCK = registry.register(new MineralBlock('lapis_block', 'lapis_block'))
export const EMERALD_BLOCK = registry.register(new MineralBlock('emerald_block', 'emerald_block'))

// ==========================================
// 木材：木板 / 原木 / 树叶
// ==========================================

export const PLANKS_OAK = registry.register(new PlanksBlock('planks_oak', 'planks_oak'))
export const PLANKS_SPRUCE = registry.register(new PlanksBlock('planks_spruce', 'planks_spruce'))
export const PLANKS_BIRCH = registry.register(new PlanksBlock('planks_birch', 'planks_birch'))
export const PLANKS_JUNGLE = registry.register(new PlanksBlock('planks_jungle', 'planks_jungle'))
export const PLANKS_ACACIA = registry.register(new PlanksBlock('planks_acacia', 'planks_acacia'))
export const PLANKS_DARK_OAK = registry.register(new PlanksBlock('planks_dark_oak', 'planks_big_oak'))

export const LOG_OAK = registry.register(new LogBlock('log_oak', 'log_oak', 'log_oak_top'))
export const LOG_SPRUCE = registry.register(new LogBlock('log_spruce', 'log_spruce', 'log_spruce_top'))
export const LOG_BIRCH = registry.register(new LogBlock('log_birch', 'log_birch', 'log_birch_top'))
export const LOG_JUNGLE = registry.register(new LogBlock('log_jungle', 'log_jungle', 'log_jungle_top'))
export const LOG_ACACIA = registry.register(new LogBlock('log_acacia', 'log_acacia', 'log_acacia_top'))
export const LOG_DARK_OAK = registry.register(new LogBlock('log_dark_oak', 'log_big_oak', 'log_big_oak_top'))

export const LEAVES_OAK = registry.register(new LeavesBlock('leaves_oak', 'leaves_oak'))
export const LEAVES_SPRUCE = registry.register(new LeavesBlock('leaves_spruce', 'leaves_spruce'))
export const LEAVES_BIRCH = registry.register(new LeavesBlock('leaves_birch', 'leaves_birch'))
export const LEAVES_JUNGLE = registry.register(new LeavesBlock('leaves_jungle', 'leaves_jungle'))
export const LEAVES_ACACIA = registry.register(new LeavesBlock('leaves_acacia', 'leaves_acacia'))
export const LEAVES_DARK_OAK = registry.register(new LeavesBlock('leaves_dark_oak', 'leaves_big_oak'))

// ==========================================
// 羊毛与玻璃（同名变体走基类）
// ==========================================

export const WOOL_WHITE = registry.register(new WoolBlock('wool_white', 'wool_colored_white'))
export const WOOL_ORANGE = registry.register(new WoolBlock('wool_orange', 'wool_colored_orange'))
export const WOOL_MAGENTA = registry.register(new WoolBlock('wool_magenta', 'wool_colored_magenta'))
export const WOOL_LIGHT_BLUE = registry.register(new WoolBlock('wool_light_blue', 'wool_colored_light_blue'))
export const WOOL_YELLOW = registry.register(new WoolBlock('wool_yellow', 'wool_colored_yellow'))
export const WOOL_LIME = registry.register(new WoolBlock('wool_lime', 'wool_colored_lime'))
export const WOOL_PINK = registry.register(new WoolBlock('wool_pink', 'wool_colored_pink'))
export const WOOL_GRAY = registry.register(new WoolBlock('wool_gray', 'wool_colored_gray'))
export const WOOL_SILVER = registry.register(new WoolBlock('wool_silver', 'wool_colored_silver'))
export const WOOL_CYAN = registry.register(new WoolBlock('wool_cyan', 'wool_colored_cyan'))
export const WOOL_PURPLE = registry.register(new WoolBlock('wool_purple', 'wool_colored_purple'))
export const WOOL_BLUE = registry.register(new WoolBlock('wool_blue', 'wool_colored_blue'))
export const WOOL_BROWN = registry.register(new WoolBlock('wool_brown', 'wool_colored_brown'))
export const WOOL_GREEN = registry.register(new WoolBlock('wool_green', 'wool_colored_green'))
export const WOOL_RED = registry.register(new WoolBlock('wool_red', 'wool_colored_red'))
export const WOOL_BLACK = registry.register(new WoolBlock('wool_black', 'wool_colored_black'))

export const GLASS = registry.register(new GlassBlock('glass', 'glass'))
export const GLASS_WHITE = registry.register(new GlassBlock('glass_white', 'glass_white'))
export const GLASS_ORANGE = registry.register(new GlassBlock('glass_orange', 'glass_orange'))
export const GLASS_MAGENTA = registry.register(new GlassBlock('glass_magenta', 'glass_magenta'))
export const GLASS_LIGHT_BLUE = registry.register(new GlassBlock('glass_light_blue', 'glass_light_blue'))
export const GLASS_YELLOW = registry.register(new GlassBlock('glass_yellow', 'glass_yellow'))
export const GLASS_LIME = registry.register(new GlassBlock('glass_lime', 'glass_lime'))
export const GLASS_PINK = registry.register(new GlassBlock('glass_pink', 'glass_pink'))
export const GLASS_GRAY = registry.register(new GlassBlock('glass_gray', 'glass_gray'))
export const GLASS_SILVER = registry.register(new GlassBlock('glass_silver', 'glass_silver'))
export const GLASS_CYAN = registry.register(new GlassBlock('glass_cyan', 'glass_cyan'))
export const GLASS_PURPLE = registry.register(new GlassBlock('glass_purple', 'glass_purple'))
export const GLASS_BLUE = registry.register(new GlassBlock('glass_blue', 'glass_blue'))
export const GLASS_BROWN = registry.register(new GlassBlock('glass_brown', 'glass_brown'))
export const GLASS_GREEN = registry.register(new GlassBlock('glass_green', 'glass_green'))
export const GLASS_RED = registry.register(new GlassBlock('glass_red', 'glass_red'))
export const GLASS_BLACK = registry.register(new GlassBlock('glass_black', 'glass_black'))

// ==========================================
// 花、树苗、蘑菇、蕨
// ==========================================

export const FLOWER_DANDELION = registry.register(new FlowerBlock('flower_dandelion', 'flower_dandelion'))
export const FLOWER_POPPY = registry.register(new FlowerBlock('flower_poppy', 'flower_rose'))
export const FLOWER_BLUE_ORCHID = registry.register(new FlowerBlock('flower_blue_orchid', 'flower_blue_orchid'))
export const FLOWER_ALLIUM = registry.register(new FlowerBlock('flower_allium', 'flower_allium'))
export const FLOWER_AZURE_BLUET = registry.register(new FlowerBlock('flower_azure_bluet', 'flower_houstonia'))
export const FLOWER_OXEYE_DAISY = registry.register(new FlowerBlock('flower_oxeye_daisy', 'flower_oxeye_daisy'))
export const FLOWER_RED_TULIP = registry.register(new FlowerBlock('flower_red_tulip', 'flower_tulip_red'))
export const FLOWER_ORANGE_TULIP = registry.register(new FlowerBlock('flower_orange_tulip', 'flower_tulip_orange'))
export const FLOWER_WHITE_TULIP = registry.register(new FlowerBlock('flower_white_tulip', 'flower_tulip_white'))
export const FLOWER_PINK_TULIP = registry.register(new FlowerBlock('flower_pink_tulip', 'flower_tulip_pink'))

export const SAPLING_OAK = registry.register(new SaplingBlock('sapling_oak', 'sapling_oak'))
export const SAPLING_SPRUCE = registry.register(new SaplingBlock('sapling_spruce', 'sapling_spruce'))
export const SAPLING_BIRCH = registry.register(new SaplingBlock('sapling_birch', 'sapling_birch'))
export const SAPLING_JUNGLE = registry.register(new SaplingBlock('sapling_jungle', 'sapling_jungle'))
export const SAPLING_ACACIA = registry.register(new SaplingBlock('sapling_acacia', 'sapling_acacia'))
export const SAPLING_DARK_OAK = registry.register(new SaplingBlock('sapling_dark_oak', 'sapling_roofed_oak'))

export const SUNFLOWER_LOWER = registry.register(new SunflowerLowerBlock())
export const SUNFLOWER_UPPER = registry.register(new SunflowerUpperBlock())
export const LILAC_LOWER = registry.register(new LilacLowerBlock())
export const LILAC_UPPER = registry.register(new LilacUpperBlock())
export const ROSE_BUSH_LOWER = registry.register(new RoseBushLowerBlock())
export const ROSE_BUSH_UPPER = registry.register(new RoseBushUpperBlock())
export const PEONY_LOWER = registry.register(new PeonyLowerBlock())
export const PEONY_UPPER = registry.register(new PeonyUpperBlock())
export const TALL_FERN_LOWER = registry.register(new TallFernLowerBlock())
export const TALL_FERN_UPPER = registry.register(new TallFernUpperBlock())

export const BROWN_MUSHROOM = registry.register(new BrownMushroomBlock())
export const RED_MUSHROOM = registry.register(new RedMushroomBlock())
export const FERN = registry.register(new FernBlock())
export const DEAD_BUSH = registry.register(new DeadBushBlock())
export const OAK_DOOR = registry.register(new OakDoorBlock())
export const OAK_TRAPDOOR = registry.register(new OakTrapdoorBlock())
export const STONE_SLAB = registry.register(new SlabBlock({
    name: 'stone_slab', texTop: 'stone_slab_top', texSide: 'stone_slab_side', texBottom: 'stone_slab_top', hardness: 2,
}))
export const OAK_SLAB = registry.register(new SlabBlock({
    name: 'oak_slab', texTop: 'planks_oak', texSide: 'planks_oak', texBottom: 'planks_oak', sound: 'wood', hardness: 2,
}))
export const OAK_STAIRS = registry.register(new StairBlock({
    name: 'oak_stairs', texTop: 'planks_oak', texSide: 'planks_oak', texBottom: 'planks_oak', sound: 'wood', hardness: 2,
}))
export const TORCH = registry.register(new TorchBlock())
export const OAK_FENCE = registry.register(new OakFenceBlock())
export const OAK_FENCE_GATE = registry.register(new OakFenceGateBlock())
export const GLASS_PANE = registry.register(new GlassPaneBlock())
export const WATER = registry.register(new WaterBlock())
export const LAVA = registry.register(new LavaBlock())
export const GLOWSTONE = registry.register(new CubeBlock({
    name: 'glowstone', texTop: 'glowstone', texSide: 'glowstone', texBottom: 'glowstone',
    sound: 'stone', breakSound: 'glass', hardness: 0.3, lightEmission: 15,
}))
