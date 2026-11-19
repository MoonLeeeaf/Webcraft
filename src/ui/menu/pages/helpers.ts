import { gameEvents } from '@/core/EventBus'

export function createButton(text: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button')
    btn.className = 'mc-button'
    btn.textContent = text
    btn.addEventListener('click', () => {
        // 按钮音效由应用层的 SoundManager 统一播放，菜单页不持有音频状态
        gameEvents.emit('ui-sound', { name: 'click' })
        onClick()
    })
    return btn
}

/** 输入框上方的标签，宽度与 400px 的按钮/输入框对齐。 */
export function createLabel(text: string): HTMLDivElement {
    const label = document.createElement('div')
    label.className = 'menu-field-label'
    label.textContent = text
    return label
}

export function createTitle(text: string, fontSize = '32px', marginBottom = '40px'): HTMLDivElement {
    const title = document.createElement('div')
    title.className = 'menu-title'
    title.textContent = text
    title.style.fontSize = fontSize
    title.style.marginBottom = marginBottom
    return title
}
