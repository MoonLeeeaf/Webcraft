/**
 * 把种子输入框里的文字转成地形种子。
 *
 * 规则接近 Java 版：
 * - 空白 → 随机种子
 * - 纯数字 → 直接取数值
 * - 其他文字 → 按 Java `String.hashCode()` 计算
 *
 * JS 数字只有 53 位精度，超出安全整数范围的纯数字会退回字符串哈希；
 * 原版是 64 位 long，这里够用（TerrainGenerator 最终也会 `| 0`）。
 */
export function parseSeed(input: string): number {
    const text = input.trim()

    if (text.length === 0) {
        return Math.floor(Math.random() * 0x7fffffff)
    }

    if (/^[+-]?\d+$/.test(text)) {
        const value = Number(text)
        if (Number.isSafeInteger(value)) return value | 0
    }

    return javaStringHash(text)
}

function javaStringHash(text: string): number {
    let hash = 0
    for (let i = 0; i < text.length; i++) {
        hash = (Math.imul(31, hash) + text.charCodeAt(i)) | 0
    }
    return hash
}
