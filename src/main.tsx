import { defineAddon } from '@pulsesync/addon-sdk'

import addonConfig from '../addon.config.mjs'
import { settings } from './settings'

// ── Типы ───────────────────────────────────────────────────────────────────────

type Settings = ReturnType<typeof settings.store>

// ── Константы ──────────────────────────────────────────────────────────────────

const STYLE_ID = 'cd-animations-style'
const TOAST_ANIMATION_CSS = `
@keyframes cd-slideIn {
    from { transform: translateX(400px); opacity: 0; }
    to   { transform: translateX(0);     opacity: 1; }
}
@keyframes cd-slideOut {
    from { transform: translateX(0);     opacity: 1; }
    to   { transform: translateX(400px); opacity: 0; }
}
.cover-download-button {
    position: absolute;
    top: 16px;
    left: 16px;
    z-index: 9999;
    background-color: rgba(26, 26, 26, 0.9);
    color: white;
    border: none;
    border-radius: 50%;
    width: 64px;
    height: 64px;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
    font-size: 20px;
    opacity: 0;
    pointer-events: none;
}
.cover-download-button-container:hover .cover-download-button {
    opacity: 1;
    pointer-events: auto;
}
.cover-download-button:hover {
    background-color: rgba(48, 47, 45, 0.9);
    transform: scale(1.1);
}
.cover-download-button:active {
    transform: scale(0.95);
}
.cover-download-button svg {
    width: 32px;
    height: 32px;
    fill: white;
}
.cover-download-button.win2k-style {
    background-color: #C0C0C0 !important;
    border-radius: 0 !important;
    border: none !important;
    box-shadow:
        inset -1px -1px 0px #0A0A0A,
        inset  1px  1px 0px #FFFFFF,
        inset -2px -2px 0px #808080,
        inset  2px  2px 0px #DFDFDF !important;
}
.cover-download-button.win2k-style:hover {
    background-color: #C0C0C0 !important;
}
.cover-download-button.win2k-style:active {
    box-shadow:
        inset -1px -1px 0px #FFFFFF,
        inset  1px  1px 0px #0A0A0A,
        inset -2px -2px 0px #DFDFDF,
        inset  2px  2px 0px #808080 !important;
}
.cover-download-button.win2k-style svg {
    fill: #000000 !important;
}
.cd-inline-icon {
    background: transparent;
    border: none;
    cursor: pointer;
    padding: 4px;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    transition: opacity 0.2s, color 0.2s;
    margin-left: 8px;
    vertical-align: middle;
    color: var(--ym-controls-color-primary-text-enabled_variant, #ffffff);
}
.cd-inline-icon:hover {
    opacity: 1 !important;
}
`

// ── Вспомогательные функции ────────────────────────────────────────────────────

function setStyle(id: string, css: string): void {
    let el = document.getElementById(id) as HTMLStyleElement | null
    if (!el) {
        el = document.createElement('style')
        el.id = id
        document.head.appendChild(el)
    }
    el.textContent = css
}

function removeStyle(id: string): void {
    document.getElementById(id)?.remove()
}

// ── DOM-хелперы ────────────────────────────────────────────────────────────────

function getModal(): Element | null {
    return document.querySelector('div[data-test-id="FULLSCREEN_PLAYER_MODAL"]')
}

function getPosterContainer(modal: Element): Element | null {
    return modal.querySelector('[data-test-id="FULLSCREEN_PLAYER_POSTER_CONTENT"]')
}

function getCoverImage(modal: Element): HTMLImageElement | null {
    const byTestId = modal.querySelector<HTMLImageElement>('img[data-test-id="ENTITY_COVER_IMAGE"]')
    if (byTestId) return byTestId
    return (
        modal.querySelector<HTMLImageElement>(
            'img[src*="avatars.yandex.net"], img[src*="avatars.mds.yandex.net"], img[src*="music.yandex"]',
        ) ?? null
    )
}

function getTrackId(modal: Element): string | null {
    const link = modal.querySelector<HTMLAnchorElement>('a[data-test-id="TRACK_TITLE"]')
    if (link) {
        const m = link.getAttribute('href')?.match(/trackId=(\d+)/)
        if (m) return m[1]
    }
    const titleEl = modal.querySelector('[data-test-id="TRACK_TITLE"]')
    return titleEl ? titleEl.textContent?.trim() ?? null : null
}

function getTrackInfo(modal: Element): { title: string; artist: string } {
    const titleEl = modal.querySelector('[data-test-id="TRACK_TITLE"]')
    const artistEl = modal.querySelector('[data-test-id="SEPARATED_ARTIST_TITLE"]')
    const versionEl = modal.querySelector('[data-test-id="TRACK_VERSION"]')

    const title = titleEl?.textContent?.trim() ?? 'Unknown'
    const artist = artistEl?.textContent?.trim() ?? 'Unknown'
    const version = versionEl?.textContent?.trim() ?? ''

    return { title: title + (version ? ' ' + version : ''), artist }
}

function buildCoverUrl(img: HTMLImageElement, s: Settings): string | null {
    const url = img.src || img.srcset?.split(',')[0]?.trim()?.split(' ')[0]
    if (!url) return null
    return applyQuality(url, s.imageQuality)
}

function applyQuality(url: string, quality: number): string {
    let size: string
    if (quality === 1) size = '200x200'
    else if (quality === 2) size = '400x400'
    else if (quality === 3) size = '1000x1000'
    else size = 'orig'

    return size === 'orig'
        ? url.replace(/\/\d+x\d+/, '/orig')
        : url.replace(/\/\d+x\d+/, `/${size}`)
}

function getCoverUrlFromMeta(metaContainer: Element, s: Settings): string | null {
    let img: HTMLImageElement | null = null

    const playerbarCover = document.querySelector('[data-test-id="PLAYERBAR_DESKTOP_COVER_CONTAINER"]')
    if (playerbarCover) {
        let ancestor = playerbarCover.parentElement
        let depth = 0
        while (ancestor && depth < 5) {
            if (ancestor.contains(metaContainer)) {
                img =
                    playerbarCover.querySelector<HTMLImageElement>('img[data-test-id="ENTITY_COVER_IMAGE"]') ??
                    playerbarCover.querySelector<HTMLImageElement>(
                        'img[src*="avatars.yandex.net"], img[src*="avatars.mds.yandex.net"], img[src*="music.yandex"]',
                    )
                break
            }
            ancestor = ancestor.parentElement
            depth++
        }
    }

    if (!img) {
        let node: Element | null = metaContainer.parentElement
        let depth = 0
        while (node && node !== document.body && depth < 8) {
            img =
                node.querySelector<HTMLImageElement>('img[data-test-id="ENTITY_COVER_IMAGE"]') ??
                node.querySelector<HTMLImageElement>(
                    'img[src*="avatars.yandex.net"], img[src*="avatars.mds.yandex.net"], img[src*="music.yandex"]',
                )
            if (img) break
            node = node.parentElement
            depth++
        }
    }

    if (!img && playerbarCover) {
        img =
            playerbarCover.querySelector<HTMLImageElement>('img[data-test-id="ENTITY_COVER_IMAGE"]') ??
            playerbarCover.querySelector<HTMLImageElement>(
                'img[src*="avatars.yandex.net"], img[src*="music.yandex"]',
            )
    }

    if (!img) {
        const modal = getModal()
        if (modal) {
            img =
                modal.querySelector<HTMLImageElement>('img[data-test-id="ENTITY_COVER_IMAGE"]') ??
                modal.querySelector<HTMLImageElement>('img[src*="avatars.yandex.net"], img[src*="music.yandex"]')
        }
    }

    if (!img?.src) return null
    return applyQuality(img.src, s.imageQuality)
}

function getFilenameFromMeta(metaContainer: Element, s: Settings): string {
    const titleEl = metaContainer.querySelector('[data-test-id="TRACK_TITLE"] .Meta_title__GGBnH')
    const artistEls = metaContainer.querySelectorAll(
        '[data-test-id="SEPARATED_ARTIST_TITLE"] .Meta_artistCaption__JESZi',
    )

    const title = titleEl?.textContent?.trim() ?? 'Unknown'
    const artist =
        artistEls.length > 0
            ? Array.from(artistEls)
                  .map(el => el.textContent?.trim() ?? '')
                  .join(', ')
            : 'Unknown'

    const pattern = s.fileNamePattern || '{artist} - {title}'
    const name = pattern.replace('{artist}', artist).replace('{title}', title)
    return name.replace(/[/\\?%*:|"<>]/g, '-') + '.jpg'
}

function isWindows2000Active(): boolean {
    return getComputedStyle(document.documentElement).getPropertyValue('--ym-radius-size-round').trim() === '0'
}

function getTitleColor(metaContainer: Element): string | null {
    const navbar = document.querySelector('.PlayerBarDesktopWithBackgroundProgressBar_player__ASKKs')
    const fullscreen = getModal()
    const inContext =
        (navbar && navbar.contains(metaContainer)) || (fullscreen && fullscreen.contains(metaContainer))
    if (!inContext) return null

    const titleSpan = metaContainer.querySelector<HTMLElement>('[data-test-id="TRACK_TITLE"] .Meta_title__GGBnH')
    if (!titleSpan) return null
    const color = getComputedStyle(titleSpan).color
    return color && color !== 'rgba(0, 0, 0, 0)' ? color : null
}

// ── Toast ──────────────────────────────────────────────────────────────────────

function showToast(message: string, success = true): void {
    const el = document.createElement('div')
    el.textContent = message
    el.style.cssText = `
        position: fixed; bottom: 20px; right: 20px;
        background: ${success ? '#4CAF50' : '#f44336'};
        color: white; padding: 12px 24px; border-radius: 4px;
        z-index: 10000; font-size: 14px;
        box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        animation: cd-slideIn 0.3s ease-out;
    `
    document.body.appendChild(el)
    setTimeout(() => {
        el.style.animation = 'cd-slideOut 0.3s ease-out'
        setTimeout(() => el.remove(), 300)
    }, 2000)
}

// ── Сохранение файла ───────────────────────────────────────────────────────────

async function saveFile(url: string, filename: string, s: Settings): Promise<void> {
    if (typeof window.showSaveFilePicker === 'function') {
        let writable: FileSystemWritableFileStream
        try {
            const handle = await window.showSaveFilePicker({
                suggestedName: filename,
                types: [{ description: 'Изображения', accept: { 'image/jpeg': ['.jpg', '.jpeg'] } }],
            })
            writable = await handle.createWritable()
        } catch (err) {
            if ((err as Error).name === 'AbortError') return
            throw err
        }
        const blob = await fetch(url).then(r => r.blob())
        await writable.write(blob)
        await writable.close()
    } else {
        const blob = await fetch(url).then(r => r.blob())
        const objUrl = URL.createObjectURL(blob)
        const a = Object.assign(document.createElement('a'), { href: objUrl, download: filename })
        document.body.appendChild(a)
        a.click()
        URL.revokeObjectURL(objUrl)
        a.remove()
    }

    if (s.showNotifications) {
        showToast('Обложка сохранена: ' + filename, true)
    }
}

// ── Главный аддон ──────────────────────────────────────────────────────────────

export default defineAddon({
    id: addonConfig.id,
    name: addonConfig.name,
    settings,

    start(api) {
        let destroyed = false
        let s = settings.store

        // Состояние полноэкранной кнопки
        let downloadButton: HTMLButtonElement | null = null
        let currentCoverUrl: string | null = null
        let lastTrackId: string | null = null
        let isDownloading = false
        let isUpdating = false
        let currentContainer: Element | null = null

        // ── Стили ───────────────────────────────────────────────────────────────
        setStyle(STYLE_ID, TOAST_ANIMATION_CSS)

        // ── Полноэкранная кнопка ─────────────────────────────────────────────────

        function createDownloadButton(): HTMLButtonElement {
            const button = document.createElement('button')
            button.className = 'cover-download-button'
            button.setAttribute('aria-label', 'Скачать обложку')
            button.innerHTML = `
                <svg viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg">
                    <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z"/>
                </svg>
            `
            button.addEventListener('click', e => {
                e.stopPropagation()
                void downloadCover()
            })
            return button
        }

        function removeButton(): void {
            downloadButton?.parentNode?.removeChild(downloadButton)
            downloadButton = null
            currentContainer = null
            currentCoverUrl = null
            lastTrackId = null
        }

        function applyWin2kStyle(active: boolean): void {
            downloadButton?.classList.toggle('win2k-style', active)
        }

        function addDownloadButton(): void {
            if (isDownloading || isUpdating || destroyed) return
            if (!s.fullscreenEnabled) {
                removeButton()
                return
            }
            isUpdating = true

            try {
                const modal = getModal()
                if (!modal) {
                    removeButton()
                    return
                }

                const trackId = getTrackId(modal)
                if (trackId && trackId === lastTrackId && downloadButton?.isConnected) return

                lastTrackId = trackId

                const coverImg = getCoverImage(modal)
                if (!coverImg) return

                if (!coverImg.complete || coverImg.naturalHeight === 0) {
                    isUpdating = false
                    coverImg.addEventListener('load', () => addDownloadButton(), { once: true })
                    setTimeout(() => {
                        if (!downloadButton?.isConnected) addDownloadButton()
                    }, 300)
                    return
                }

                const container = getPosterContainer(modal) ?? coverImg.parentElement
                if (!container) return

                if (container === currentContainer && downloadButton?.isConnected) return

                removeButton()

                currentCoverUrl = buildCoverUrl(coverImg, s)
                if (!currentCoverUrl) return

                if (getComputedStyle(container as HTMLElement).position === 'static') {
                    ;(container as HTMLElement).style.position = 'relative'
                }

                container.classList.add('cover-download-button-container')
                downloadButton = createDownloadButton()
                container.appendChild(downloadButton)
                currentContainer = container

                applyWin2kStyle(isWindows2000Active())
            } finally {
                isUpdating = false
            }
        }

        async function downloadCover(): Promise<void> {
            if (!currentCoverUrl || isDownloading) return
            try {
                isDownloading = true
                const modal = getModal()
                const trackInfo = modal ? getTrackInfo(modal) : null

                let filename = 'cover.jpg'
                if (trackInfo && trackInfo.artist !== 'Unknown' && trackInfo.title !== 'Unknown') {
                    const pattern = s.fileNamePattern || '{artist} - {title}'
                    filename =
                        pattern
                            .replace('{artist}', trackInfo.artist)
                            .replace('{title}', trackInfo.title)
                            .replace(/[/\\?%*:|"<>]/g, '-') + '.jpg'
                }

                await saveFile(currentCoverUrl, filename, s)
            } catch (error) {
                console.error('[CoverDownloader] downloadCover:', error)
                showToast('Ошибка скачивания', false)
            } finally {
                isDownloading = false
            }
        }

        // ── Inline-кнопка ────────────────────────────────────────────────────────

        function createInlineIcon(metaContainer: Element, position: number): HTMLButtonElement {
            const size = s.iconSize || 18
            const opacity = (s.iconOpacity || 70) / 100
            const titleColor =
                getTitleColor(metaContainer) ??
                'var(--ym-controls-color-primary-text-enabled_variant, #ffffff)'
            const margin = position === 4 ? 'margin-right: 8px; margin-left: 0;' : 'margin-left: 8px;'

            const btn = document.createElement('button')
            btn.className = 'cd-inline-icon'
            btn.title = 'Скачать обложку'
            btn.innerHTML = `
                <svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <path d="M19 9h-4V3H9v6H5l7 7 7-7zM5 18v2h14v-2H5z" fill="currentColor"/>
                </svg>
            `
            btn.style.cssText = `
                background: transparent; border: none; cursor: pointer;
                padding: 4px; display: inline-flex; align-items: center;
                justify-content: center; opacity: ${opacity};
                transition: opacity 0.2s, color 0.2s; ${margin}
                vertical-align: middle; position: relative; z-index: 1;
                color: ${titleColor};
            `
            btn.addEventListener('mouseenter', () => {
                btn.style.opacity = '1'
            })
            btn.addEventListener('mouseleave', () => {
                btn.style.opacity = String(opacity)
            })
            return btn
        }

        function addInlineIconToMeta(metaContainer: Element): void {
            const titleContainer = metaContainer.querySelector<HTMLElement>('.Meta_titleContainer__gDuXr')
            if (!titleContainer) return

            const copyIcon = titleContainer.querySelector<HTMLElement>('.copy-track-icon')
            const existing = metaContainer.querySelector<HTMLElement>('.cd-inline-icon')

            let position = s.iconPosition ?? 1

            if (position === 4 && s.positionBeforeTitleFullscreenOnly !== false) {
                const fullscreen = getModal()
                if (!fullscreen || !fullscreen.contains(metaContainer)) {
                    position = 1
                }
            }

            const titleLinkWrapper =
                titleContainer
                    .querySelector('[data-test-id="TRACK_TITLE"]')
                    ?.closest('div, span') ?? titleContainer.firstElementChild

            if (existing) {
                const nodes = Array.from(titleContainer.childNodes)
                const existingIdx = nodes.indexOf(existing)
                let positionCorrect = false

                if (position === 3) {
                    const titleIdx = titleLinkWrapper ? nodes.indexOf(titleLinkWrapper as ChildNode) : -1
                    positionCorrect = titleIdx !== -1 && existingIdx === titleIdx + 1
                } else if (position === 4) {
                    positionCorrect =
                        existingIdx === 0 ||
                        (!!titleLinkWrapper &&
                            nodes.indexOf(titleLinkWrapper as ChildNode) > existingIdx)
                } else if (copyIcon) {
                    const copyIdx = nodes.indexOf(copyIcon as ChildNode)
                    positionCorrect = position === 2 ? existingIdx < copyIdx : existingIdx > copyIdx
                } else {
                    return
                }

                if (positionCorrect) return
                existing.remove()
            }

            const btn = createInlineIcon(metaContainer, position)
            btn.addEventListener('click', async e => {
                e.preventDefault()
                e.stopPropagation()
                if (btn.disabled) return
                btn.disabled = true
                btn.style.opacity = '0.3'
                try {
                    await downloadCoverFromMeta(metaContainer)
                } finally {
                    btn.disabled = false
                    btn.style.opacity = String((s.iconOpacity || 70) / 100)
                }
            })

            if (position === 3) {
                if (titleLinkWrapper) {
                    titleLinkWrapper.insertAdjacentElement('afterend', btn)
                } else {
                    titleContainer.appendChild(btn)
                }
            } else if (position === 4) {
                titleContainer.insertBefore(btn, titleContainer.firstChild)
            } else if (copyIcon) {
                if (position === 2) {
                    copyIcon.insertAdjacentElement('beforebegin', btn)
                } else {
                    copyIcon.insertAdjacentElement('afterend', btn)
                }
            } else {
                titleContainer.appendChild(btn)
            }
        }

        function processAllMeta(): void {
            if (!s.inlineEnabled) return
            document.querySelectorAll('.Meta_root__R8n1h').forEach(el => addInlineIconToMeta(el))
        }

        async function downloadCoverFromMeta(metaContainer: Element): Promise<void> {
            let coverUrl = getCoverUrlFromMeta(metaContainer, s)
            if (!coverUrl) {
                await new Promise<void>(r => setTimeout(r, 150))
                coverUrl = getCoverUrlFromMeta(metaContainer, s)
            }
            if (!coverUrl) {
                await new Promise<void>(r => setTimeout(r, 350))
                coverUrl = getCoverUrlFromMeta(metaContainer, s)
            }
            if (!coverUrl) {
                showToast('Обложка не найдена', false)
                return
            }
            try {
                const filename = getFilenameFromMeta(metaContainer, s)
                await saveFile(coverUrl, filename, s)
            } catch (err) {
                console.error('[CoverDownloader] downloadCoverFromMeta:', err)
                showToast('Ошибка скачивания', false)
            }
        }

        // ── Логика при смене настроек ────────────────────────────────────────────

        function onSettingsChanged(): void {
            const prev = s
            s = settings.store

            const fullscreenChanged = prev.fullscreenEnabled !== s.fullscreenEnabled
            if (fullscreenChanged) {
                if (!s.fullscreenEnabled) {
                    removeButton()
                } else {
                    lastTrackId = null
                    addDownloadButton()
                }
            }

            const visualChanged =
                prev.iconPosition !== s.iconPosition ||
                prev.iconSize !== s.iconSize ||
                prev.iconOpacity !== s.iconOpacity ||
                prev.inlineEnabled !== s.inlineEnabled ||
                prev.positionBeforeTitleFullscreenOnly !== s.positionBeforeTitleFullscreenOnly

            if (visualChanged) {
                document.querySelectorAll('.cd-inline-icon').forEach(el => el.remove())
                processAllMeta()
            }
        }

        // ── Observers ────────────────────────────────────────────────────────────

        let updateTimeout: ReturnType<typeof setTimeout> | null = null

        function isRelevantMutation(mutations: MutationRecord[]): 'immediate' | 'debounce' | null {
            for (const mutation of mutations) {
                let node: Node | null = mutation.target
                let inside = false
                while (node && node !== document.body) {
                    if (
                        (node as Element).classList?.contains('cover-download-button') ||
                        (node as Element).classList?.contains('cover-download-button-container') ||
                        (node as Element).classList?.contains('cd-inline-icon')
                    ) {
                        inside = true
                        break
                    }
                    node = node.parentNode
                }
                if (inside) continue

                for (const n of [...mutation.addedNodes, ...mutation.removedNodes]) {
                    if (n.nodeType !== 1) continue
                    const el = n as Element
                    if (
                        el.classList?.contains('cover-download-button') ||
                        el.classList?.contains('cd-inline-icon')
                    )
                        continue

                    const testId = (el as HTMLElement).dataset?.testId ?? ''
                    if (
                        testId === 'FULLSCREEN_PLAYER_POSTER_CONTENT' ||
                        testId === 'FULLSCREEN_PLAYER_MODAL' ||
                        testId === 'ENTITY_COVER_IMAGE' ||
                        el.querySelector?.('[data-test-id="FULLSCREEN_PLAYER_POSTER_CONTENT"]') ||
                        el.querySelector?.('[data-test-id="ENTITY_COVER_IMAGE"]')
                    ) {
                        return 'immediate'
                    }
                    return 'debounce'
                }
            }
            return null
        }

        const inlineObserver = new MutationObserver(() => {
            if (destroyed) return
            processAllMeta()
        })

        const observer = new MutationObserver(mutations => {
            if (destroyed || isDownloading || isUpdating) return
            const priority = isRelevantMutation(mutations)
            if (!priority) return
            if (updateTimeout !== null) clearTimeout(updateTimeout)
            updateTimeout = setTimeout(addDownloadButton, priority === 'immediate' ? 0 : 100)
        })

        observer.observe(document.body, { childList: true, subtree: true })
        inlineObserver.observe(document.body, { childList: true, subtree: true })

        // ── Периодическая страховка ──────────────────────────────────────────────

        const intervalId = setInterval(() => {
            if (destroyed) return
            applyWin2kStyle(isWindows2000Active())
            processAllMeta()
            const modal = getModal()
            if (modal && (!downloadButton || !downloadButton.isConnected)) {
                lastTrackId = null
                addDownloadButton()
            }
        }, 1000)

        // ── Подписка на настройки ────────────────────────────────────────────────

        const unsubSettings = api.settings?.onChange(() => {
            if (destroyed) return
            onSettingsChanged()
        })

        // ── Первичный запуск ─────────────────────────────────────────────────────

        addDownloadButton()
        processAllMeta()

        // ── Деструктор ───────────────────────────────────────────────────────────

        return () => {
            destroyed = true
            observer.disconnect()
            inlineObserver.disconnect()
            clearInterval(intervalId)
            if (updateTimeout !== null) clearTimeout(updateTimeout)
            unsubSettings?.()
            removeButton()
            document.querySelectorAll('.cd-inline-icon').forEach(el => el.remove())
            removeStyle(STYLE_ID)
        }
    },
})
