import { defineAddonSettings, SettingType } from '@pulsesync/addon-sdk'

export const settings = defineAddonSettings([
    {
        title: 'Основные настройки',
        items: {
            fullscreenEnabled: {
                type: SettingType.BOOLEAN,
                name: 'Включить кнопку на обложке',
                description: 'Отображать кнопку скачивания на обложке в полноэкранном плеере',
                default: true,
            },
            imageQuality: {
                type: SettingType.SELECT,
                name: 'Качество изображения',
                description: 'Выберите качество скачиваемых обложек',
                default: 3,
                options: [
                    { value: 1, label: 'Низкое (200x200)' },
                    { value: 2, label: 'Среднее (400x400)' },
                    { value: 3, label: 'Высокое (1000x1000)' },
                    { value: 4, label: 'Оригинал (максимум)' },
                ],
            },
            showNotifications: {
                type: SettingType.BOOLEAN,
                name: 'Показывать уведомления',
                description: 'Отображать уведомления при скачивании обложек',
                default: true,
            },
        },
    },
    {
        title: 'Сохранение файлов',
        items: {
            fileNamePattern: {
                type: SettingType.STRING,
                name: 'Шаблон имени файла',
                description: 'Формат имени сохраняемых файлов. Доступные переменные: {artist}, {title}',
                default: '{artist} - {title}',
            },
        },
    },
    {
        title: 'Внешний вид (inline-кнопка)',
        items: {
            inlineEnabled: {
                type: SettingType.BOOLEAN,
                name: 'Включить inline-кнопку',
                description: 'Отображать кнопку скачивания рядом с названием трека',
                default: true,
            },
            iconPosition: {
                type: SettingType.SELECT,
                name: 'Позиция иконки',
                description: 'Где отображать кнопку скачивания относительно названия трека и иконки копирования',
                default: 1,
                options: [
                    { value: 1, label: 'Справа от иконки копирования' },
                    { value: 2, label: 'Слева от иконки копирования' },
                    { value: 3, label: 'Справа от названия трека' },
                    { value: 4, label: 'Слева от названия трека' },
                ],
            },
            positionBeforeTitleFullscreenOnly: {
                type: SettingType.BOOLEAN,
                name: 'Слева от названия — только в полноэкранном',
                description:
                    'Если включено, позиция «Слева от названия трека» применяется только в полноэкранном плеере. В навбаре кнопка будет справа от иконки копирования',
                default: true,
            },
            iconSize: {
                type: SettingType.NUMBER,
                name: 'Размер иконки',
                description: 'Размер иконки скачивания рядом с названием трека (в пикселях)',
                default: 18,
                min: 12,
                max: 24,
                step: 2,
            },
            iconOpacity: {
                type: SettingType.NUMBER,
                name: 'Прозрачность иконки',
                description: 'Прозрачность иконки в неактивном состоянии (5–100%)',
                default: 70,
                min: 5,
                max: 100,
                step: 5,
            },
        },
    },
])
