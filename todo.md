# TODO

## 架构重构（Scene 化）— 已完成

- [x] 新增 `Scene` 接口 + `SceneManager`（栈式，支持 overlay 暂停场景）
- [x] 抽出 `GameScene`：world / player / chunkManager / highlight / 方块交互 / 游戏内输入全部归位
- [x] `MainMenuScene` 接管主菜单页栈，`MenuPageStack` 只负责页面 DOM
- [x] 暂停改为 overlay `PauseScene`，pointer lock 由 `GameScene` / `PauseScene` 独占
- [x] HUD 改为 `HudLayer`，由 `GameScene` 持有；`HudRoot` 为应用级挂载点
- [x] `ItemIconCache` 抽为应用级共享缓存（不再每次进游戏创建 WebGL 上下文）
- [x] `Hotbar` / `TouchControls` / `DebugHud` / `Player` 补 `dispose()`，改场景时解绑监听
- [x] `index.html` 收敛为全局样式 + `#game`；菜单 UI（`.mc-button` / `.menu-*`）抽到全局样式

## Bug 修复 — 已完成

- [x] `MenuManager.push()` 只在栈为空时 `build()`，导致 Options / Controls / GameMenu 页面空白 → `MenuPageStack` 每次压栈时按需构建
- [x] 消除 `main.ts` 与 `MenuManager` 中重复的 `pointerlockchange` 监听
- [x] 删除 `index.html` 中无用的 `<div id="hotbar">`

## 物理 / 碰撞（进行中）

- [x] 移植 MCPE 0.11.1 `world/phys`：`Vec3` / `Vec2` / `AABB` / `HitResult` → `src/world/phys/`
- [x] 玩家 / 实体逐轴碰撞改用 `AABB.clipXCollide` / `clipYCollide` / `clipZCollide`（顺序 Y → X → Z，整段位移一次扫掠，移除 0.45 格子步）
- [x] `World.getCollisionBoxes`：按 `solid` 生成整格碰撞箱，范围外扩一格（原版 `getCollidingBoundingBoxes` 口径）
- [x] 非整格碰撞箱支持：`BlockOptions.collisionBoxes`（局部坐标、可多个）+ `Block.getCollisionBoxes`（可重写为动态形状），`World` 统一收集
- [x] 射线拾取改用 `AABB.clip` + `HitResult`：DDA 定位候选方块，逐块用选取箱求最近命中
- [x] 选取箱与碰撞箱分离：`BlockOptions.selectionBoxes` / `Block.getSelectionBoxes`，无碰撞的花草仍可选中
- [ ] 用碰撞形状实现雪层等方块

## 待处理

- [x] 删除废弃的 `src/world/mesher/naive.ts`（使用旧 API 且无引用，曾阻塞 `tsc`）
- [x] `EntityManager` 接入 `GameScene`：tick 驱动、`spawn-falling-block` 监听、退出时 dispose
- [x] 触屏设备暂停入口：HUD 右上角暂停按钮，走 `pause-game` 事件
- [x] 触屏飞行控制：默认保留前进/后退，按住中心键时才把上/下临时换成飞上/飞下并支持上下拖动升降
- [x] 触屏 D-pad 九宫格判定：四边单方向、四角斜向，左上/右上在斜向前进时显示专用行进图标
- [x] 触屏双击前进疾跑：300ms 内再次按下前进即进入疾跑（FOV 70→85），松手或离开前进方向结束
- [x] 物理改为原版口径：逻辑 20 tick/s，速度单位「格/tick」，重力 0.08、阻尼 0.98/0.91、地面摩擦 0.546、行走 0.1、飞行 0.05、跳跃 0.42（常数在 `src/config/physics.ts`，说明在 `mcpe_constants.md`）
- [x] 疾跑按行走加速度的 2.5 倍（0.11.0 无疾跑，数值待手感验证）
- [x] 飞行下降贴地：`moveAxis('y')` 下降碰到方块时不再整体退回上一帧位置，改为向下扫描并贴到方块顶面，解决悬空 `xx.31` 的问题
- [x] 方块破坏音效：`assets/minecraft/sounds/dig/*.ogg`，破坏组写在 `Block.breakSound`（默认等于 `Block.sound`），由 `GameScene` 在方块变化时播放
- [x] 矮草（`CrossBlock`）补「失去支撑自毁」：`onNeighborChanged` 自毁出声，`onPlace` 无支撑则按 `rollback` 撤销
- [x] 世界高度扩展到 128：纵向按 16 分成 8 层 chunk，改动只重建所在层；空层不生成网格，卸载按世界中的区块遍历（空层也会被回收）
- [x] 新世界使用 MCPE 0.11 风格的密度地形：山丘、海平面、表层、树木和矿石；旧世界保留原生成器
- [x] `mcpe-0.11-v2` 加入分层群系：海洋、深海、平原、森林和山地，影响地形高度、地表和树木密度
- [x] `mcpe-0.11-v3` 加入独立河流分支和海岸判定，生成有水的河道、碎石河床、沙滩和石岸
- [x] `mcpe-0.11-v4` 加入参考 LargeCaveFeature 的跨区块洞穴、分岔和深层岩浆
- [ ] 还原 MCPE 0.11 的完整群系管线（群系变种、边缘规则等），使用原版存档逐点对照
- [x] 世界底部基岩：y=0 一层基岩，`Block.hardness = -1` 表示不可破坏；同时给现有方块补了 1.12 硬度值
- [ ] 生存挖掘：`hardness` 目前只用于「能不能挖」，还没有按硬度计算破坏耗时
- [ ] 世界数据目前没有独立的 `GameSession`，若将来要在暂停时热切换世界需要再拆一层

## 方块目录（基于 1.12.2 素材）

- [x] 静态素材统一放到 `assets/minecraft/textures/blocks` 等资源包路径（`publicDir: 'assets'`）
- [x] 方块类拆分：同类方块走基类（`GlassBlock` / `WoolBlock` / `PlanksBlock` / `LogBlock` / `LeavesBlock` / `OreBlock` / `MineralBlock` / `SandstoneBlock` / `FlowerBlock` / `SaplingBlock` / `DoublePlant`），单独的方块各自一个类文件
- [x] 方块类一类一文件；双格植物的上下半段按注册名配对，共用 `DoublePlantBlock` 基类
- [x] 已实现：圆石/苔石、花岗岩/闪长岩/安山岩、石砖四变种、红砖、黏土、黑曜石、砂砾/红沙（下落）、砂岩六变种、七种矿石与矿物块、六种木板/原木/树叶、16 色羊毛、清玻璃 + 16 色染色玻璃、10 种花、6 种树苗、蘑菇/蕨/枯木、雪块/冰/浮冰、干草块/书架/灰化土
- [x] 材质层支持 `alphaTest`、半透明混合、双面渲染、染色；玻璃同种相邻自动合并面；缺贴图改用紫黑格兜底，不会卡在加载页
- [x] 创造背包与快捷栏联动：目录取方块、快捷栏交换、数字键放入指定格；快捷栏随世界保存
- [x] 橡木门与活板门：朝向和开关状态持久化，模型、碰撞与选取使用同一形状
- [x] 石台阶、橡木台阶、橡木楼梯和火把：支持半格拼接、楼梯转角和自动迈步、地面与墙面火把照明
- [x] 橡木栅栏、栅栏门和玻璃板：跨区块自动连接，栅栏和关闭的栅栏门有 1.5 格碰撞高度，玻璃板相接处去掉内部面
- [x] 水和岩浆：定时流动、液面高度、接触凝固、游泳与存档
- [ ] 暂不实现（需要贴面/自定义模型或额外系统）：铁轨、梯子；箱子/熔炉等交互方块；下界/末地方块

## 音效（待做）

- [x] 玻璃音效按原版拆分：放置走 `Block.sound = stone`（`dig/stone1-4`，对应 `block.glass.place`），破坏走 `Block.breakSound = glass`（`random/glass1-3`，对应 `block.glass.break`）；音效组表改为「每组带目录 + 变体数」
- [x] 放置音效：复用 `dig/*`（多数方块 `.place` 与 `.break` 同素材），随方块变化事件播放，沙子悬空也有声
- [x] 音效改由 `World.onBlockChanged` 驱动：连锁反应（植物失去支撑、双格草另一半）也会出声，纯数据搬运标记 `silent`
- [x] 距离衰减：音源用方块中心，听者取摄像机位置，16 格内线性衰减到 0
- [x] 放置被 `onPlace` 撤销（无支撑的草）标记为 `rollback`，不再残留放置音
- [x] 旧版素材来源：MCPE 0.11.0 的音频不存在于 `assets/`，而是以 `PCM_*` 全局符号嵌在 `libminecraftpe.so`（16 字节头 + 裸 PCM）；已提取 173 个并按 Java 1.12.2 目录放入 `sounds/mob/cow/`（say1-4、hurt1-3）与 `sounds/random/`（click、pop、classic_hurt、fuse、explode1）
- [x] 界面音效：菜单按钮 `click`（UI 层发 `ui-sound` 事件，`SoundManager` 统一播放）
- [x] 快捷栏切换不发声（`pop` 是拾取物品的声音，等实体/掉落物系统接入后再用）
- [x] 落地音效：按原版口径 `damage = ceil(下落 - 3)`，`damage <= 0` 不响，`<= 4` 用 `fallsmall` 否则 `fallbig`，音量 0.75；飞行落地不发声（常数见 `mcpe_constants.md`）
- [ ] 触摸 HUD 按钮（暂停键等）点击音效
- [ ] 牛叫声、玩家受伤、TNT 点燃/爆炸目前只有素材，尚未接入实体与方块逻辑
- [ ] 旧版爆炸素材只有一个变体（`explode1`），Java 有 4 个；以后补全或随机变调
- [ ] 音效左右声像（目前只做了距离衰减，未接 `PannerNode`）
- [ ] 其余音效：脚步声（`sounds/step/` 有独立素材）、落入水中等
- [x] 设置页音量滑条：`SoundManager.setVolume` 已就位，接入滑条并持久化到设置库

## 粒子与光照

- [x] 方块破坏粒子：从方块贴图取碎片，受重力、碰撞和所在位置的光照影响
- [x] 天空光和方块光（0–15）：跨区块传播，区块加载/卸载和方块改动触发更新；萤石提供方块光

## 设置与 GUI 控件（进行中）

- [x] 设置统一存 IndexedDB：数据库 `Webcraft_settings`、仓库 `settings`，一个键一条记录，启动时读入内存（`src/settings/SettingsStore.ts`）
- [x] 通用滑条 `src/ui/widgets/Slider.ts`：滑轨取 `widgets.png` y=46、滑块取 y=66 左右各 4px，支持 `unitSize` 与自定义宽高，拖动与方向键调节
- [x] 通用输入框 `src/ui/widgets/TextField.ts`：按 `GuiTextField` 纯色矩形还原（外框 `#A0A0A0`、内部黑、文本 `#E0E0E0`、反色选中），支持 `unitSize`、自定义宽高与 placeholder
- [x] 创建世界页按 MCPE 0.11.1 解析种子：默认取页面打开时的 Unix 秒数，数字前缀优先，其余按 UTF-8 字节计算 32 位哈希
- [x] 世界选择页：单人游戏进入真实存档列表，支持滚动、选中、双击或按 Enter 进入；空列表提示创建世界
- [x] 选项页背景：无世界时平铺 `options_background.png`（16×16，32 GUI 像素一格，75% 黑遮罩）；游戏中保留世界并压暗
- [x] 世界名与最近游玩时间保存为独立元数据，列表支持重命名和确认删除
- [ ] 输入框还可以用在触屏设置页（如安全区数值）

## 触屏交互（待做）

- [x] 触摸设备切换物品栏物品：点按或按住横向拖动 hotbar 格子切换选中槽位；快捷栏层级高于视角层，不会误触挖/放
- [x] 触屏挖掘手感：短按放置；手指停住 250ms 即破坏（不必抬手），拖动视角后停下来也会开挖，继续拖动再停住则挖下一块；拖动按「离起点距离 > 15px」判定，慢速拖动不会误判成点按；补 `touchcancel` 与暂停时的手势清理
- [x] 触屏背包入口与目录滑动、点按取放
- [ ] 触屏设置项「安全区大小」：用滑条调整 HUD 边距（当前 `TouchControls` 的边距是写死的 `20*scale` / `12*scale`），调整结果走设置库持久化

## 主菜单全景（进行中）

- [x] 旋转天空盒：`CubeTexture` 六面 + 相机绕 Y 轴旋转，初始朝向 `panorama_0`，速度 2°/s（原版 `-panoramaTimer * 0.1`）
- [x] 复刻原版渲染管线：120° 视场渲染到 256² 缓冲 → 取中间 240/256 → 模糊放大到屏幕；俯仰 `20° + 25°·sin(timer/400)` 缓慢摆动
- [x] 主菜单叠加原版两层渐变：顶部白 50% → 透明、透明 → 底部黑 50%；暂停菜单仍用 60% 黑底压暗
- [ ] 标题 logo / 黄色 splash / 版本号仍为自绘 HTML，未逐像素对齐原版布局

## 世界存档

- [x] IndexedDB 多槽位，每个世界独立 ID；移除旧单槽位，保留已有多槽位世界
- [x] 世界选择界面：创建 / 选择 / 重命名 / 删除存档，按最近游玩时间排序
- [x] 存档数据：种子、玩家位置与朝向、已生成区块（包括空区块）的完整方块快照；使用方块名调色板和游程编码
- [x] 导出选中世界或全部世界为 gzip 压缩的 `.webcraft` 文件；导入为独立副本
- [x] 暂停菜单的 "Save and Quit to Title" 等待事务提交后退出；失败留在暂停菜单，可重试
- [ ] 实体持久化
- [ ] 加载中场景（LoadingScene）承接存档读取与区块生成，避免阻塞主线程卡死
- [ ] 世界截图缩略图、重建世界
