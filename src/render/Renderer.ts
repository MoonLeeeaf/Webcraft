import * as THREE from 'three'
import { registry } from '@/world/BlockRegistry'
import { MaterialDesc } from '@/world/blocks/MaterialDesc'
import { CHUNK_SIZE } from '@/config/constants'
import { BLOCK_TEXTURES } from '@/config/assets'

export class Renderer {
    scene: THREE.Scene
    camera: THREE.PerspectiveCamera
    renderer: THREE.WebGLRenderer
    private materials = new Map<string, THREE.Material>()

    constructor(container: HTMLElement) {
        this.renderer = new THREE.WebGLRenderer({ antialias: false })
        this.renderer.outputColorSpace = THREE.SRGBColorSpace
        this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
        this.renderer.setSize(container.clientWidth, container.clientHeight)
        this.renderer.setClearColor(0x87ceeb)
        container.appendChild(this.renderer.domElement)

        this.scene = new THREE.Scene()
        this.scene.fog = new THREE.Fog(0x87ceeb, 40, 100)

        this.camera = new THREE.PerspectiveCamera(
            70, container.clientWidth / container.clientHeight, 0.1, 500
        )

        const sun = new THREE.DirectionalLight(0xffffff, 1.0)
        sun.position.set(50, 100, 30)
        this.scene.add(sun)
        this.scene.add(new THREE.AmbientLight(0xffffff, 0.8))

        window.addEventListener('resize', this.onResize)
    }

    async preloadMaterials(): Promise<void> {
        const descs = new Map<string, MaterialDesc>()

        // 1. 从注册表收集所有描述符
        for (const block of registry.getAllBlocks()) {
            for (const face of ['top', 'bottom', 'side'] as const) {
                const desc = block.getMaterial(face)
                if (desc.key) {
                    descs.set(desc.key, desc)
                }
            }
        }

        // 2. 统一处理所有描述符
        const tasks: Promise<void>[] = []
        for (const [key, desc] of descs) {
            if (desc.type === 'simple') {
                tasks.push(this.loadSimpleMaterial(key, desc))
            } else {
                tasks.push(this.loadCompositeMaterial(key, desc))
            }
        }

        await Promise.all(tasks)
    }

    private loadSimpleMaterial(key: string, desc: Extract<MaterialDesc, { type: 'simple' }>): Promise<void> {
        return new Promise((resolve) => {
            const url = `${BLOCK_TEXTURES}/${desc.texture}.png`
            new THREE.TextureLoader().load(url, (texture) => {
                this.applyTextureSettings(texture)

                const mat = new THREE.MeshLambertMaterial({
                    map: texture,
                    vertexColors: true,
                    side: desc.doubleSide ? THREE.DoubleSide : THREE.FrontSide,
                    alphaTest: desc.alphaTest ?? 0,
                    transparent: desc.transparent ?? false,
                    depthWrite: desc.depthWrite ?? !desc.transparent,
                })

                if (desc.color !== undefined) {
                    mat.color.setHex(desc.color)
                }

                this.materials.set(key, mat)
                resolve()
            }, undefined, (err) => {
                // 缺贴图时不能一直卡在加载中；用紫黑格兜底
                console.warn(`[Renderer] 贴图加载失败：${url}`, err)
                this.materials.set(key, this.createMissingMaterial())
                resolve()
            })
        })
    }

    private loadCompositeMaterial(key: string, desc: Extract<MaterialDesc, { type: 'composite' }>): Promise<void> {
        return new Promise((resolve) => {
            const baseImg = new Image()
            const overlayImg = new Image()
            let loaded = 0
            let failed = false

            const onLoad = () => {
                if (failed) return
                loaded++
                if (loaded < 2) return

                const canvas = document.createElement('canvas')
                canvas.width = 16
                canvas.height = 16
                const ctx = canvas.getContext('2d')!
                ctx.drawImage(baseImg, 0, 0)

                const tempCanvas = document.createElement('canvas')
                tempCanvas.width = 16
                tempCanvas.height = 16
                const tempCtx = tempCanvas.getContext('2d')!
                tempCtx.drawImage(overlayImg, 0, 0)
                tempCtx.globalCompositeOperation = 'source-in'
                tempCtx.fillStyle = `#${desc.color.toString(16).padStart(6, '0')}`
                tempCtx.fillRect(0, 0, 16, 16)
                ctx.drawImage(tempCanvas, 0, 0)

                const texture = new THREE.CanvasTexture(canvas)
                this.applyTextureSettings(texture)

                const mat = new THREE.MeshLambertMaterial({
                    map: texture,
                    vertexColors: true,
                    side: THREE.FrontSide,
                })
                this.materials.set(key, mat)
                resolve()
            }

            const onError = (err: unknown) => {
                if (failed) return
                failed = true
                console.warn(`[Renderer] 合成贴图加载失败：${key}`, err)
                this.materials.set(key, this.createMissingMaterial())
                resolve()
            }

            baseImg.onload = onLoad
            overlayImg.onload = onLoad
            baseImg.onerror = onError
            overlayImg.onerror = onError
            baseImg.src = `${BLOCK_TEXTURES}/${desc.base}.png`
            overlayImg.src = `${BLOCK_TEXTURES}/${desc.overlay}.png`
        })
    }

    private applyTextureSettings(texture: THREE.Texture): void {
        texture.magFilter = THREE.NearestFilter
        texture.minFilter = THREE.NearestFilter
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        texture.colorSpace = THREE.SRGBColorSpace
    }

    getMaterial(key: string): THREE.Material {
        const mat = this.materials.get(key)
        if (!mat) {
            console.warn(`[Renderer] 材质 ${key} 没找到！使用 Missing Texture。`)
            return this.createMissingMaterial()
        }
        return mat
    }

    private createMissingMaterial(): THREE.Material {
        // ... 保持你原来的紫黑块逻辑不变 ...
        const canvas = document.createElement('canvas')
        canvas.width = 16
        canvas.height = 16
        const ctx = canvas.getContext('2d')!
        for (let y = 0; y < 16; y += 8) {
            for (let x = 0; x < 16; x += 8) {
                ctx.fillStyle = ((x === 0 && y === 0) || (x === 8 && y === 8)) ? '#000000' : '#FF00FF'
                ctx.fillRect(x, y, 8, 8)
            }
        }
        const texture = new THREE.CanvasTexture(canvas)
        texture.magFilter = THREE.NearestFilter
        texture.minFilter = THREE.NearestFilter
        texture.wrapS = THREE.RepeatWrapping
        texture.wrapT = THREE.RepeatWrapping
        return new THREE.MeshLambertMaterial({ map: texture, vertexColors: true })
    }

    addChunkMesh(cx: number, cy: number, cz: number, geometries: Map<string, THREE.BufferGeometry>) {
        const group = new THREE.Group()
        group.position.set(cx * CHUNK_SIZE, cy * CHUNK_SIZE, cz * CHUNK_SIZE)

        for (const [texName, geo] of geometries) {
            const mesh = new THREE.Mesh(geo, this.getMaterial(texName))
            group.add(mesh)
        }

        this.scene.add(group)
        return group
    }

    render() {
        this.renderer.render(this.scene, this.camera)
    }

    /** 画布当前宽高比，供不带自己 resize 监听的小场景使用 */
    get aspect(): number {
        const el = this.renderer.domElement
        return el.clientWidth / Math.max(1, el.clientHeight)
    }

    private onResize = () => {
        const el = this.renderer.domElement.parentElement!
        this.camera.aspect = el.clientWidth / el.clientHeight
        this.camera.updateProjectionMatrix()
        this.renderer.setSize(el.clientWidth, el.clientHeight)
    }
}