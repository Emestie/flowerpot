import Platform, { PlatformType } from "../../../helpers/Platform";
import { TColorScheme, TSortPattern, TTheme } from "../../../helpers/Settings";
import { Checkbox } from "../../../ui/checkbox";
import { DropdownItemProps } from "../../../ui/dropdown/dropdown-item-props";
import { Form } from "../../../ui/form";
import { Header } from "../../../ui/header";
import { s } from "../../../values/Strings";
import { TableScale, useSettingsStore } from "../../../zustand/settings";

const getSortPatterns: () => DropdownItemProps[] = () => [
    { key: 1, text: s("sortPatternWeight"), value: "default" },
    { key: 2, text: s("sortPatternAssigned"), value: "assignedto" },
    { key: 3, text: s("sortPatternId"), value: "id" },
    { key: 4, text: s("sortPatternQuery"), value: "query" },
];

const getTableScales: () => DropdownItemProps[] = () => [
    { key: 0, text: s("tableSizeSmall"), value: 0 },
    { key: 1, text: s("tableSizeMedium"), value: 1 },
    { key: 2, text: s("tableSizeLarge"), value: 2 },
];

const getColorSchemes: () => DropdownItemProps[] = () => [
    { key: 1, text: s("colorSchemeClassic"), value: "classic" },
    { key: 2, text: s("colorSchemeFlexoki"), value: "flexoki" },
    { key: 3, text: s("colorSchemeShire"), value: "shire" },
];

const getThemes: () => DropdownItemProps[] = () => [
    { key: 1, text: s("themeLight"), value: "light" },
    { key: 2, text: s("themeDark"), value: "dark" },
    { key: 3, text: s("themeSystem"), value: "system" },
];

const getRefreshRates: () => DropdownItemProps[] = () => [
    { key: 1, text: s("refreshNever"), value: 999999 },
    { key: 2, text: s("refresh3m"), value: 180 },
    { key: 3, text: s("refresh5m"), value: 300 },
    { key: 4, text: s("refresh10m"), value: 600 },
    { key: 5, text: s("refresh20m"), value: 1200 },
];

export function AppearanceSection() {
    const showUnreads = useSettingsStore((state) => state.showUnreads);
    const iconChangesOnMyWorkItemsOnly = useSettingsStore((state) => state.iconChangesOnMyWorkItemsOnly);
    const mineOnTop = useSettingsStore((state) => state.mineOnTop);
    const enableIterationColors = useSettingsStore((state) => state.enableIterationColors);
    const enableQueryColorCode = useSettingsStore((state) => state.enableQueryColorCode);
    const showWorkItemExtraInfo = useSettingsStore((state) => state.showWorkItemExtraInfo);
    const showEmptyQueries = useSettingsStore((state) => state.showEmptyQueries);
    const refreshRate = useSettingsStore((state) => state.refreshRate);
    const sortPattern = useSettingsStore((state) => state.sortPattern);
    const tableScale = useSettingsStore((state) => state.tableScale);
    const theme = useSettingsStore((state) => state.theme);
    const colorScheme = useSettingsStore((state) => state.colorScheme);
    const setShowUnreads = useSettingsStore((state) => state.setShowUnreads);
    const setIconChangesOnMyWorkItemsOnly = useSettingsStore((state) => state.setIconChangesOnMyWorkItemsOnly);
    const setMineOnTop = useSettingsStore((state) => state.setMineOnTop);
    const setEnableIterationColors = useSettingsStore((state) => state.setEnableIterationColors);
    const setEnableQueryColorCode = useSettingsStore((state) => state.setEnableQueryColorCode);
    const setShowWorkItemExtraInfo = useSettingsStore((state) => state.setShowWorkItemExtraInfo);
    const setShowEmptyQueries = useSettingsStore((state) => state.setShowEmptyQueries);
    const setTableScale = useSettingsStore((state) => state.setTableScale);
    const setRefreshRate = useSettingsStore((state) => state.setRefreshRate);
    const setSortPattern = useSettingsStore((state) => state.setSortPattern);
    const setTheme = useSettingsStore((state) => state.setTheme);
    const setColorScheme = useSettingsStore((state) => state.setColorScheme);

    const refreshRates = getRefreshRates();
    const colorSchemes = getColorSchemes();
    const tableScales = getTableScales();
    const sortPatterns = getSortPatterns();
    const themes = getThemes();

    if (Platform.current.isDev()) {
        if (refreshRates.length !== 6)
            refreshRates.push({
                key: Math.random(),
                text: s("refreshdebug"),
                value: 10,
            });
    }

    const toggleShowUnreads = () => {
        setShowUnreads(!showUnreads);
    };

    const toggleIconColor = () => {
        setIconChangesOnMyWorkItemsOnly(!iconChangesOnMyWorkItemsOnly);
    };

    const toggleMineOnTop = () => {
        setMineOnTop(!mineOnTop);
    };

    const toggleIterationColors = () => {
        setEnableIterationColors(!enableIterationColors);
    };

    const toggleQueryColorCode = () => {
        setEnableQueryColorCode(!enableQueryColorCode);
    };

    const toggleShowWorkItemExtraInfo = () => {
        setShowWorkItemExtraInfo(!showWorkItemExtraInfo);
    };

    const toggleShowEmptyQueries = () => {
        setShowEmptyQueries(!showEmptyQueries);
    };

    const onTableScaleSelect = (val: TableScale) => {
        setTableScale(val);
    };

    const onRateSelect = (val: number) => {
        setRefreshRate(val);
    };

    const onSortSelect = (val: TSortPattern) => {
        setSortPattern(val);
    };

    const onThemeSelect = (val: TTheme) => {
        setTheme(val);
    };

    return (
        <>
            <Header as="h3" dividing>
                {s("settingsThemesHeader")}
            </Header>
            <Form.Select
                label={s("ddThemeLabel")}
                options={themes}
                value={theme}
                onChange={(e, { value }) => onThemeSelect(value as TTheme)}
            />
            <br />
            <Form.Select
                label={s("ddColorSchemeLabel")}
                options={colorSchemes}
                value={colorScheme}
                onChange={(e, { value }) => colorScheme !== value && setColorScheme(value as TColorScheme)}
            />
            <br />
            <Form.Select
                label={s("ddTableScale")}
                options={tableScales}
                value={tableScale}
                onChange={(e, { value }) => onTableScaleSelect(value as TableScale)}
            />
            <br />
            <Checkbox
                label={s("enableIterationColors")}
                checked={enableIterationColors}
                onChange={toggleIterationColors}
            />
            <br />
            <Checkbox
                label={s("enableQueryColorCode")}
                checked={enableQueryColorCode}
                onChange={toggleQueryColorCode}
            />
            <br />
            <Checkbox
                label={s("showWorkItemExtraInfo")}
                checked={showWorkItemExtraInfo}
                onChange={toggleShowWorkItemExtraInfo}
            />
            <br />
            <br />
            <Header as="h3" dividing>
                {s("settingsWIHeader")}
            </Header>
            <Form.Select
                label={s("ddRefreshLabel")}
                options={refreshRates}
                value={refreshRate}
                onChange={(e, { value }) => onRateSelect(value as number)}
            />
            <br />
            <Form.Select
                label={s("sortPattern")}
                options={sortPatterns}
                value={sortPattern}
                onChange={(e, { value }) => onSortSelect(value as TSortPattern)}
            />
            <br />
            {Platform.type === PlatformType.Electron && (
                <>
                    <Checkbox
                        label={s("cbIconLabel")}
                        checked={iconChangesOnMyWorkItemsOnly}
                        onChange={toggleIconColor}
                    />
                    <br />
                </>
            )}
            <Checkbox label={s("mineOnTop")} checked={mineOnTop} onChange={toggleMineOnTop} />
            <br />
            <Checkbox label={s("showUnreads")} checked={showUnreads} onChange={toggleShowUnreads} />
            <br />
            <Checkbox label={s("showEmptyQueries")} checked={showEmptyQueries} onChange={toggleShowEmptyQueries} />
            <br />
        </>
    );
}
