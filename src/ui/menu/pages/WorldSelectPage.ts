import { SaveManager, type WorldSession, type WorldSummary } from '@/save/SaveManager'
import { exportBackup, importBackup } from '@/save/WorldBackup'
import { TextField } from '@/ui/widgets/TextField'
import { MenuPage } from '../MenuPage'
import { MenuPageStack } from '../MenuPageStack'
import { CreateWorldPage } from './CreateWorldPage'
import { createButton, createTitle } from './helpers'

const playedAt = new Intl.DateTimeFormat(undefined, { dateStyle: 'short', timeStyle: 'short' })

export class WorldSelectPage extends MenuPage {
    private list!: HTMLDivElement
    private status!: HTMLDivElement
    private play!: HTMLButtonElement
    private edit!: HTMLButtonElement
    private remove!: HTMLButtonElement
    private exportSelected!: HTMLButtonElement
    private exportAll!: HTMLButtonElement
    private controls!: HTMLDivElement
    private selected?: WorldSummary
    private rows = new Map<string, HTMLButtonElement>()
    private refreshId = 0
    private busy = false

    constructor(private stack: MenuPageStack, private onPlay: (session: WorldSession) => void) {
        super()
    }

    build() {
        this.element.classList.add('menu-screen--options', 'world-select')
        const title = createTitle('Select World', '20px', '0')
        this.list = document.createElement('div')
        this.list.className = 'world-select__list'
        this.list.setAttribute('role', 'group')
        this.list.setAttribute('aria-label', 'Saved worlds')
        this.status = document.createElement('div')
        this.status.className = 'menu-status'
        this.status.setAttribute('role', 'status')

        this.play = createButton('Play Selected World', () => this.join())
        this.edit = createButton('Edit', () => this.manage('edit'))
        this.remove = createButton('Delete', () => this.manage('delete'))
        const create = createButton('Create New World', () => this.stack.push(new CreateWorldPage(this.stack, this.onPlay)))
        const cancel = createButton('Cancel', () => this.stack.pop())
        const file = document.createElement('input')
        file.type = 'file'
        file.accept = '.webcraft,application/gzip'
        file.hidden = true
        file.addEventListener('change', () => {
            const backup = file.files?.[0]
            file.value = ''
            if (backup) void this.importFile(backup)
        })
        this.exportSelected = createButton('Export World', () => {
            if (this.selected) void this.download(this.selected)
        })
        this.exportAll = createButton('Export All', () => this.download())
        const importButton = createButton('Import', () => file.click())
        this.controls = document.createElement('div')
        this.controls.className = 'world-select__controls'
        this.play.classList.add('world-select__wide')
        create.classList.add('world-select__wide')
        this.controls.append(this.play, create, this.edit, this.remove, cancel, this.exportSelected, this.exportAll, importButton)
        this.element.append(title, this.list, this.status, this.controls, file)
    }

    async onOpen() { await this.refreshWorlds() }

    private async refreshWorlds(message?: string) {
        const refresh = ++this.refreshId
        const previousId = this.selected?.id
        this.rows.clear()
        this.list.replaceChildren()
        this.select()
        this.status.textContent = 'Loading worlds…'
        try {
            const worlds = await SaveManager.list()
            if (refresh !== this.refreshId) return
            this.status.textContent = message ?? (worlds.length ? '' : 'No saved worlds. Create one to get started.')
            for (const world of worlds) this.addRow(world)
            this.select(worlds.find(world => world.id === previousId))
        } catch (error) {
            console.error(error)
            if (refresh === this.refreshId) this.status.textContent = 'Could not read saved worlds. Reopen this screen to retry.'
        }
    }

    onClose() {
        this.refreshId++
    }

    private addRow(world: WorldSummary) {
        const row = document.createElement('button')
        row.disabled = this.busy
        row.className = 'world-select__row'
        const icon = document.createElement('span')
        icon.className = 'world-select__icon'
        icon.setAttribute('aria-hidden', 'true')
        const labels = document.createElement('span')
        const name = document.createElement('strong')
        name.textContent = world.name
        const details = document.createElement('span')
        details.textContent = `Last played: ${playedAt.format(world.timestamp)}`
        const mode = document.createElement('span')
        mode.textContent = 'Creative · Webcraft'
        labels.append(name, details, mode)
        row.append(icon, labels)
        row.addEventListener('click', () => this.select(world))
        row.addEventListener('dblclick', () => this.join())
        row.addEventListener('keydown', event => {
            if (event.key !== 'Enter' || this.busy) return
            event.preventDefault()
            this.select(world)
            void this.join()
        })
        this.rows.set(world.id, row)
        this.list.append(row)
    }

    private select(world?: WorldSummary) {
        this.selected = world
        for (const [id, row] of this.rows) row.setAttribute('aria-pressed', String(id === world?.id))
        this.play.disabled = this.edit.disabled = this.remove.disabled = this.exportSelected.disabled = this.busy || !world
        this.exportAll.disabled = this.busy || !this.rows.size
    }

    private async join() {
        if (!this.selected || this.play.disabled) return
        const id = this.selected.id
        this.lock(true)
        this.status.textContent = 'Loading world…'
        let session: WorldSession
        try {
            session = await SaveManager.load(id)
        } catch (error) {
            console.error(error)
            this.status.textContent = 'Could not open the world. Please try again.'
            this.lock(false)
            return
        }
        this.onPlay(session)
    }

    private lock(locked: boolean) {
        this.busy = locked
        this.element.querySelectorAll('button').forEach(button => { button.disabled = locked })
        if (!locked) this.select(this.selected)
    }

    private async download(world?: WorldSummary) {
        if (this.busy) return
        this.lock(true)
        this.status.textContent = 'Preparing backup…'
        try {
            const blob = await exportBackup(world?.id)
            const url = URL.createObjectURL(blob)
            const link = document.createElement('a')
            link.href = url
            link.download = world ? `${world.name.replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_')}.webcraft` : 'webcraft-all-worlds.webcraft'
            this.element.append(link)
            link.click()
            link.remove()
            window.setTimeout(() => URL.revokeObjectURL(url), 30000)
            this.status.textContent = 'Backup download started.'
        } catch (error) {
            console.error(error)
            this.status.textContent = error instanceof Error ? error.message : 'Could not export the backup.'
        } finally {
            this.lock(false)
        }
    }

    private async importFile(file: File) {
        if (this.busy) return
        this.lock(true)
        this.status.textContent = 'Importing backup…'
        try {
            const count = await importBackup(file)
            await this.refreshWorlds(`Imported ${count} ${count === 1 ? 'world' : 'worlds'}.`)
        } catch (error) {
            console.error(error)
            this.status.textContent = error instanceof Error ? error.message : 'Could not import the backup.'
        } finally {
            this.lock(false)
        }
    }

    private manage(action: 'edit' | 'delete') {
        if (!this.selected) return
        this.stack.push(new ManageWorldPage(this.stack, this.selected, action))
    }
}

class ManageWorldPage extends MenuPage {
    constructor(private stack: MenuPageStack, private world: WorldSummary, private action: 'edit' | 'delete') {
        super()
    }

    build() {
        this.element.classList.add('menu-screen--options', 'world-manage')
        const deleting = this.action === 'delete'
        this.element.append(createTitle(deleting ? 'Delete World?' : 'Edit World', '24px', '20px'))
        const status = document.createElement('div')
        status.className = 'menu-status'
        status.setAttribute('role', 'status')
        let name: TextField | undefined
        if (deleting) {
            const message = document.createElement('p')
            message.textContent = `“${this.world.name}” will be permanently deleted.`
            this.element.append(message)
        } else {
            name = new TextField({ value: this.world.name, onSubmit: () => apply.click() })
            this.element.append(name.element)
        }
        const apply = createButton(deleting ? 'Delete' : 'Save', async () => {
            const value = name?.value.trim()
            if (!deleting && !value) {
                status.textContent = 'Enter a world name.'
                return
            }
            apply.disabled = cancel.disabled = true
            try {
                if (deleting) await SaveManager.delete(this.world.id)
                else await SaveManager.rename(this.world.id, value!)
            } catch (error) {
                console.error(error)
                status.textContent = 'Could not update the world. Please try again.'
                apply.disabled = cancel.disabled = false
                return
            }
            this.stack.pop()
        })
        const cancel = createButton('Cancel', () => this.stack.pop())
        this.element.append(apply, cancel, status)
    }
}
