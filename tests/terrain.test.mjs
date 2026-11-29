import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
after(() => vite.close())
const load = path => vite.ssrLoadModule(`/src/world/${path}.ts`)

test('MCPE 0.11.1 seeds: default, decimal prefix and unsigned UTF-8 bytes', async () => {
    const { parseSeed } = await load('seed')
    const examples = [
        ['', 42], ['a', 42], ['7', 42], [' 7 ', 7], [' \r\n', 42],
        ['123abc', 123], [' -012rest ', -12], ['0x10', 0],
        ['-2147483648', -2147483648], ['2147483647', 2147483647], ['4294967297', 1],
        ['abc', 96354], ['你好', -1882950762], ['种子', -1817946597], ['🌱', 7307156],
    ]
    for (const [text, expected] of examples) assert.equal(parseSeed(text, 42), expected, JSON.stringify(text))
})

test('terrain sections are identical after cache eviction and in reverse load order', async () => {
    const { McpeTerrainGenerator } = await load('generator/McpeTerrainGenerator')
    const { Chunk } = await load('Chunk')
    const fill = (generator, coords) => {
        const section = new Chunk(...coords)
        generator.fillChunk(section)
        return section.data
    }
    const sections = [[-1, 3, -1], [0, 3, -1], [-1, 4, -1], [0, 4, -1]]
    const generator = new McpeTerrainGenerator(-123)
    const reference = sections.map(coords => fill(generator, coords))
    // More than 8192 block columns and 2048 lattice entries, disjoint from the reference.
    for (let i = 0; i < 100; i++) fill(generator, [10 + i, 3, 10 + i])
    const fresh = new McpeTerrainGenerator(-123)
    for (let i = sections.length - 1; i >= 0; i--) {
        assert.deepEqual(fill(generator, sections[i]), reference[i])
        assert.deepEqual(fill(fresh, sections[i]), reference[i])
    }
    assert.notDeepEqual(fill(new McpeTerrainGenerator(42), sections[0]), reference[0])
})

test('new world spawn has headroom and dry ground for representative seeds', async () => {
    const { McpeTerrainGenerator } = await load('generator/McpeTerrainGenerator')
    const { Chunk } = await load('Chunk')
    const { parseSeed } = await load('seed')
    const { AIR, WATER } = await vite.ssrLoadModule('/src/world/blocks/index.ts')
    for (const seed of [0, 42, -123, -2147483648, 2147483647, parseSeed('你好'), parseSeed('🌱')]) {
        const generator = new McpeTerrainGenerator(seed, 'mcpe-0.11-v2')
        const spawn = generator.findSpawn()
        const x = Math.floor(spawn.x), z = Math.floor(spawn.z)
        const at = y => {
            const section = new Chunk(Math.floor(x / 16), Math.floor(y / 16), Math.floor(z / 16))
            generator.fillChunk(section)
            return section.get(x & 15, y & 15, z & 15)
        }
        assert.equal(at(spawn.y), AIR, `feet: seed ${seed}`)
        assert.equal(at(spawn.y + 1), AIR, `head: seed ${seed}`)
        assert(![AIR, WATER].includes(at(spawn.y - 1)), `ground: seed ${seed}`)
    }
})

test('layered biomes stay stable at signed coordinates and v2 sections can load in either order', async () => {
    const { McpeBiomeSource, layerRandom } = await load('generator/McpeBiomeSource')
    const { McpeTerrainGenerator } = await load('generator/McpeTerrainGenerator')
    const { Chunk } = await load('Chunk')
    const next = layerRandom(-123, 2000)(-32, 74)
    assert.deepEqual([10, 2, 4, 1000].map(bound => next(bound)), [3, 0, 1, 100])
    const locations = [[0, 0], [-256, 256], [256, 256], [1024, 0], [0, -1024], [-511, 683]]
    for (const [seed, expected] of [[0, [4, 4, 1, 0, 4, 1]], [42, [3, 3, 3, 3, 4, 4]], [-2147483648, [4, 4, 1, 1, 24, 3]]]) {
        const source = new McpeBiomeSource(seed)
        assert.deepEqual(locations.map(([x, z]) => source.atBlock(x, z)), expected)
        assert.equal(source.atBlock(-1, -1), source.atGrid(-1, -1))
    }

    const coords = [[-1, 4, 0], [0, 4, 0], [-1, 5, 0], [0, 5, 0]]
    const fill = (gen, pos) => {
        const chunk = new Chunk(...pos)
        gen.fillChunk(chunk)
        return chunk.data
    }
    const first = new McpeTerrainGenerator(42, 'mcpe-0.11-v2')
    const second = new McpeTerrainGenerator(42, 'mcpe-0.11-v2')
    const forward = coords.map(pos => fill(first, pos))
    assert.deepEqual(forward, coords.slice().reverse().map(pos => fill(second, pos)).reverse())
    assert.notDeepEqual(forward, coords.map(pos => fill(new McpeTerrainGenerator(42, 'mcpe-0.11-v1'), pos)))
})

test('v3 rivers have a gravel bed and a continuous waterline at chunk boundaries', async () => {
    const { BIOME, McpeBiomeSource } = await load('generator/McpeBiomeSource')
    const { McpeTerrainGenerator } = await load('generator/McpeTerrainGenerator')
    const { Chunk } = await load('Chunk')
    const { AIR, GRAVEL, WATER } = await load('blocks/index')
    const biomes = new McpeBiomeSource(42, true)
    assert.equal(biomes.atBlock(228, -1020), BIOME.BEACH)
    assert.equal(biomes.atBlock(-496, 880), BIOME.STONE_BEACH)
    const oldBiomes = new McpeBiomeSource(42)
    const generator = new McpeTerrainGenerator(42, 'mcpe-0.11-v3')
    for (const x of [32, 31]) {
        const z = 140
        assert.equal(biomes.atBlock(x, z), BIOME.RIVER)
        assert.notEqual(oldBiomes.atBlock(x, z), BIOME.RIVER)
        const chunk = new Chunk(Math.floor(x / 16), 3, Math.floor(z / 16))
        generator.fillChunk(chunk)
        const at = y => chunk.get(x & 15, y & 15, z & 15)
        assert.equal(at(59), GRAVEL)
        for (let y = 60; y <= 62; y++) assert.equal(at(y), WATER)
        assert.equal(at(63), AIR)
    }
})

test('v4 caves for mimi cross section boundaries without cutting into water or changing old terrain', async () => {
    const { McpeTerrainGenerator } = await load('generator/McpeTerrainGenerator')
    const { Chunk } = await load('Chunk')
    const { AIR, BEDROCK, LAVA, WATER } = await load('blocks/index')
    const { parseSeed } = await load('seed')
    const seed = parseSeed('mimi')
    assert.equal(seed, 3351608)
    const create = version => new McpeTerrainGenerator(seed, version)
    const coords = [[-3, 1, 1], [-2, 1, 1], [-3, 0, -3], [-3, 2, -3]]
    const fill = (gen, pos) => {
        const chunk = new Chunk(...pos)
        gen.fillChunk(chunk)
        return chunk
    }
    const gen = create('mcpe-0.11-v4')
    const carved = coords.map(pos => fill(gen, pos))
    const reversed = create('mcpe-0.11-v4')
    assert.deepEqual(coords.slice().reverse().map(pos => fill(reversed, pos).data).reverse(), carved.map(chunk => chunk.data))
    const previous = create('mcpe-0.11-v3')
    const base = coords.map(pos => fill(previous, pos))
    assert.equal(carved[0].get(15, 11, 3), AIR)
    assert.equal(carved[1].get(0, 11, 3), AIR)
    assert.notEqual(base[0].get(15, 11, 3), AIR)
    assert.notEqual(base[1].get(0, 11, 3), AIR)
    assert.equal(carved[2].get(15, 4, 2), LAVA)
    assert.equal(base[3].get(15, 15, 0), WATER)
    for (const [i, chunk] of base.entries()) {
        for (let j = 0; j < chunk.data.length; j++) {
            if (chunk.data[j] === BEDROCK || chunk.data[j] === WATER) assert.equal(carved[i].data[j], chunk.data[j])
        }
    }
    const spawn = gen.findSpawn()
    const x = Math.floor(spawn.x), z = Math.floor(spawn.z)
    const blockAt = y => fill(gen, [Math.floor(x / 16), Math.floor(y / 16), Math.floor(z / 16)]).get(x & 15, y & 15, z & 15)
    assert.equal(blockAt(spawn.y), AIR)
    assert.equal(blockAt(spawn.y + 1), AIR)
    assert(![AIR, WATER, LAVA].includes(blockAt(spawn.y - 1)))
})
