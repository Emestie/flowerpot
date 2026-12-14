import { LocalizedStrings } from "./Strings";

const ru: LocalizedStrings = {
    //settings view
    refreshNever: "Никогда",
    refresh3m: "3 минуты",
    refresh5m: "5 минут",
    refresh10m: "10 минут",
    refresh20m: "20 минут",
    refreshdebug: "(debug) 10 секунд",
    sortPatternQuery: "Запрос",
    sortPatternWeight: "Приоритет, Дата",
    sortPatternAssigned: '"Назначен", Дата',
    sortPatternId: "ID",
    notifModeAll: "Все",
    notifModeMine: "Только мои",
    notifModeNone: "Выкл.",
    localeAuto: "Автоопределение",
    localeEn: "Английский",
    localeRu: "Русский",
    localeBe: "Беларуская",
    updateStateChecking: "Проверка наличия обновлений...",
    updateStateDownloading: "Загрузка обновлений...",
    updateStateReady: "Обновления готовы к установке. Нажмите чтобы начать",
    updateStateError: "Ошибка при обновлении. Нажмите чтобы попробовать еще раз",
    updateStateNone: "Проверить наличие обновлений",
    settingsHeader: "Настройки",
    editTfsSettingsBtn: "Настройки учетной записи",
    settingsBackButton: "OK",
    settingsQueriesHeader: "Отслеживаемые запросы",
    settingsOthersHeader: "Другие",
    ddLocalesLabel: "Язык: ",
    ddRefreshLabel: "Интервал автоматического обновления запросов: ",
    ddShowNotifLabel: "Уведомления о рабочих элементах: ",
    cbIconLabel: "Менять иконку приложения только от событий, связанных с моими задачами",
    cbAutostartLabel: "Запускать вместе с Windows (применяется при перезапуске приложения)",
    settingsCreditsHeader: "Автор и обновления",
    versionWord: "Версия",
    accountSettingsHeader: "Учетные записи",
    customListsSettingsHeader: "Списки",
    quickLinksSettingsHeader: "Быстрые ссылки",
    //sel queries view
    loading: "Загрузка...",
    noQueriesAvailable:
        "Нет ни одного доступного вам запроса. Убедитесь, что добавили нужные в 'Избранное' в Azure DevOps.",
    selQHeader: "Выбор запросов",
    cancel: "Отмена",
    add: "Добавить",
    note: "Важно!",
    selqNote1: "По техническим причинам для выбора доступны запросы только на первом и втором уровне иерархии",
    selqAvailableHeader: "Доступные запросы",
    refresh: "Обновить",
    //main view
    noAccountsSetup: "Нет настроенных аккаунтов",
    noAccountsSetupText: "Добавьте их в настройках",
    noQueriesToWatch: "Нет отслеживаемых запросов",
    noQueriesToWatchText: "Добавьте их в настройках",
    settings: "Настройки",
    updateArrived: "Обновление доступно!",
    updateArrivedText1: "Обновление Flowerpot готово. ",
    updateArrivedText2: "его нажав на кнопку или перезапустив приложение.",
    install: "Установите",
    //error view
    errorHeader: "Ошибка :(",
    errorMsg: "Что-то пошло не так!",
    errorDesc1: "Вы можете вручную",
    errorDesc2: "страницу",
    errorDesc3: "Или проверить",
    errorDesc4: "на предмет корректности",
    tfsSettings: "Настройки учетной записи Azure DevOps",
    //creds view
    validate: "Проверить и сохранить",
    status: "Статус: ",
    credsNoteText: "Вы должны проверить введенные данные на корректность.",
    tfsPath: "Путь к Azure DevOps (должен начинаться с 'http://' или 'https://' и заканчиваться '/')",
    tfsToken: "Персональный токен доступа",
    credsHeaderAdd: "Добавление учетной записи",
    credsHeaderEdit: "Редактирование учетной записи",
    save: "OK",
    tfsHeader: "Настройки учетной записи",
    credsState1: "Не проверены",
    credsState2: "Проверка...",
    credsState4: "Сервер недоступен или персональный токен доступа некорректен или истек",
    credsState5: "OK",
    credsState6: "Такой аккаунт уже добавлен",
    credsStateInsufficientPermissions:
        "Токен не имеет достаточно прав. Требуется максимальный уровень доступа (Работы, Код, Проекты).",
    //helpers
    throwNoTeams: "Не найдено доступных проектов",
    throwQueryLoading: "Ошибка при загрузке запроса",
    throwAuth:
        "Невозможно авторизоваться с предоставленными учетными данными, путь к Azure DevOps некорректен или проблемы с сетью",
    throwUnknown: "Что-то пошло не так во время обработки запроса",
    notifNewItem: ": новое",
    notifChangedItem: ": изменения",
    notifNewPR: ": новый PR",
    notifChangedPR: ": изменения PR",
    prsNew: " новых PR",
    prsWasChanged: " PR изменены",
    prNotificationsEnabled: "Уведомления о PR",
    prNotifications: "Уведомления о запросах на вытягивание: ",
    sectionNotifications: "Уведомления",
    settingsNotificationsHeader: "Уведомления",
    requestNotificationPermission: "Запросить разрешение на уведомления",
    on: "Вкл.",
    off: "Выкл.",
    //comps
    timeSinceCreated: "Время с момента создания",
    revision: "Ревизия",
    priority: "Приоритет",
    severity: "Важность",
    addQuery: "Добавить запрос",
    actions: "Действия",
    enabled: "Включено",
    ignoreNotif: "Игнор. уведом.",
    ignoreIcon: "Игнор. икон.",
    queryName: "Название запроса",
    teamProject: "Проект",
    sortPattern: "Сортировка результатов запроса: ",
    //lists
    mineOnTop: "Показывать мои рабочие элементы первыми",
    settingsWIHeader: "Поведение",
    favoritesDescription: "ID рабочих элементов, которые будут помечены звездочкой.",
    favorites: "Избранные",
    forwardedDescription: "ID рабочих элементов, которые будут помечены стрелкой.",
    forwarded: "Делегированные",
    pinnedDescription: "ID рабочих элементов, которые будут отображаться вверху списка.",
    pinned: "Закрепленные",
    deferredDescription: "ID рабочих элементов, которые будут отображаться внизу списка.",
    deferred: "Отложенные",
    hiddenDescription:
        "ID рабочих элементов, которые будут скрыты из списка (до тех пор, пока в них не будут внесены изменения).",
    hidden: "Скрытые",
    permawatchDescription:
        "ID рабочих элементов, которые будут добавлены в специальный запрос и будут находиться там до тех пор, пока не будут вручную удалены.",
    permawatch: "Наблюдаемые",
    keywords: "Ключевые слова",
    keywordsDescription: "Рабочие элементы, содержащие ключевые слова, будут выделены голубым цветом.",
    listsNote:
        "Один и тот же элемент не может присутствовать в разных списках. Добавление элемента в новый список удалит его из старого.",
    addItemsInListNotice: "Для добавления элементов в этот список воспользуйтесь контекстным меню на главном экране.",
    //context
    copy: "Копировать сводку",
    copyId: "Копировать ID",
    copyUrl: "Копировать URL",
    removeFromList: "Исключить из ",
    addToP: "Добавить в наблюдаемые",
    addToF: "Добавить в избранное",
    addToForwarded: "Добавить в делегированные",
    addToD: "Добавить в отложенные",
    addToH: "Скрыть до изменений",
    addToPinned: "Закрепить",

    openExternal: "Открыть в браузере",

    noteCommand: "Локальная заметка",
    noteDialog: "Текст локальной заметки для рабочего элемента",

    hasShelve: "К этому элементу имеется шелв",

    noAscii: "На данный момент в пароле поддерживаются только ASCII символы.",
    cbTelemetry: "Разрешить сбор статистики использования",
    releaseNotes: "Что нового?",

    localCaption: "Локальная версия",
    localWarning:
        "Приложение использует локальную версию функционала. Причиной может быть отсутствие подключения к интернету. Не все новые функции доступны.",

    justUpdatedMessage1: "🎉 Flowerpot обновлен до версии ",
    justUpdatedMessage2: "Посмотреть изменения",
    justUpdatedHide: "ОК",

    listsClearAll: "Очистить все",

    itemIsDone: "Выполнено пользователем ",
    done: "Выполнено",

    localNoteHint: "Локальная заметка",
    globalNoteHint: "Глобальная заметка, написанная ",

    openById: "Открыть по ID",
    openByIdText: "Введите ID рабочего элемента, который нужно открыть",

    showUnreads: "Помечать новые рабочие элементы и Pull Requests",
    markAllAsRead: "Отметить все новые рабочие элементы и PR как прочитанные",

    contributors: "Участники: ",
    keyword: "Ключевое слово",

    itemsWasChanged: " элемента(ов) изменено",
    itemsNew: " элемента(ов) добавлено",

    collection: "Коллекция",

    flowerbot: "Настроить Flowerbot",

    quicksearch: "Быстрый поиск",

    TenYearsAnny: "10 лет МР",

    feedbackAlert: "Flowerpot нужны ваши идеи и пожелания!",
    feedbackAlertButton: "Предложить идею",
    feedbackSettingsButton: "Обратная связь и пожелания",
    feedbackWindowCaption: "Опишите вашу идею, предложение или отзыв и нажмите ОК",
    feedbackSent: "Отзыв успешно отправлен!",
    feedbackFailed: "Не удалось отправить отзыв",

    //quicklinks
    addLink: "Добавить быструю ссылку",
    linkName: "Имя",
    linkUrl: "URL",
    linkColor: "Цвет",
    linkDialogCaption: "Добавление ссылки в список быстрых ссылок",
    linkDialogNameLabel: "Отображаемое имя",
    linkDialogUrlLabel: "URL",
    wrongCaptionOrUrl: "Имя или URL введены не верно",
    noLinks: "добавьте быстрые ссылки...",
    cbQuickLinksLabel: "Показывать быстрые ссылки на главной странице",

    enterID: "Введите ID рабочего элемента, который нужно открыть",

    apploading: "Загрузка приложения и данных...",

    settingsActionsHeader: "Действия",
    hideBanner: "Скрыть",

    installUpdate: "Установить обновление",

    wiStatus: "Статус: ",
    changeStatus: "Нажмите, чтобы изменить статус. Текущий: ",
    statusUpdateError: "Не удалось обновить статус",
    linksLimitReached: "Вы достигли максимального количества быстрых ссылок",

    infoHeader: "Информация",
    fetchingInfoPageContent: "Загрузка содержимого информационной страницы...",

    ddTableScale: "Размер шрифта в таблице рабочих элементов: ",
    tableSizeSmall: "Мелкий",
    tableSizeMedium: "Средний",
    tableSizeLarge: "Крупный",

    newItem: "Новый или обновленный рабочий элемент",
    unreadPrHint: "Новый или обновленный запрос на вытягивание",

    selpAvailableHeader: "Доступные проекты",
    noProjectsAvailable: "Нет доступных проектов",
    selPHeader: "Выбор проектов",

    addProject: "Добавить проект",
    projectName: "Проект",
    projectsTableSettingsHeader: "Проекты для отслеживания запросов на вытягивание",

    sectionAccount: "Учетные записи",
    sectionQueries: "Запросы",
    sectionWI: "Внешний вид",
    sectionProjects: "Проекты и запросы на вытягивание",
    sectionQL: "Быстрые ссылки",
    sectionCredits: "Прочие",
    sectionLists: "Списки",

    pullRequestsBlockCaption: "Запросы на вытягивание",
    draftPullRequest: "Черновик",

    settingsAccountChecked: "Проверен",
    settingsAccountNotChecked: "Не проверен",

    showMineOnly: "Показывать только мои Рабочие Элементы",

    statsSettingsHeader: "Статистика использования",
    sectionStats: "Статистика",
    statDisplayName_appStarts: "Запусков приложения",
    statDisplayName_workItemsArrived: "Рабочих элементов прилетело",
    statDisplayName_notificationsSent: "Отправлено уведомлений",
    statDisplayName_networkFailures: "Ошибок сети",
    statDisplayName_minutesSpentInApp: "Минут, проведенных в приложении",
    statDisplayName_appVersionUpdated: "Обновлений приложения",
    statDisplayName_workItemsOpened: "Открыто рабочих элементов",
    statDisplayName_workItemsInfoCopied: "Скопировано информаций",
    statDisplayName_usersNamesCopied: "Скопировано имен",
    statDisplayName_workItemsAddedToLists: "Добавлено рабочих элементов в списки",
    statDisplayName_accountVerifications: "Проверок учетной записи",

    requiredReviewer: "Обязательный",

    apiClientFetchError: "Ошибка при загрузке: ",

    unauthorized:
        "Ваш персональный токен доступа истек или некорректен. Пожалуйста, укажите в настройках учетной записи корректный токен.",

    appFatalError: "Критическая ошибка приложения",
    reload: "Перезагрузить",

    credsTokenInfo1: "Для авторизации в приложении вам необходимо получить",
    credsTokenInfo2: "персональный токен доступа",
    credsCloudHint:
        "Примеры корректного пути: https://dev.azure.com/organization/ (Azure DevOps Services) или http://tfs:8080/tfs/ (Azure DevOps Server).",
    credsTokenInfo3:
        "в вашем Azure DevOps. Инструкция по созданию токена и прямая ссылка на страницу создания токена доступны по кнопкам ниже:",
    credsTokenOpenDocs: "Открыть документацию по созданию токена (Microsoft)",
    credsTokenOpenCreatePage: "Открыть страницу создания токена в вашем Azure DevOps",
    credsTokenInfo4:
        "Обратите внимание, что для полноценной работы приложения необходим токен с максимальным уровенем доступа.",

    prComments: "Выполненные/Все комментарии",
    prMergeConflicts: "Конфликт",
    groupPrFilter: "Командные",

    prIndicatorMerged: "влит",
    prIndicatorActive: "на ревью",
    prIndicatorRejected: "отклонен",
    prIndicatorAbandoned: "отменен",
    prIndicatorHint: "Пулл-реквесты, прикрепленные к этой задаче",
    prIndicatorMore: "и еще {count}",

    wiBranchHint: "Ветки, прикрепленные к этой задаче",
    wiBranchMore: "и еще {count}",

    wiChildrenHint: "Дочерние рабочие элементы",
    wiChildrenMore: "и еще {count}",

    wiTreeCollapseHint: "Свернуть дочерние элементы",
    wiTreeExpandHint: "Развернуть дочерние элементы",

    showPublicQueries: "Показывать общие запросы",

    addQueryByUrl: "Добавить по URL",
    checkQueryUrlAndAdd: "Проверить и добавить",
    queryUrlLabel: "Вставьте ссылку на запрос, чтобы добавить его в систему",
    queryByUrlError1: "Переданная ссылка не относится к запросам",
    queryByUrlError2: "Ссылка на запрос неправильная или у вас нет прав для чтения этого запроса",
    queryByUrlError3: "Невозможно вычислить имя проекта",

    enableIterationColors: "Использовать цветовую раскраску Iteration Path",
    enableQueryColorCode: "Использовать цветовое кодирование в заголовках запросов",
    showWorkItemExtraInfo: "Показывать дополнительную информацию о рабочих элементах (пулл-реквесты, дочерние)",

    expandCollapseAll: "Свернуть/развернуть все",

    prBanner: "Для работы с Pull Request добавьте проекты в настройках",
    prBannerAction: "Добавить",

    acceptedByMeFilter: "Принятые мной",

    addAccount: "Добавить учетную запись",

    notFoundOrNoAccess: "Результат не найден или отсутствуют права доступа",
    jsonParseError: "Некорректный ответ от сервера",
    noAccountWithGivenDomain: "Отсутсвует аккаунт с указанным доменным именем",
    hiddenPrFilter: "Скрытые",
    draftPrFilter: "Черновики",
    hidePr: "Скрыть",
    unhidePr: "Удалить из скрытых",

    exportSettingsWindowCaption:
        "Настройки текущего приложения. При нажатии на ОК они будут скопированы. Вставьте их в окно импорта настроек, чтобы применить.",
    importSettingsWindowCaption:
        "Вставьте в это поле настройки, скопированные из другого приложения. Изменения будут применены сразу, текущие настройки будут удалены.",
    sectionImport: "Перенос настроек",
    importSettingsDesc: "На этой странице можно экспортировать или импортировать настройки приложения",
    doExportSettings: "Экспортировать настройки",
    doImportSettings: "Импортировать настройки",

    showEmptyQueries: "Показывать пустые запросы",
    showSearch: "Поиск",

    openWebVersion: "Открыть веб-версию Flowerpot",

    themeLight: "Светлая",
    themeDark: "Тёмная",
    themeSystem: "Системная",
    settingsThemesHeader: "Интерфейс",
    ddThemeLabel: "Тема: ",
    ddColorSchemeLabel: "Цветовая схема: ",
    colorSchemeClassic: "Классическая",
    colorSchemeFlexoki: "Flexoki",
    colorSchemeShire: "Shire",

    shireBannerText: "Доступна новая цветовая схема Shire! Попробуйте её в Настройки → Интерфейс.",
    shireBannerAction: "Попробовать",

    settingsRestoredBanner:
        "Часть настроек восстановлена из резервной копии, потому что файл настроек был повреждён. Проверьте аккаунты, запросы и списки.",
    settingsDamagedBanner:
        "Файл настроек был повреждён и не читается, поэтому Flowerpot запустился с настройками по умолчанию. Повреждённый файл сохранён рядом.",
    settingsLockedBanner:
        "Файл настроек не удалось прочитать, он оставлен без изменений. Изменения, сделанные сейчас, не сохранятся — перезапустите Flowerpot.",
    settingsShowFile: "Показать файл",

    compatModeBanner:
        "Flowerpot работает в режиме совместимости: системная песочница Chromium отключена, потому что процесс интерфейса аварийно завершился при запуске. Обычно это связано с Windows, драйвером видеокарты или антивирусом. Настройки и токены в порядке.",
    compatModeShowLog: "Показать журнал",
    compatModeTryNormal: "Попробовать обычный режим",

    filterStatusPrefix: "Статус: ",
    filterTypePrefix: "Тип: ",
};

export default ru;
