import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom' })
after(() => vite.close())
const load = path => vite.ssrLoadModule(`/src/world/${path}.ts`)
const { World } = await load('World')
const { Chunk } = await load('Chunk')
const { GLASS, GLASS_PANE } = await load('blocks/index')
const { meshChunk } = await load('mesher/greedy')

function faces(world, chunk, material) {
    const geo = meshChunk(world, chunk).get(material)
    if (!geo) return []
    const pos = geo.getAttribute('position'), normal = geo.getAttribute('normal'), uv = geo.getAttribute('uv')
    return Array.from({ length: pos.count / 4 }, (_, face) => {
        const i = face * 4
        return { normal: [normal.getX(i), normal.getY(i), normal.getZ(i)],
            vertices: Array.from({ length: 4 }, (_, k) => [pos.getX(i + k), pos.getY(i + k), pos.getZ(i + k), uv.getX(i + k)]) }
    })
}

test('isolated pane uses glass on the four upright faces; a corner only caps exposed ends', () => {
    const world = new World(), chunk = new Chunk(0, 0, 0)
    world.installChunk(chunk, false)
    world.setBlock(5, 4, 5, GLASS_PANE)
    assert.equal(faces(world, chunk, 'glass_pane_side').length, 4)
    assert(faces(world, chunk, 'glass_pane_top').every(face => face.normal[1] !== 0))

    world.setBlock(6, 4, 5, GLASS_PANE)
    world.setBlock(5, 4, 4, GLASS_PANE)
    const caps = () => faces(world, chunk, 'glass_pane_top').filter(face => face.normal[1] === 0)
    assert.equal(caps().length, 0)
    world.setBlock(6, 4, 5, GLASS)
    assert.deepEqual(caps().map(face => face.normal), [[1, 0, 0]])
    assert(caps()[0].vertices.every(p => p[0] === 6))
})

test('straight panes keep continuous glass UVs and omit caps at a chunk seam on both axes', () => {
    for (const axis of [0, 2]) {
        const world = new World(), a = new Chunk(0, 0, 0), b = new Chunk(axis === 0 ? 1 : 0, 0, axis === 2 ? 1 : 0)
        world.installChunk(a, false)
        world.installChunk(b, false)
        for (const i of [14, 15, 16]) world.setBlock(axis === 0 ? i : 8, 4, axis === 2 ? i : 8, GLASS_PANE)
        const strips = faces(world, a, 'glass_pane_side').filter(face => face.normal[1] === 0 && face.vertices.every(p => p[axis] >= 15))
        assert.equal(strips.length, 6)
        for (const { vertices } of strips) for (const p of vertices) {
            assert.equal(p[3], axis === 0 ? p[0] - 15 : 16 - p[2])
        }
        for (const [chunk, boundary] of [[a, 16], [b, 0]]) {
            assert(!faces(world, chunk, 'glass_pane_top').some(face => face.normal[axis] !== 0 && face.vertices.every(p => p[axis] === boundary)))
        }
        // The edge PNG only has opaque texels in columns 7 and 8.
        const horizontal = faces(world, a, 'glass_pane_top').filter(face => face.normal[1] !== 0 && face.vertices.every(p => p[axis] >= 15))
        assert.equal(horizontal.length, 6)
        for (const { vertices } of horizontal) {
            assert.equal(Math.min(...vertices.map(p => p[3])), 7 / 16)
            assert.equal(Math.max(...vertices.map(p => p[3])), 9 / 16)
        }
    }
})
