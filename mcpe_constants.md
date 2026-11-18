# MCPE 0.11.0 物理/交互常数

来源：`/home/leaf/桌面/mcpe_dump/classes/`（`libminecraftpe.so` 的反编译伪 C）。
所有数值都是**每 tick** 的口径，20 tick = 1 秒。浮点常数在伪代码里是十进制整数位模式，
例如 `1036831949 = 0x3dcccccd = 0.1`，`1065353216 = 0x3f800000 = 1.0`。

行号以当前 dump 为准，函数名取自 `// ===== mangled @ 地址 =====` 注释。

## 运动

| 项目 | 值 | 位置 |
| --- | --- | --- |
| 重力 | `0.08` 格/tick² | `class_Mob_part1.c:1457` |
| 垂直阻尼 | `0.98` | 同上 |
| 方块摩擦（默认） | `0.6` | `class_Mob_part1.c:1425` 的 `0.546 = 0.6 × 0.91` |
| 水平阻尼（地面） | `方块摩擦 × 0.91 = 0.546` | `class_Mob_part1.c:1425,1458` |
| 水平阻尼（空中） | `0.91` | `class_Mob_part1.c:1429` |
| 地面加速度换算 | `0.16277 / friction³`，普通方块 `= 1.0` | `class_Mob_part1.c:1415` |
| 行走速度 | `0.1` | `Player::DEFAULT_WALK_SPEED`，`class_Player_part1.c:3756`；`Player::getBaseSpeed` 同值（`:38`） |
| 飞行速度 | `0.05` | `Player::DEFAULT_FLY_SPEED`，`class_Player_part1.c:3754` |
| 疾跑 | **0.11.0 不存在**（无 `Sprint` 符号，0.12 才加入） | — |
| 飞行竖直输入 | 每 tick `vy += 0.15` / `-= 0.15` | `class_LocalPlayer_part1.c:1983-1985` |
| 飞行竖直阻尼 | 每 tick `vy *= 0.6`（`Player::travel` 覆盖重力结果） | `class_Player_part1.c:350-357` |
| 飞行悬停 | 无水平输入时水平阻尼 ×`0.75`，否则 1.0 | `class_LocalPlayer_part1.c:1981` |
| 跳起时仍按方向 | 每 tick `vy += 0.04` | `class_Mob_part1.c:1554` |
| 跳跃初速 | **未解出**（`vtable+468`，槽位函数未导出） | `class_Mob_part1.c:2237` |

`Mob::travel` 的关键顺序（1425-1463 行）：

```c
friction = onGround ? tileFriction * 0.91 : 0.91;
accel    = onGround ? modifier * getSpeed() * (0.16277 / friction³) : airSpeed;
moveRelative(inputX, inputZ, accel);     // v += 归一化输入 × accel
vy = (vy - 0.08) * 0.98;                 // 飞行时被 Player::travel 改成 vy_before * 0.6
vx *= friction;
vz *= friction;
```

按这个顺序（先加速、后乘阻尼）结算，普通方块上的水平终速约
`0.1 / (1/0.546 - 1) ≈ 0.12 格/tick ≈ 2.4 格/秒`；飞行约 `10 格/秒`，
飞行竖直约 `0.225 格/tick ≈ 4.5 格/秒`。Java 的摩擦乘法顺序相反，所以网上
常见的“走路 4.317 格/秒”不能直接照搬，抄公式时最好按自己的积分顺序重算。

## 摔落

`Mob::causeFallDamage`（`class_Mob_part1.c:2357-2405`）：

```c
boost  = 跳跃提升等级 + 1;          // 无效果则 0
damage = ceil(fallDistance - boost - 3.0);
if (damage > 0) {
    sound = damage <= 4 ? "damage.fallsmall" : "damage.fallbig";
    playSound(sound, 0.75, 1.0);    // 1061158912 = 0.75，1065353216 = 1.0
}
```

| 项目 | 值 |
| --- | --- |
| 摔落伤害阈值 | 下落 **3 格**（跳跃提升每级 +1） |
| 伤害公式 | `ceil(下落距离 - 跳跃提升 - 3)` |
| 落地音量 / 音高 | **0.75 / 1.0**（固定，不随距离变化） |
| 小/大分界 | 伤害 `≤ 4` → `fallsmall`，`> 4` → `fallbig` |
| 落地后的踩方块声 | 音量 `= 方块音效表音量 × 0.5`，音高 `= × 0.75`（`class_Mob_part1.c:2444-2452`） |

注意：分界是**伤害值 4**，不是距离 4 格（即下落 7 格以内都是 small）。

## 拾取

| 项目 | 值 | 位置 |
| --- | --- | --- |
| 拾取判定 | 玩家碰撞箱水平各扩 **1.0**，垂直不扩 | `class_Player_part1.c:1437-1442` |
| 准星选取实体半径 | `0.1` | `Entity::getPickRadius`，`class_Entity_part1.c:312` |
| 掉落实体重力 | `0.04` 格/tick² | `class_ItemEntity_part1.c` `normalTick` |

## 挖掘

`Tile::getDestroyProgress`（`class_Tile_part1.c:466-476`）：

```c
if (hardness < 0) return 0;                       // 不可破坏
if (canDestroy(tool)) return (toolSpeed / hardness) * 0.033333;  // 每 tick 的进度
else                  return 0.01 / hardness;
```

- 换算：**硬度 × 30 / 工具速度** 个 tick
- 徒手速度 `Item::getDestroySpeed` = **1.0**（`class_Item_part1.c:62-66`）
- 工具不匹配时走 `0.01 / 硬度`，基本挖不动
- 木/石/铁/金/钻的工具倍率在 `Tier` 表里，本次 dump 未包含（Java 口径：2 / 4 / 6 / 12 / 8）
- 爆炸抗性由 `Tile::setDestroyTime` 联动：`resistance = max(resistance, hardness × 5)`（`class_Tile_part1.c:350-360`）

## 尺寸

| 项目 | 值 | 位置 |
| --- | --- | --- |
| 玩家碰撞箱 | `0.6 × 1.8` | `class_Player_part1.c:1272`（`setSize(0.6, 1.8)`） |
| 眼高 | `1.62` | `Player::DEFAULT_PLAYER_HEIGHT_OFFSET`，`class_Player_part1.c:3758` |

## 未解出

- **跳跃初速**：`Mob::jumpFromGround` 读 `vtable+468`，该槽位函数没有出现在 dump 里
  （Mob 123 个符号、导出 121 个）。Java 1.12 是 `0.42`，可作为参照。
- **工具 Tier 倍率**：`Tier` 类未被反编译。
- **疾跑**：0.11.0 没有该机制，只能参考 Java 的行走 ×1.3。

## Webcraft 已采用的

物理常数集中在 `src/config/physics.ts`，逻辑帧率改为原版口径 **20 tick/s**，
`Player.velocity` 的单位是**格 / tick**。

- 行走 / 疾跑 / 飞行：加速度 `0.1` / `0.25`（行走 ×2.5）/ `0.05`，
  地面阻尼 `0.546`、空中 `0.91`、飞行悬停 `0.75`
- 重力 `0.08` + 垂直阻尼 `0.98`，跳跃初速 `0.42`，下落终速 `3.92` 格/tick
- 飞行升降 `±0.15`、垂直阻尼 `0.6`
- 位移在乘阻尼**之前**结算（和 `Mob::travel` 一致），所以终端位移约
  行走 4.4 格/秒、疾跑 11 格/秒、飞行 11 格/秒、飞行升降 7.5 格/秒
- 下落按 0.45 格拆子步，避免一个 tick 掉 3.9 格时穿过方块
- 落地音效：`damage = ceil(distance - 3)`，`damage <= 0` 不响，`<= 4` 用 `fallsmall`、
  否则 `fallbig`，音量 0.75（`src/audio/SoundManager.ts` `playFall`）
- 落地阈值不在 `Player` 里判断，`Player` 只上报真实下落距离（`player-land` 事件）
- 出生时从空中落到地形那一次不算摔落（`hasLandedBefore`）
- 拾取半径 1 格、挖掘耗时尚未接入（等掉落物和工具系统）
