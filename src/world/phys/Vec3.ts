/**
 * 移植自 MCPE 0.11.1 `world/phys/Vec3.{h,cpp}`。
 *
 * 与原版一致，实例是可变的（`addSelf` / `set` / 旋转方法直接改自身），
 * 静态常量 `ZERO` / `ONE` / `MIN` / `MAX` 等也一并保留。
 * 为了和 three.js 的 `Vector3` 互操作，查询类方法的参数放宽成了 `Vec3Like`。
 */

/** 任何带 x/y/z 的对象（包括 `THREE.Vector3`） */
export interface Vec3Like {
    x: number
    y: number
    z: number
}

/** 对应 C++ 的 FLT_MAX */
const FLT_MAX = 3.4028234663852886e38

export class Vec3 implements Vec3Like {
    x: number
    y: number
    z: number

    constructor(x = 0, y = 0, z = 0) {
        // 原版构造函数会把 -0 归一成 0，避免影响后面的相等判断
        this.x = x === 0 ? 0 : x
        this.y = y === 0 ? 0 : y
        this.z = z === 0 ? 0 : z
    }

    set(x: number, y: number, z: number): this {
        this.x = x
        this.y = y
        this.z = z
        return this
    }

    setFrom(v: Vec3Like): this {
        this.x = v.x
        this.y = v.y
        this.z = v.z
        return this
    }

    add(v: Vec3): Vec3 {
        return new Vec3(this.x + v.x, this.y + v.y, this.z + v.z)
    }

    addSelf(x: number, y: number, z: number): this {
        this.x += x
        this.y += y
        this.z += z
        return this
    }

    sub(v: Vec3): Vec3 {
        return new Vec3(this.x - v.x, this.y - v.y, this.z - v.z)
    }

    subSelf(x: number, y: number, z: number): this {
        this.x -= x
        this.y -= y
        this.z -= z
        return this
    }

    mul(k: number): Vec3 {
        return new Vec3(this.x * k, this.y * k, this.z * k)
    }

    mulSelf(k: number): this {
        this.x *= k
        this.y *= k
        this.z *= k
        return this
    }

    div(k: number): Vec3 {
        return new Vec3(this.x / k, this.y / k, this.z / k)
    }

    normalized(): Vec3 {
        const dist = Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z)
        if (dist < 0.0001) return new Vec3()
        return new Vec3(this.x / dist, this.y / dist, this.z / dist)
    }

    dot(p: Vec3Like): number {
        return this.x * p.x + this.y * p.y + this.z * p.z
    }

    cross(p: Vec3Like): Vec3 {
        return new Vec3(
            this.y * p.z - this.z * p.y,
            this.z * p.x - this.x * p.z,
            this.x * p.y - this.y * p.x,
        )
    }

    negate(): void {
        this.x = -this.x
        this.y = -this.y
        this.z = -this.z
    }

    negated(): Vec3 {
        return new Vec3(-this.x, -this.y, -this.z)
    }

    distanceTo(p: Vec3Like): number {
        const xd = p.x - this.x
        const yd = p.y - this.y
        const zd = p.z - this.z
        return Math.sqrt(xd * xd + yd * yd + zd * zd)
    }

    distanceToSqr(p: Vec3Like): number {
        const xd = p.x - this.x
        const yd = p.y - this.y
        const zd = p.z - this.z
        return xd * xd + yd * yd + zd * zd
    }

    distanceToSqrXYZ(x: number, y: number, z: number): number {
        const xd = x - this.x
        const yd = y - this.y
        const zd = z - this.z
        return xd * xd + yd * yd + zd * zd
    }

    distanceToXYZ(x: number, y: number, z: number): number {
        return Math.sqrt(this.distanceToSqrXYZ(x, y, z))
    }

    length(): number {
        return Math.sqrt(this.x * this.x + this.y * this.y + this.z * this.z)
    }

    lengthSqr(): number {
        return this.x * this.x + this.y * this.y + this.z * this.z
    }

    horizontalDistanceSqr(p: Vec3Like): number {
        const xd = p.x - this.x
        const zd = p.z - this.z
        return xd * xd + zd * zd
    }

    /** 线段 a→b 与平面 x = xt 的交点，写入 result；不相交返回 false */
    clipX(b: Vec3Like, xt: number, result: Vec3): boolean {
        const xd = b.x - this.x
        const yd = b.y - this.y
        const zd = b.z - this.z
        if (xd * xd < 0.0000001) return false

        const d = (xt - this.x) / xd
        if (d < 0 || d > 1) return false

        result.set(this.x + xd * d, this.y + yd * d, this.z + zd * d)
        return true
    }

    clipY(b: Vec3Like, yt: number, result: Vec3): boolean {
        const xd = b.x - this.x
        const yd = b.y - this.y
        const zd = b.z - this.z
        if (yd * yd < 0.0000001) return false

        const d = (yt - this.y) / yd
        if (d < 0 || d > 1) return false

        result.set(this.x + xd * d, this.y + yd * d, this.z + zd * d)
        return true
    }

    clipZ(b: Vec3Like, zt: number, result: Vec3): boolean {
        const xd = b.x - this.x
        const yd = b.y - this.y
        const zd = b.z - this.z
        if (zd * zd < 0.0000001) return false

        const d = (zt - this.z) / zd
        if (d < 0 || d > 1) return false

        result.set(this.x + xd * d, this.y + yd * d, this.z + zd * d)
        return true
    }

    lerp(v: Vec3Like, a: number): Vec3 {
        return new Vec3(
            this.x + (v.x - this.x) * a,
            this.y + (v.y - this.y) * a,
            this.z + (v.z - this.z) * a,
        )
    }

    xRot(degs: number): void {
        const cosv = Math.cos(degs)
        const sinv = Math.sin(degs)
        const yy = this.y * cosv + this.z * sinv
        const zz = this.z * cosv - this.y * sinv
        this.y = yy
        this.z = zz
    }

    yRot(degs: number): void {
        const cosv = Math.cos(degs)
        const sinv = Math.sin(degs)
        const xx = this.x * cosv + this.z * sinv
        const zz = this.z * cosv - this.x * sinv
        this.x = xx
        this.z = zz
    }

    zRot(degs: number): void {
        const cosv = Math.cos(degs)
        const sinv = Math.sin(degs)
        const xx = this.x * cosv + this.y * sinv
        const yy = this.y * cosv - this.x * sinv
        this.x = xx
        this.y = yy
    }

    toString(): string {
        return `Vec3(${this.x},${this.y},${this.z})`
    }

    static fromPolarXY(angle: number, radius: number): Vec3 {
        return new Vec3(radius * Math.cos(angle), radius * Math.sin(angle), 0)
    }

    static readonly ZERO = new Vec3(0, 0, 0)
    static readonly ONE = new Vec3(1, 1, 1)
    static readonly UNIT_X = new Vec3(1, 0, 0)
    static readonly UNIT_Y = new Vec3(0, 1, 0)
    static readonly UNIT_Z = new Vec3(0, 0, 1)
    static readonly NEG_UNIT_X = new Vec3(-1, 0, 0)
    static readonly NEG_UNIT_Y = new Vec3(0, -1, 0)
    static readonly NEG_UNIT_Z = new Vec3(0, 0, -1)
    static readonly MIN = new Vec3(-FLT_MAX, -FLT_MAX, -FLT_MAX)
    static readonly MAX = new Vec3(FLT_MAX, FLT_MAX, FLT_MAX)
}
