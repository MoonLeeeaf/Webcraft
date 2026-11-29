import * as THREE from 'three'
import { registry } from '@/world/BlockRegistry'
import { Renderer } from '@/render/Renderer'

/**
 * 应用级共享的方块图标缓存。
 *
 * 离屏 WebGLRenderer 很贵（上下文数量有限），而且图标只与方块材质有关、
 * 与具体世界无关，所以放在应用层只创建一次，所有 Hotbar 实例共享。
 */
export class ItemIconCache {
    private iconRenderer: THREE.WebGLRenderer
    private iconScene: THREE.Scene
    private iconCamera: THREE.OrthographicCamera
    private icons = new Map<number, string>()

    constructor(private gameRenderer: Renderer) {
        this.iconRenderer = new THREE.WebGLRenderer({ alpha: true, antialias: true })
        this.iconRenderer.setSize(64, 64)
        this.iconRenderer.setClearColor(0x000000, 0)
        this.iconRenderer.outputColorSpace = THREE.SRGBColorSpace

        this.iconScene = new THREE.Scene()
        this.iconCamera = new THREE.OrthographicCamera(-1.2, 1.2, 1.2, -1.2, 0.1, 100)

        const sun = new THREE.DirectionalLight(0xffffff, 2.5)
        sun.position.set(5, 5, 5)
        this.iconScene.add(sun)
        this.iconScene.add(new THREE.AmbientLight(0xffffff, 0.8))
    }

    get(blockId: number): string {
        const cached = this.icons.get(blockId)
        if (cached !== undefined) return cached

        const block = registry.get(blockId)
        if (!block) return ''

        let geo: THREE.BufferGeometry

        const makeMaterial = (face: 'side' | 'top' | 'bottom') => {
            const source = this.gameRenderer.getMaterial(block.getMaterial(face).key) as THREE.MeshBasicMaterial
            return new THREE.MeshLambertMaterial({ map: source.map, color: source.color, side: source.side,
                alphaTest: source.alphaTest, transparent: source.transparent, depthWrite: source.depthWrite })
        }
        const side = makeMaterial('side')
        const flat = block.renderType === 'CROSS' || block.renderType === 'CUSTOM'
        const materials = flat ? [side] : [side, makeMaterial('top'), makeMaterial('bottom')]

        if (flat) {
            geo = new THREE.PlaneGeometry(1.6, 1.6)
            this.iconCamera.position.set(0, 0, 3)
            this.iconCamera.rotation.set(0, 0, 0)
        } else {
            geo = new THREE.BoxGeometry(1.4, 1.4, 1.4)
            this.iconCamera.position.set(2, 2, 2)
            this.iconCamera.lookAt(0, 0, 0)
        }

        const mesh = new THREE.Mesh(geo, materials.length === 1 ? side : [side, side, materials[1], materials[2], side, side])
        mesh.rotation.x = Math.PI / 6
        mesh.rotation.y = -Math.PI / 4

        this.iconScene.add(mesh)
        this.iconRenderer.render(this.iconScene, this.iconCamera)

        this.iconScene.remove(mesh)
        geo.dispose()
        materials.forEach(material => material.dispose())

        const url = this.iconRenderer.domElement.toDataURL('image/png')
        this.icons.set(blockId, url)
        return url
    }

    dispose(): void {
        this.icons.clear()
        this.iconRenderer.dispose()
        this.iconRenderer.domElement.remove()
    }
}
