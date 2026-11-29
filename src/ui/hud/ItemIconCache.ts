import * as THREE from 'three'
import { registry } from '@/world/BlockRegistry'
import { SlabBlock } from '@/world/blocks/SlabBlock'
import { StairBlock } from '@/world/blocks/StairBlock'
import { OakFenceBlock } from '@/world/blocks/OakFenceBlock'
import { OakFenceGateBlock } from '@/world/blocks/OakFenceGateBlock'
import { GlassPaneBlock } from '@/world/blocks/GlassPaneBlock'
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

        const makeMaterial = (face: 'side' | 'top' | 'bottom') => {
            const source = this.gameRenderer.getMaterial(block.getMaterial(face).key) as THREE.MeshBasicMaterial
            return new THREE.MeshLambertMaterial({ map: source.map, color: source.color, side: source.side,
                alphaTest: source.alphaTest, transparent: source.transparent, depthWrite: source.depthWrite })
        }
        const side = makeMaterial('side')
        const shaped = block instanceof SlabBlock || block instanceof StairBlock || block instanceof OakFenceBlock ||
            block instanceof OakFenceGateBlock || block instanceof GlassPaneBlock
        const flat = block.renderType === 'CROSS' || (block.renderType === 'CUSTOM' && !shaped)
        const materials = flat ? [side] : [side, makeMaterial('top'), makeMaterial('bottom')]

        if (flat) {
            this.iconCamera.position.set(0, 0, 3)
            this.iconCamera.rotation.set(0, 0, 0)
        } else {
            this.iconCamera.position.set(2, 2, 2)
            this.iconCamera.lookAt(0, 0, 0)
        }

        const model = new THREE.Group()
        const geometries = shaped ? block.getModelBoxes(0).map(box => {
            const geo = new THREE.BoxGeometry(1.4 * (box.x1 - box.x0), 1.4 * (box.y1 - box.y0), 1.4 * (box.z1 - box.z0))
            geo.translate(0.7 * (box.x0 + box.x1 - 1), 0.7 * (box.y0 + box.y1 - 1), 0.7 * (box.z0 + box.z1 - 1))
            return geo
        }) : [flat ? new THREE.PlaneGeometry(1.6, 1.6) : new THREE.BoxGeometry(1.4, 1.4, 1.4)]
        for (const geo of geometries) {
            model.add(new THREE.Mesh(geo, flat ? side : [side, side, materials[1], materials[2], side, side]))
        }
        model.rotation.x = Math.PI / 6
        model.rotation.y = -Math.PI / 4

        this.iconScene.add(model)
        this.iconRenderer.render(this.iconScene, this.iconCamera)

        this.iconScene.remove(model)
        for (const geo of geometries) geo.dispose()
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
