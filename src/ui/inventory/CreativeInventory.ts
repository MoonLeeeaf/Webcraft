import { registry } from '@/world/BlockRegistry'
import { DoublePlantUpperBlock } from '@/world/blocks/DoublePlantUpperBlock'
import type { Hotbar } from '@/ui/hud/Hotbar'
import type { ItemIconCache } from '@/ui/hud/ItemIconCache'
import { BLOCK_TEXTURES } from '@/config/assets'

const COLUMNS = 9
const ROWS = 5

/** Java's creative catalog is a source of copies; only the hotbar holds actual slots. */
export class CreativeInventory {
    private readonly root = document.createElement('div')
    private readonly search = document.createElement('input')
    private readonly grid = document.createElement('div')
    private readonly hotbarRow = document.createElement('div')
    private readonly scroll = document.createElement('input')
    private readonly scrollThumb = document.createElement('span')
    private readonly cursor = document.createElement('img')
    private readonly status = document.createElement('span')
    private readonly catalog = registry.getAllBlocks().filter(block => block.id !== 0 && !(block instanceof DoublePlantUpperBlock))
    private results = this.catalog
    private held = 0
    private target?: HTMLButtonElement

    constructor(private hotbar: Hotbar, private icons: ItemIconCache, private close: () => void, private onChange: () => void) {
        this.root.className = 'creative-overlay'
        this.root.setAttribute('role', 'dialog')
        this.root.setAttribute('aria-modal', 'true')
        this.root.setAttribute('aria-label', 'Creative inventory')

        const panel = document.createElement('div')
        panel.className = 'creative-panel'
        const frame = document.createElement('div')
        frame.className = 'creative-frame'
        const header = document.createElement('header')
        const title = document.createElement('strong')
        title.textContent = 'Building Blocks'
        const closeButton = this.button('×', 'Close inventory', close)
        header.append(title, closeButton)

        this.search.type = 'search'
        this.search.placeholder = 'Search blocks…'
        this.search.maxLength = 50
        this.search.setAttribute('aria-label', 'Search blocks')
        this.search.addEventListener('input', () => {
            const query = this.search.value.trim().toLowerCase().replaceAll(' ', '_')
            this.results = this.catalog.filter(block => block.key.includes(query))
            this.scroll.value = '0'
            this.renderCatalog()
        })

        const setTab = (searching: boolean) => {
            panel.classList.toggle('creative-panel--search', searching)
            blocksTab.setAttribute('aria-pressed', String(!searching))
            searchTab.setAttribute('aria-pressed', String(searching))
            title.textContent = searching ? 'Search Items' : 'Building Blocks'
            this.search.hidden = !searching
            this.search.value = ''
            this.results = this.catalog
            this.scroll.value = '0'
            this.renderCatalog()
            if (searching) this.search.focus()
        }
        const blocksTab = this.button('', 'Building Blocks', () => setTab(false))
        blocksTab.className = 'creative-tab creative-tab--blocks'
        blocksTab.setAttribute('aria-pressed', 'true')
        const brick = document.createElement('img')
        brick.src = `${BLOCK_TEXTURES}/brick.png`
        brick.alt = ''
        blocksTab.append(brick)
        const searchTab = this.button('', 'Search Items', () => setTab(true))
        searchTab.className = 'creative-tab creative-tab--search'
        searchTab.setAttribute('aria-pressed', 'false')
        this.search.hidden = true

        const catalog = document.createElement('div')
        catalog.className = 'creative-catalog'
        this.grid.className = 'creative-grid'
        this.grid.setAttribute('aria-label', 'Block catalog')
        this.scroll.type = 'range'
        this.scroll.min = '0'
        this.scroll.value = '0'
        this.scroll.setAttribute('aria-label', 'Catalog scroll')
        this.scroll.addEventListener('input', () => this.renderCatalog())
        const scrollbar = document.createElement('div')
        scrollbar.className = 'creative-scrollbar'
        this.scrollThumb.className = 'creative-scroll-thumb'
        this.scrollThumb.setAttribute('aria-hidden', 'true')
        scrollbar.append(this.scroll, this.scrollThumb)
        catalog.append(this.grid, scrollbar)
        catalog.addEventListener('wheel', event => {
            if (!event.deltaY || this.scroll.disabled) return
            event.preventDefault()
            this.slide(Math.sign(event.deltaY))
        }, { passive: false })
        // Vertical swipe scrolls by rows; a simple tap still picks up a block.
        let touchY: number | undefined
        let swiped = false
        this.grid.addEventListener('pointerdown', event => {
            if (event.pointerType === 'touch') { touchY = event.clientY; swiped = false }
        })
        this.grid.addEventListener('pointermove', event => {
            if (event.pointerType !== 'touch' || touchY === undefined || Math.abs(event.clientY - touchY) < 24) return
            if (!swiped) this.grid.setPointerCapture(event.pointerId)
            this.slide(Math.sign(touchY - event.clientY))
            touchY = event.clientY
            swiped = true
        })
        this.grid.addEventListener('pointerup', () => { touchY = undefined })
        this.grid.addEventListener('pointercancel', () => { touchY = undefined })
        this.grid.addEventListener('click', event => {
            if (!swiped) return
            swiped = false
            if (event instanceof PointerEvent && event.pointerType !== 'touch') return
            event.stopImmediatePropagation()
        }, true)

        this.hotbarRow.className = 'creative-grid creative-hotbar'
        this.hotbarRow.setAttribute('aria-label', 'Hotbar')
        const footer = document.createElement('footer')
        this.status.setAttribute('role', 'status')
        const discard = this.button('Discard', 'Discard held block', () => this.setHeld(0))
        footer.append(this.status, discard)
        panel.append(blocksTab, searchTab, header, this.search, catalog, this.hotbarRow)
        frame.append(panel, footer)

        this.cursor.className = 'creative-cursor'
        this.cursor.alt = ''
        this.root.append(frame, this.cursor)
        this.root.addEventListener('pointermove', this.moveCursor)
        this.root.addEventListener('pointerdown', this.moveCursor)
        this.root.addEventListener('contextmenu', event => event.preventDefault())
        this.root.addEventListener('pointerdown', event => {
            if (event.target === this.root) this.setHeld(0)
        })
        this.renderCatalog()
        this.renderHotbar()
        this.setHeld(0)
    }

    mount() {
        document.body.append(this.root)
        document.addEventListener('keydown', this.onKeyDown)
        this.root.querySelector('button')?.focus()
    }

    dispose() {
        document.removeEventListener('keydown', this.onKeyDown)
        this.root.remove()
    }

    private button(text: string, label: string, activate?: (event: MouseEvent) => void) {
        const button = document.createElement('button')
        button.type = 'button'
        button.textContent = text
        button.setAttribute('aria-label', label)
        if (activate) button.addEventListener('click', activate)
        return button
    }

    private name(id: number) {
        return registry.get(id)?.name.replaceAll('_', ' ') ?? 'Empty'
    }

    private slot(id: number, label: string, activate?: () => void) {
        const button = this.button('', label, activate)
        button.className = 'creative-slot'
        button.disabled = !activate
        button.title = label
        if (id) {
            const img = document.createElement('img')
            img.src = this.icons.get(id)
            img.alt = ''
            button.append(img)
        }
        button.addEventListener('pointerenter', () => { this.target = button })
        button.addEventListener('pointerleave', () => { if (this.target === button) this.target = undefined })
        return button
    }

    private slide(delta: number) {
        this.scroll.value = String(Number(this.scroll.value) + delta)
        this.renderCatalog()
    }

    private renderCatalog() {
        const max = Math.max(0, Math.ceil(this.results.length / COLUMNS) - ROWS)
        this.scroll.max = String(max)
        this.scroll.disabled = !max
        const row = Number(this.scroll.value)
        this.scrollThumb.style.setProperty('--scroll-offset', String(max ? Math.floor(95 * row / max) : 0))
        const offset = row * COLUMNS
        this.grid.replaceChildren(...Array.from({ length: COLUMNS * ROWS }, (_, index) => {
            const block = this.results[offset + index]
            if (!block) return this.slot(0, 'Empty catalog slot')
            const cell = this.slot(block.id, this.name(block.id), () => this.setHeld(block.id))
            cell.dataset.block = String(block.id)
            cell.addEventListener('auxclick', event => {
                if (event.button === 1) this.setHeld(block.id)
            })
            return cell
        }))
    }

    private renderHotbar() {
        this.hotbarRow.replaceChildren(...Array.from({ length: COLUMNS }, (_, index) =>
            this.slot(this.hotbar.getSlot(index), `${index + 1}: ${this.name(this.hotbar.getSlot(index))}`, () => {
                const previous = this.hotbar.getSlot(index)
                this.writeSlot(index, this.held)
                this.setHeld(previous)
                this.hotbarRow.querySelectorAll('button')[index]?.focus()
            })
        ))
    }

    private writeSlot(index: number, id: number) {
        if (this.hotbar.getSlot(index) === id) return
        this.hotbar.setSlot(index, id)
        this.renderHotbar()
        this.onChange()
    }

    private setHeld(id: number) {
        this.held = id
        this.cursor.hidden = !id
        if (id) this.cursor.src = this.icons.get(id)
        this.status.textContent = id ? `Holding: ${this.name(id)}` : 'Pick a block, then tap a hotbar slot.'
    }

    private moveCursor = (event: PointerEvent) => {
        this.cursor.style.left = `${event.clientX + 8}px`
        this.cursor.style.top = `${event.clientY + 8}px`
        this.cursor.classList.toggle('creative-cursor--touch', event.pointerType === 'touch')
    }

    private onKeyDown = (event: KeyboardEvent) => {
        if (event.defaultPrevented || event.isComposing) return
        const searching = document.activeElement === this.search
        if (event.code === 'Escape' || (event.code === 'KeyE' && !searching && !event.ctrlKey && !event.metaKey && !event.altKey)) {
            event.preventDefault()
            if (!event.repeat) this.close()
            return
        }
        if (event.code === 'Tab') {
            const controls = this.root.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled)')
            const first = controls[0], last = controls[controls.length - 1]
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
            return
        }
        if (searching || event.ctrlKey || event.metaKey || event.altKey || !/^Digit[1-9]$/.test(event.code)) return
        const target = this.target?.isConnected ? this.target : document.activeElement
        const id = (target instanceof HTMLElement ? Number(target.dataset.block) : 0) || this.held
        if (id) this.writeSlot(Number(event.code.slice(-1)) - 1, id)
        event.preventDefault()
    }
}
