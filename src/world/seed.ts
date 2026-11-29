const utf8 = new TextEncoder()

/** MCPE 0.11.1 CreateWorldScreen::getSeed and Util::hashCode (Android). */
export function parseSeed(input: string, defaultSeed = Math.floor(Date.now() / 1000) | 0): number {
    // The original checks the std::string byte length before trimming.
    if (utf8.encode(input).length <= 1) return defaultSeed | 0
    const text = input.replace(/^[ \t\n\r]+|[ \t\n\r]+$/g, '')
    if (!text) return defaultSeed | 0

    // sscanf("%d") accepts a decimal prefix. Use an explicit 32-bit policy for overflow.
    const prefix = /^[\t-\r ]*([+-]?[0-9]+)/.exec(text)?.[1]
    if (prefix !== undefined) return Number(BigInt.asIntN(32, BigInt(prefix)))

    let hash = 0
    for (const byte of utf8.encode(text)) hash = (Math.imul(31, hash) + byte) | 0
    return hash
}
