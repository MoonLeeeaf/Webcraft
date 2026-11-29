import { CHUNK_SIZE, CHUNK_PADDED } from '@/config/constants';

export class Chunk {
    readonly data: Uint32Array;
    // Optional per-cell state; most chunks contain only default states.
    private blockData?: Uint8Array;
    readonly cx: number;
    readonly cy: number;
    readonly cz: number;

    // 非空气方块数量：用来跳过空层，避免为空气层生成网格
    private nonAirCount = 0;

    constructor(cx: number, cy: number, cz: number) {
        this.data = new Uint32Array(CHUNK_PADDED ** 3);
        this.cx = cx;
        this.cy = cy;
        this.cz = cz;
    }

    get isEmpty(): boolean {
        return this.nonAirCount === 0;
    }

    // 带 padding 的索引：[x+1][y+1][z+1]
    private idx(x: number, y: number, z: number): number {
        return (x + 1)
            + (y + 1) * CHUNK_PADDED
            + (z + 1) * CHUNK_PADDED * CHUNK_PADDED;
    }

    /**
     * 读方块。坐标范围 [-1, CHUNK_SIZE]，含 padding。
     * 越界返回 0（空气），网格化时就不用判边界了。
     */
    get(x: number, y: number, z: number): number {
        if (x < -1 || x > CHUNK_SIZE
            || y < -1 || y > CHUNK_SIZE
            || z < -1 || z > CHUNK_SIZE) return 0;
        return this.data[this.idx(x, y, z)];
    }

    getBlockData(x: number, y: number, z: number): number {
        return this.blockData?.[this.idx(x, y, z)] ?? 0;
    }

    /** 写方块。只允许 [0, CHUNK_SIZE) 内写，padding 由外部维护 */
    set(x: number, y: number, z: number, id: number, data = 0): void {
        if (x < 0 || x >= CHUNK_SIZE
            || y < 0 || y >= CHUNK_SIZE
            || z < 0 || z >= CHUNK_SIZE) return;

        const i = this.idx(x, y, z);
        if (data !== 0) (this.blockData ??= new Uint8Array(this.data.length))[i] = data;
        else if (this.blockData) this.blockData[i] = 0;
        const old = this.data[i];
        if (old === id) return;

        this.data[i] = id;
        if (old === 0) this.nonAirCount++;
        else if (id === 0) this.nonAirCount--;
    }
}
