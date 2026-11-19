/**
 * 新建世界时由创建页传给 GameScene 的参数。
 * 世界选择页暂时还是占位列表，等存档支持多槽位后再把 name 一起落库。
 */
export interface WorldOptions {
    /** 世界名称：目前只用于日志，尚未写入存档 */
    name: string
    /** 已解析成 32 位整数的地形种子 */
    seed: number
}
