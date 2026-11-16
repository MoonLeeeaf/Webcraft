import * as THREE from 'three'
import { registry } from '@/world/BlockRegistry'
import { Renderer } from '@/render/Renderer'

export class Hotbar {
    private renderer: Renderer
    private slots: number[] = []
    private currentIndex = 0
    private container: HTMLElement
    private selectionEl: HTMLElement
    private slotEls: HTMLElement[] = []

    private iconRenderer: THREE.WebGLRenderer
    private iconScene: THREE.Scene
    private iconCamera: THREE.OrthographicCamera
    private iconTextures = new Map<number, string>()

    constructor(renderer: Renderer, initialBlocks: number[]) {
        this.renderer = renderer
        this.slots = initialBlocks

        this.injectStyles()

        this.container = document.createElement('div')
        this.container.id = 'hotbar-container'
        
        const bg = document.createElement('div')
        bg.className = 'hotbar-bg'
        this.container.appendChild(bg)

        this.selectionEl = document.createElement('div')
        this.selectionEl.className = 'hotbar-selection'
        this.container.appendChild(this.selectionEl)

        // 【关键修改】：挂载到 #hud 里，方便主菜单时一键隐藏
        const hud = document.getElementById('hud')
        if (hud) {
            hud.appendChild(this.container)
        } else {
            document.body.appendChild(this.container)
        }

        // 初始化离屏渲染器（处理背景透明）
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

        this.buildDOM()
        this.setupInputs()
    }

    private injectStyles() {
        if (document.getElementById('hotbar-styles')) return
        const style = document.createElement('style')
        style.id = 'hotbar-styles'
        style.textContent = `
            #hotbar-container {
                position: absolute;
                bottom: 20px;
                left: 50%;
                transform: translateX(-50%);
                width: 364px;
                height: 44px;
                pointer-events: none;
                image-rendering: pixelated;
                z-index: 100;
            }
            .hotbar-bg {
                position: absolute;
                width: 182px;
                height: 22px;
                background-image: url('/gui/widgets.png');
                background-position: 0px 0px;
                background-size: 256px 256px;
                transform: scale(2);
                transform-origin: top left;
            }
            .hotbar-selection {
                position: absolute;
                top: -2px;
                left: -2px;
                width: 24px;
                height: 24px;
                background-image: url('/gui/widgets.png');
                background-position: 0px -22px;
                background-size: 256px 256px;
                transform: scale(2);
                transform-origin: top left;
                transition: left 0.05s ease-out;
                z-index: 10;
            }
            .hotbar-slot {
                position: absolute;
                top: 2px;
                width: 40px;
                height: 40px;
                display: flex;
                justify-content: center;
                align-items: center;
                z-index: 5;
            }
            .hotbar-slot img {
                width: 32px;
                height: 32px;
                image-rendering: pixelated;
                pointer-events: none;
            }
        `
        document.head.appendChild(style)
    }

    private buildDOM() {
        this.slotEls.forEach(el => el.remove())
        this.slotEls = []

        this.slots.forEach((blockId, i) => {
            const slot = document.createElement('div')
            slot.className = 'hotbar-slot'
            slot.style.left = `${(i * 40) + 2}px`

            const iconUrl = this.getBlockIcon(blockId)
            if (iconUrl) {
                const img = document.createElement('img')
                img.src = iconUrl
                slot.appendChild(img)
            }

            this.container.appendChild(slot)
            this.slotEls.push(slot)
        })

        this.updateSelection()
    }

    private getBlockIcon(blockId: number): string {
        if (this.iconTextures.has(blockId)) {
            return this.iconTextures.get(blockId)!
        }

        const block = registry.get(blockId)
        if (!block) return ''

        let geo: THREE.BufferGeometry
        let mat: THREE.Material

        const desc = block.getMaterial('side')
        const baseMat = this.renderer.getMaterial(desc.key) as THREE.MeshLambertMaterial
        
        mat = baseMat.clone()
        mat.vertexColors = false
        mat.needsUpdate = true

        if (block.renderType === 'CROSS') {
            geo = new THREE.PlaneGeometry(1.6, 1.6)
            this.iconCamera.position.set(0, 0, 3)
            this.iconCamera.rotation.set(0, 0, 0)
        } else {
            geo = new THREE.BoxGeometry(1.4, 1.4, 1.4)
            this.iconCamera.position.set(2, 2, 2)
            this.iconCamera.lookAt(0, 0, 0)
        }
        
        const mesh = new THREE.Mesh(geo, mat)
        mesh.rotation.x = Math.PI / 6
        mesh.rotation.y = -Math.PI / 4

        this.iconScene.add(mesh)
        this.iconRenderer.render(this.iconScene, this.iconCamera)
        
        this.iconScene.remove(mesh)
        geo.dispose()
        mat.dispose()

        const url = this.iconRenderer.domElement.toDataURL('image/png')
        this.iconTextures.set(blockId, url)
        return url
    }

    private setupInputs() {
        window.addEventListener('keydown', (e) => {
            if (e.code.startsWith('Digit')) {
                const num = parseInt(e.code.replace('Digit', ''))
                if (num >= 1 && num <= 9) {
                    this.setIndex(num - 1)
                }
            }
        })

        window.addEventListener('wheel', (e) => {
            if (document.pointerLockElement) {
                if (e.deltaY > 0) {
                    this.setIndex((this.currentIndex + 1) % 9)
                } else if (e.deltaY < 0) {
                    this.setIndex((this.currentIndex - 1 + 9) % 9)
                }
            }
        })
    }

    public setIndex(index: number) {
        this.currentIndex = index
        this.updateSelection()
    }

    public getSelectedBlock(): number {
        return this.slots[this.currentIndex]
    }

    private updateSelection() {
        const left = (this.currentIndex * 40) 
        this.selectionEl.style.left = `${left}px`
    }
}