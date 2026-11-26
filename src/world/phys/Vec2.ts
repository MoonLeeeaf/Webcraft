/**
 * 移植自 MCPE 0.11.1 `world/phys/Vec2.h`。
 * 原版只用于 Entity 的朝向插值（yaw / pitch），因此保持最小的可变数据类。
 */
export class Vec2 {
    constructor(public x = 0, public y = 0) {}

    set(x: number, y: number): this {
        this.x = x
        this.y = y
        return this
    }
}
