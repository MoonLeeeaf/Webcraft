/**
 * 移植自 MCPE 0.11.1 `world/phys/AABB.{h,cpp}`。
 *
 * 保留了原版的 `isZero` 标记（空盒 = 原点处退化的零体积盒），以及
 * `clipXCollide` / `clipYCollide` / `clipZCollide` / `clip` 等碰撞核心方法，
 * 后续把 Player / Entity 的逐轴碰撞换成这套实现时可以直接用。
 */
import { HitResult } from './HitResult'
import { Vec3, Vec3Like } from './Vec3'

// Rebuilding a box from its center can put a touching face a few ULPs past the wall.
const CONTACT_EPSILON = 1e-9

/** 对应原版：构造/赋值时若为原点处的零体积盒，则 isEmpty() 为 true */
function computeIsZero(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
    return x0 === 0 && y0 === 0 && z0 === 0 &&
        x0 === x1 && y0 === y1 && z0 === z1
}

export class AABB {
    isZero: boolean

    constructor(
        public x0 = 0,
        public y0 = 0,
        public z0 = 0,
        public x1 = 1,
        public y1 = 1,
        public z1 = 1,
    ) {
        this.isZero = computeIsZero(x0, y0, z0, x1, y1, z1)
    }

    // ---- 构造 / 赋值 -----------------------------------------------------

    set(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): this {
        this.x0 = x0
        this.y0 = y0
        this.z0 = z0
        this.x1 = x1
        this.y1 = y1
        this.z1 = z1
        this.isZero = computeIsZero(x0, y0, z0, x1, y1, z1)
        return this
    }

    setFromPoints(p0: Vec3Like, p1: Vec3Like): this {
        return this.set(p0.x, p0.y, p0.z, p1.x, p1.y, p1.z)
    }

    setFrom(b: AABB): this {
        return this.set(b.x0, b.y0, b.z0, b.x1, b.y1, b.z1)
    }

    static fromPoint(p: Vec3Like, size: number): AABB {
        return new AABB(p.x, p.y, p.z, p.x + size, p.y + size, p.z + size)
    }

    // ---- 变换 ------------------------------------------------------------

    /** 原地扩张，使盒子包含 v */
    expand(v: Vec3Like): this {
        this.x0 = Math.min(this.x0, v.x)
        this.y0 = Math.min(this.y0, v.y)
        this.z0 = Math.min(this.z0, v.z)
        this.x1 = Math.max(this.x1, v.x)
        this.y1 = Math.max(this.y1, v.y)
        this.z1 = Math.max(this.z1, v.z)
        return this
    }

    /** 每轴向外扩张 xa/ya/za */
    grow(xa: number, ya: number, za: number): AABB {
        return new AABB(
            this.x0 - xa, this.y0 - ya, this.z0 - za,
            this.x1 + xa, this.y1 + ya, this.z1 + za,
        )
    }

    growVec(v: Vec3Like): AABB {
        return this.grow(v.x, v.y, v.z)
    }

    /** 原版 expanded() 与 grow() 的实现相同 */
    expanded(xa: number, ya: number, za: number): AABB {
        return this.grow(xa, ya, za)
    }

    /**
     * 只朝移动方向扩张（等价于 Java 的 `AABB.expand/addCoord`）：
     * 正方向只改 max，负方向只改 min，用来收集整段扫掠路径上的碰撞盒。
     */
    expandToward(xa: number, ya: number, za: number): AABB {
        return new AABB(
            xa < 0 ? this.x0 + xa : this.x0,
            ya < 0 ? this.y0 + ya : this.y0,
            za < 0 ? this.z0 + za : this.z0,
            xa > 0 ? this.x1 + xa : this.x1,
            ya > 0 ? this.y1 + ya : this.y1,
            za > 0 ? this.z1 + za : this.z1,
        )
    }

    move(xa: number, ya: number, za: number): this {
        this.x0 += xa
        this.y0 += ya
        this.z0 += za
        this.x1 += xa
        this.y1 += ya
        this.z1 += za
        return this
    }

    shrink(v: Vec3Like): AABB {
        return new AABB(
            this.x0 + v.x, this.y0 + v.y, this.z0 + v.z,
            this.x1 - v.x, this.y1 - v.y, this.z1 - v.z,
        )
    }

    cloneMove(xa: number, ya: number, za: number): AABB {
        return new AABB(
            this.x0 + xa, this.y0 + ya, this.z0 + za,
            this.x1 + xa, this.y1 + ya, this.z1 + za,
        )
    }

    translated(xa: number, ya: number, za: number): AABB
    translated(v: Vec3Like): AABB
    translated(xaOrV: number | Vec3Like, ya = 0, za = 0): AABB {
        if (typeof xaOrV === 'number') return this.cloneMove(xaOrV, ya, za)
        return this.cloneMove(xaOrV.x, xaOrV.y, xaOrV.z)
    }

    /** 返回同时包含当前盒子和点 p 的新盒子 */
    merge(p: Vec3Like): AABB {
        return new AABB(
            Math.min(this.x0, p.x), Math.min(this.y0, p.y), Math.min(this.z0, p.z),
            Math.max(this.x1, p.x), Math.max(this.y1, p.y), Math.max(this.z1, p.z),
        )
    }

    /** 把盒子中心移到 c（原地修改，保持尺寸） */
    centerAt(c: Vec3Like): this {
        const bounds = this.getBounds()
        const hx = bounds.x * 0.5
        const hy = bounds.y * 0.5
        const hz = bounds.z * 0.5
        this.x0 = c.x - hx
        this.y0 = c.y - hy
        this.z0 = c.z - hz
        this.x1 = c.x + hx
        this.y1 = c.y + hy
        this.z1 = c.z + hz
        return this
    }

    // ---- 尺寸 / 判定 -----------------------------------------------------

    getBounds(): Vec3 {
        return new Vec3(this.x1 - this.x0, this.y1 - this.y0, this.z1 - this.z0)
    }

    getSize(): number {
        return ((this.x1 - this.x0) + (this.y1 - this.y0) + (this.z1 - this.z0)) / 3
    }

    isEmpty(): boolean {
        return this.isZero
    }

    /** 严格相交（共面不算） */
    intersects(c: AABB): boolean {
        if (c.x1 <= this.x0 || c.x0 >= this.x1) return false
        if (c.y1 <= this.y0 || c.y0 >= this.y1) return false
        if (c.z1 <= this.z0 || c.z0 >= this.z1) return false
        return true
    }

    /** 含边界相交 */
    intersectsInner(c: AABB): boolean {
        if (c.x1 < this.x0 || c.x0 > this.x1) return false
        if (c.y1 < this.y0 || c.y0 > this.y1) return false
        if (c.z1 < this.z0 || c.z0 > this.z1) return false
        return true
    }

    intersectsXYZ(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): boolean {
        if (x1 <= this.x0 || x0 >= this.x1) return false
        if (y1 <= this.y0 || y0 >= this.y1) return false
        if (z1 <= this.z0 || z0 >= this.z1) return false
        return true
    }

    contains(p: Vec3Like): boolean {
        if (p.x <= this.x0 || p.x >= this.x1) return false
        if (p.y <= this.y0 || p.y >= this.y1) return false
        if (p.z <= this.z0 || p.z >= this.z1) return false
        return true
    }

    containsX(p: Vec3Like): boolean {
        return p.y >= this.y0 && p.y <= this.y1 && p.z >= this.z0 && p.z <= this.z1
    }

    containsY(p: Vec3Like): boolean {
        return p.x >= this.x0 && p.x <= this.x1 && p.z >= this.z0 && p.z <= this.z1
    }

    containsZ(p: Vec3Like): boolean {
        return p.x >= this.x0 && p.x <= this.x1 && p.y >= this.y0 && p.y <= this.y1
    }

    // ---- 移动碰撞 --------------------------------------------------------
    //
    // 注意调用方向与原版一致：`this` 是静止的碰撞盒，`c` 才是正在移动的盒子
    //（Java/MCPE 的 Entity.move 里写作 `blockBox.clipXCollide(entityBox, xa)`），
    // 返回值是移动盒在不与 `this` 相交的前提下能走的最大位移。

    /** `c` 沿 X 移动 xa 时的最大安全位移 */
    clipXCollide(c: AABB, xa: number): number {
        if (c.y1 - this.y0 <= CONTACT_EPSILON || this.y1 - c.y0 <= CONTACT_EPSILON) return xa
        if (c.z1 - this.z0 <= CONTACT_EPSILON || this.z1 - c.z0 <= CONTACT_EPSILON) return xa

        return clipMotion(c.x0, c.x1, this.x0, this.x1, xa)
    }

    clipYCollide(c: AABB, ya: number): number {
        if (c.x1 - this.x0 <= CONTACT_EPSILON || this.x1 - c.x0 <= CONTACT_EPSILON) return ya
        if (c.z1 - this.z0 <= CONTACT_EPSILON || this.z1 - c.z0 <= CONTACT_EPSILON) return ya

        return clipMotion(c.y0, c.y1, this.y0, this.y1, ya)
    }

    clipZCollide(c: AABB, za: number): number {
        if (c.x1 - this.x0 <= CONTACT_EPSILON || this.x1 - c.x0 <= CONTACT_EPSILON) return za
        if (c.y1 - this.y0 <= CONTACT_EPSILON || this.y1 - c.y0 <= CONTACT_EPSILON) return za

        return clipMotion(c.z0, c.z1, this.z0, this.z1, za)
    }

    /**
     * 线段 a→b 与本盒的裁剪，返回最近命中（含面号）。
     * 未命中时返回 `HitResultType.NO_HIT`。
     */
    clip(a: Vec3, b: Vec3): HitResult {
        const xh0 = new Vec3()
        const xh1 = new Vec3()
        const yh0 = new Vec3()
        const yh1 = new Vec3()
        const zh0 = new Vec3()
        const zh1 = new Vec3()

        let bxh0 = a.clipX(b, this.x0, xh0)
        let bxh1 = a.clipX(b, this.x1, xh1)
        let byh0 = a.clipY(b, this.y0, yh0)
        let byh1 = a.clipY(b, this.y1, yh1)
        let bzh0 = a.clipZ(b, this.z0, zh0)
        let bzh1 = a.clipZ(b, this.z1, zh1)

        bxh0 = bxh0 && this.containsX(xh0)
        bxh1 = bxh1 && this.containsX(xh1)
        byh0 = byh0 && this.containsY(yh0)
        byh1 = byh1 && this.containsY(yh1)
        bzh0 = bzh0 && this.containsZ(zh0)
        bzh1 = bzh1 && this.containsZ(zh1)

        let closest: Vec3 | null = null
        if (bxh0 && (closest === null || a.distanceToSqr(xh0) < a.distanceToSqr(closest))) closest = xh0
        if (bxh1 && (closest === null || a.distanceToSqr(xh1) < a.distanceToSqr(closest))) closest = xh1
        if (byh0 && (closest === null || a.distanceToSqr(yh0) < a.distanceToSqr(closest))) closest = yh0
        if (byh1 && (closest === null || a.distanceToSqr(yh1) < a.distanceToSqr(closest))) closest = yh1
        if (bzh0 && (closest === null || a.distanceToSqr(zh0) < a.distanceToSqr(closest))) closest = zh0
        if (bzh1 && (closest === null || a.distanceToSqr(zh1) < a.distanceToSqr(closest))) closest = zh1

        if (closest === null) return new HitResult()

        // 面号与原版一致：0/1 = -Y/+Y，2/3 = -Z/+Z，4/5 = -X/+X
        let f = -1
        if (closest === xh0) f = 4
        if (closest === xh1) f = 5
        if (closest === yh0) f = 0
        if (closest === yh1) f = 1
        if (closest === zh0) f = 2
        if (closest === zh1) f = 3

        return new HitResult(0, 0, 0, f, closest)
    }

    clone(): AABB {
        return new AABB(this.x0, this.y0, this.z0, this.x1, this.y1, this.z1)
    }

    toString(): string {
        return `AABB(${this.x0},${this.y0},${this.z0} -> ${this.x1},${this.y1},${this.z1})`
    }

    /** 原点处的零体积盒（isEmpty() === true） */
    static readonly EMPTY = new AABB(0, 0, 0, 0, 0, 0)
    /** 默认单位盒 0..1 */
    static readonly MIN = new AABB(0, 0, 0, 1, 1, 1)
}

function clipMotion(min: number, max: number, wallMin: number, wallMax: number, motion: number): number {
    const gap = motion > 0 ? wallMin - max : min - wallMax
    if (gap < -CONTACT_EPSILON) return motion
    // Tiny overlaps count as contact; never reverse the requested movement.
    const distance = Math.min(Math.abs(motion), Math.max(0, gap))
    return motion < 0 ? -distance : distance
}
