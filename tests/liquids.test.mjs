import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
after(() => vite.close())
const load = path => vite.ssrLoadModule(`/src/${path}.ts`)
const { World } = await load('world/World')
const { Chunk } = await load('world/Chunk')
const { AIR, STONE, WATER, LAVA, OBSIDIAN, COBBLESTONE } = await vite.ssrLoadModule('/src/world/blocks/index.ts')
const { packChunk, unpackChunk } = await load('save/ChunkCodec')
const { raycast } = await load('player/Raycast')
const { meshChunk } = await load('world/mesher/greedy')

function flat(cx) {
    const chunk = new Chunk(cx, 0, 0)
    for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) chunk.set(x, 0, z, STONE)
    return chunk
}

function tick(world, count) {
    for (let i = 0; i < count; i++) world.liquids.tick()
}

test('water falls first, crosses a loaded border, and recedes after restoring its saved state', () => {
    const world = new World()
    world.installChunk(flat(0), false)
    world.setBlock(15, 3, 8, WATER)
    tick(world, 5)
    assert.equal(world.getBlockData(15, 2, 8), 8)
    assert.equal(world.getBlock(14, 3, 8), AIR)
    tick(world, 25)
    assert.equal(world.getBlock(16, 1, 8), AIR)
    world.installChunk(flat(1), false)
    tick(world, 40)
    assert.equal(world.getBlock(16, 1, 8), WATER)
    assert.equal(world.getBlockData(16, 1, 8), 1)
    const restored = new World()
    for (const cx of [1, 0]) {
        const chunk = new Chunk(cx, 0, 0)
        unpackChunk(packChunk(world.getChunk(cx, 0, 0)), chunk)
        restored.installChunk(chunk, false)
    }
    restored.setBlock(15, 3, 8, AIR)
    tick(restored, 160)
    assert.equal(restored.getBlock(15, 1, 8), AIR)
    assert.equal(restored.getBlock(16, 1, 8), AIR)
})

test('lava flows more slowly, emits light, and reacts with water', () => {
    const world = new World()
    world.installChunk(flat(0), false)
    world.setBlock(4, 1, 4, LAVA)
    world.lighting.process(1000000)
    assert.equal(world.lighting.sample(4, 1, 4) & 15, 15)
    tick(world, 29)
    assert.equal(world.getBlock(5, 1, 4), AIR)
    tick(world, 1)
    assert.equal(world.getBlockData(5, 1, 4), 2)
    world.setBlock(6, 1, 4, WATER)
    world.setBlock(4, 2, 4, WATER)
    world.setBlock(12, 2, 12, LAVA)
    world.setBlock(12, 1, 12, WATER)
    tick(world, 30)
    assert.equal(world.getBlock(4, 1, 4), OBSIDIAN)
    assert.equal(world.getBlock(5, 1, 4), COBBLESTONE)
    assert.equal(world.getBlock(12, 1, 12), STONE)
})

test('two neighboring water sources renew a supported source', () => {
    const world = new World()
    world.installChunk(flat(0), false)
    world.setBlock(6, 1, 8, WATER)
    world.setBlock(8, 1, 8, WATER)
    tick(world, 10)
    assert.equal(world.getBlock(7, 1, 8), WATER)
    assert.equal(world.getBlockData(7, 1, 8), 0)
})

test('liquids have a non-solid, level-dependent surface and only sources can be selected', () => {
    const world = new World(), chunk = flat(0)
    world.installChunk(chunk, false)
    world.setBlock(7, 1, 8, WATER)
    world.setBlock(8, 1, 8, WATER, 'silent', 3)
    assert.equal(world.getLiquidAt(8.5, 1.4, 8.5)?.id, WATER)
    assert.equal(world.getLiquidAt(8.5, 1.8, 8.5), undefined)
    const down = { x: 0, y: -1, z: 0 }
    assert.equal(raycast(world, { x: 7.5, y: 3, z: 8.5 }, down)?.y, 0)
    assert.equal(raycast(world, { x: 7.5, y: 3, z: 8.5 }, down, 6, WATER)?.y, 1)
    assert.equal(raycast(world, { x: 8.5, y: 3, z: 8.5 }, down, 6, WATER)?.y, 0)
    const geo = meshChunk(world, chunk).get('water_still')
    const pos = geo.getAttribute('position'), normals = geo.getAttribute('normal')
    const join = Array.from({ length: pos.count }, (_, i) => i).filter(i => pos.getX(i) === 8 && normals.getX(i) !== 0)
    assert.equal(join.length, 4)
    assert(join.every(i => pos.getY(i) >= Math.fround(1 + 5 / 9)))
})
