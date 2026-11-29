import { registry } from '../BlockRegistry'
import { CrossBlock } from './CrossBlock'

export abstract class DoublePlantBlock extends CrossBlock {
    protected abstract readonly counterpartName: string

    protected get counterpartId(): number {
        return registry.getByName(this.counterpartName)?.id ?? 0
    }
}
