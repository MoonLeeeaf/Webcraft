export function createButton(text: string, onClick: () => void): HTMLButtonElement {
    const btn = document.createElement('button')
    btn.className = 'mc-button'
    btn.textContent = text
    btn.addEventListener('click', onClick)
    return btn
}

export function createTitle(text: string, fontSize = '32px', marginBottom = '40px'): HTMLDivElement {
    const title = document.createElement('div')
    title.className = 'menu-title'
    title.textContent = text
    title.style.fontSize = fontSize
    title.style.marginBottom = marginBottom
    return title
}
