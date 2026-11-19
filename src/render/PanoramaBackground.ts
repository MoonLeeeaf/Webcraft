import * as THREE from 'three'
import { PANORAMA_TEXTURES } from '@/config/assets'
import type { Renderer } from './Renderer'

/**
 * 主菜单的旋转全景天空盒，按 Java 1.12.2 `GuiMainMenu` 的管线还原：
 *
 * 1. 用 120° 视场渲染到 256×256 的离屏缓冲（原版开 64 次累积采样做抗锯齿，这里用线性过滤）。
 * 2. 原版显示时只取缓冲中间 240/256，长边视野因此约 116.7°；短边再按屏幕比例裁。
 * 3. 原版对缓冲做 7 次 3 抽样模糊（σ≈2.2 缓冲像素），这里合成一次 5 抽样近似。
 * 4. 相机水平匀速旋转 2°/s，同时俯仰 20° + 25°·sin(timer/400) 缓慢摆动。
 *
 * 素材是 `textures/gui/title/background/panorama_0-5.png`。
 * three.js 的 CubeTexture 按 [+X, -X, +Y, -Y, +Z, -Z] 取图，与原版六个面的对应关系是
 * [1, 3, 4, 5, 0, 2]。相机初始 yaw 为 180°（正对 panorama_0），对应原版的初始朝向。
 */
const FACE_ORDER = [1, 3, 4, 5, 0, 2] as const

/** 原版：gluPerspective(120, 1)，渲染到 256² 缓冲 */
const BUFFER_SIZE = 256
const BUFFER_FOV = 120

/** 原版显示时只采样缓冲中间 240/256（留出边缘余量，避免模糊把边界带进画面） */
const CROP = 240 / 256

/** 原版 panoramaTimer 每 tick +1，20 tick/s；旋转 0.1°/tick = 2°/s */
const TICKS_PER_SECOND = 20
const YAW_PER_TICK = 0.1

/** 俯仰：20° + sin(timer / 400) · 25°，timer 单位是 tick */
const PITCH_BASE = 20
const PITCH_SWING = 25
const PITCH_PERIOD_DIVISOR = 400

/** 7 次 3 抽样盒式模糊叠加后 σ≈2.16 个缓冲像素 */
const BLUR_SIGMA = 2.16

/** 贴图加载完成前的底色（和游戏里的天空一致） */
const SKY_COLOR = 0x87ceeb

const BLIT_VERT = /* glsl */ `
varying vec2 vUv;

void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
}
`

const BLIT_FRAG = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec4 uvRect;
uniform vec2 blurStep;
varying vec2 vUv;

void main() {
    vec2 uv = uvRect.xy + vUv * uvRect.zw;

    // 原版的模糊只沿缓冲的一个轴进行，5 抽样二项式核近似 7 次 3 抽样
    vec4 color =
        texture2D(tDiffuse, uv) * 6.0 +
        (texture2D(tDiffuse, uv + vec2(0.0, blurStep.y)) +
         texture2D(tDiffuse, uv - vec2(0.0, blurStep.y))) * 4.0 +
        (texture2D(tDiffuse, uv + vec2(0.0, blurStep.y * 2.0)) +
         texture2D(tDiffuse, uv - vec2(0.0, blurStep.y * 2.0)));

    gl_FragColor = color / 16.0;

    #include <colorspace_fragment>
}
`

export class PanoramaBackground {
    private readonly scene = new THREE.Scene()
    private readonly camera = new THREE.PerspectiveCamera(BUFFER_FOV, 1, 0.05, 10)
    private readonly texture: THREE.CubeTexture

    /** 原版离屏缓冲：先把全景渲染到这里，再模糊放大到屏幕 */
    private readonly target: THREE.WebGLRenderTarget

    private readonly blitScene = new THREE.Scene()
    private readonly blitCamera = new THREE.Camera()
    private readonly blitGeometry = new THREE.PlaneGeometry(2, 2)
    private readonly blitMaterial: THREE.ShaderMaterial

    /** 从进入主菜单开始累计的秒数 */
    private time = 0

    constructor() {
        this.scene.background = new THREE.Color(SKY_COLOR)

        this.target = new THREE.WebGLRenderTarget(BUFFER_SIZE, BUFFER_SIZE, {
            minFilter: THREE.LinearFilter,
            magFilter: THREE.LinearFilter,
            depthBuffer: false,
            stencilBuffer: false,
        })

        this.blitMaterial = new THREE.ShaderMaterial({
            uniforms: {
                tDiffuse: { value: this.target.texture },
                uvRect: { value: new THREE.Vector4(0, 0, 1, 1) },
                blurStep: { value: new THREE.Vector2(0, BLUR_SIGMA / BUFFER_SIZE) },
            },
            vertexShader: BLIT_VERT,
            fragmentShader: BLIT_FRAG,
            depthTest: false,
            depthWrite: false,
        })

        const quad = new THREE.Mesh(this.blitGeometry, this.blitMaterial)
        quad.frustumCulled = false
        this.blitScene.add(quad)

        this.texture = new THREE.CubeTextureLoader().load(
            FACE_ORDER.map((i) => `${PANORAMA_TEXTURES}/panorama_${i}.png`),
            () => {
                // 6 张都到齐才换上去，避免先闪一下全黑或局部缺失
                this.scene.background = this.texture
            },
            undefined,
            (err) => console.warn('[panorama] 主菜单全景图加载失败', err)
        )
        this.texture.colorSpace = THREE.SRGBColorSpace
    }

    render(renderer: Renderer, frameDt: number) {
        const gl = renderer.renderer

        // 切标签页回来时 frameDt 会很大，钳一下避免全景瞬间跳过去一大截
        this.time += Math.min(frameDt, 100) / 1000
        this.updateCamera()

        gl.setRenderTarget(this.target)
        gl.render(this.scene, this.camera)
        gl.setRenderTarget(null)

        this.updateBlit(renderer.aspect)
        gl.render(this.blitScene, this.blitCamera)
    }

    dispose() {
        this.texture.dispose()
        this.scene.background = null
        this.target.dispose()
        this.blitGeometry.dispose()
        this.blitMaterial.dispose()
    }

    private updateCamera() {
        const timer = this.time * TICKS_PER_SECOND

        // 原版：先 rotate(180°, X) + rotate(90°, Z) 立正，再 rotate(-timer·0.1, Y)；
        // 这里把基准朝向并进 CubeTexture 的面顺序，直接让相机从 180° 开始转。
        const yaw = 180 + timer * YAW_PER_TICK
        const pitch = PITCH_BASE + PITCH_SWING * Math.sin(timer / PITCH_PERIOD_DIVISOR)

        this.camera.rotation.set(
            -THREE.MathUtils.degToRad(pitch),
            THREE.MathUtils.degToRad(yaw),
            0,
            'YXZ'
        )
    }

    /** 按屏幕比例裁剪离屏缓冲：长边取中间 240/256，短边按比例 */
    private updateBlit(aspect: number) {
        const scaleX = aspect >= 1 ? CROP : CROP * aspect
        const scaleY = aspect >= 1 ? CROP / aspect : CROP

        this.blitMaterial.uniforms.uvRect.value.set(
            (1 - scaleX) / 2,
            (1 - scaleY) / 2,
            scaleX,
            scaleY
        )
    }
}
