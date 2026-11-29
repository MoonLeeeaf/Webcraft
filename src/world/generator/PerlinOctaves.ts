const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const fade = (t: number) => t * t * t * (t * (t * 6 - 15) + 10)

/** MT19937, as used to seed ImprovedNoise in MCPE 0.11. */
export class TerrainRandom {
    private readonly state = new Uint32Array(624)
    private cursor = 624

    constructor(seed: number) {
        this.state[0] = seed
        for (let i = 1; i < 624; i++) {
            const previous = this.state[i - 1]
            this.state[i] = Math.imul(1812433253, previous ^ (previous >>> 30)) + i
        }
    }

    next(): number {
        const state = this.state
        if (this.cursor === 624) {
            for (let i = 0; i < 624; i++) {
                const bits = (state[i] & 0x80000000) | (state[(i + 1) % 624] & 0x7fffffff)
                state[i] = state[(i + 397) % 624] ^ (bits >>> 1) ^ (bits & 1 ? 0x9908b0df : 0)
            }
            this.cursor = 0
        }
        let n = state[this.cursor++]
        n ^= n >>> 11
        n ^= (n << 7) & 0x9d2c5680
        n ^= (n << 15) & 0xefc60000
        return (n ^ (n >>> 18)) >>> 0
    }
}

function gradient(hash: number, x: number, y: number, z: number): number {
    const h = hash & 15
    const u = h < 8 ? x : y
    const v = h < 4 ? y : h === 12 || h === 14 ? x : z
    return (h & 1 ? -u : u) + (h & 2 ? -v : v)
}

class ImprovedNoise {
    private readonly permutation = new Uint8Array(512)
    private readonly x: number
    private readonly y: number
    private readonly z: number

    constructor(random: TerrainRandom) {
        this.x = Math.fround(random.next() / 2 ** 24)
        this.y = Math.fround(random.next() / 2 ** 24)
        this.z = Math.fround(random.next() / 2 ** 24)
        const p = this.permutation
        for (let i = 0; i < 256; i++) p[i] = i
        for (let i = 0; i < 256; i++) {
            const j = i + random.next() % (256 - i)
            const swap = p[i]
            p[i] = p[j]
            p[j] = swap
            p[i + 256] = p[i]
        }
    }

    sample(x: number, y: number, z: number): number {
        x += this.x; y += this.y; z += this.z
        const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z)
        x -= X; y -= Y; z -= Z
        const p = this.permutation, a = p[X & 255] + (Y & 255), b = p[(X & 255) + 1] + (Y & 255)
        const aa = p[a] + (Z & 255), ab = p[a + 1] + (Z & 255)
        const ba = p[b] + (Z & 255), bb = p[b + 1] + (Z & 255)
        const u = fade(x), v = fade(y), w = fade(z)
        return lerp(
            lerp(lerp(gradient(p[aa], x, y, z), gradient(p[ba], x - 1, y, z), u),
                lerp(gradient(p[ab], x, y - 1, z), gradient(p[bb], x - 1, y - 1, z), u), v),
            lerp(lerp(gradient(p[aa + 1], x, y, z - 1), gradient(p[ba + 1], x - 1, y, z - 1), u),
                lerp(gradient(p[ab + 1], x, y - 1, z - 1), gradient(p[bb + 1], x - 1, y - 1, z - 1), u), v), w)
    }
}

export class PerlinOctaves {
    private readonly octaves: ImprovedNoise[]

    constructor(random: TerrainRandom, count: number) {
        this.octaves = Array.from({ length: count }, () => new ImprovedNoise(random))
    }

    sample(x: number, y: number, z: number): number {
        let value = 0, scale = 1
        for (const octave of this.octaves) {
            value += octave.sample(x * scale, y * scale, z * scale) / scale
            scale *= 0.5
        }
        return value
    }
}
