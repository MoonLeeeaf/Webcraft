export type MaterialDesc =
    | { key: string, type: 'simple', texture: string, color?: number }
    | { key: string, type: 'composite', base: string, overlay: string, color: number }