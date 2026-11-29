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
        const generator = new McpeTerrainGenerator(seed)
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
