import { MouseEvent, useEffect, useSyncExternalStore } from "react";
import PullRequestStates, { aggregatePullRequestStates, TPullRequestState } from "../../helpers/PullRequestStates";
import Platform from "../../helpers/Platform";
import { Icon } from "../../ui/icon";
import { WorkItem } from "../../models/work-item";
import { s, LocalizedStrings } from "../../values/Strings";

interface IProps {
    workItem: WorkItem;
    accountId: string;
}

const stateLabels: Record<TPullRequestState, keyof LocalizedStrings> = {
    landed: "prIndicatorMerged",
    active: "prIndicatorActive",
    rejected: "prIndicatorRejected",
    abandoned: "prIndicatorAbandoned",
};

/** Rejected is the newest problem, then whatever still waits for review, then what already landed. */
const relevance: TPullRequestState[] = ["rejected", "active", "landed"];

/** A work item can carry a dozen cherry-pick requests; the tooltip stays readable. */
const MAX_TOOLTIP_LINES = 5;

const classNames: Record<string, string> = {
    red: "wiIndicatorPrRejected",
    yellow: "wiIndicatorPrActive",
    green: "wiIndicatorPrLanded",
};

/** Native tooltips do not wrap, and the titles here are long sentences. */
const TITLE_LIMIT = 70;

function shrink(title: string): string {
    if (!title) return "";
    return title.length > TITLE_LIMIT ? title.slice(0, TITLE_LIMIT - 1) + "…" : title;
}

/**
 * Shows whether the pull requests attached to the work item landed.
 *
 * The link itself comes from the work item relations (`WorkItem.prRefs`); the state of each
 * request is resolved through the shared cache, which the pull request block seeds for free.
 */
export function WorkItemPrIndicator(props: IProps) {
    const { workItem, accountId } = props;
    const refs = workItem.prRefs || [];
    const refsKey = refs.map((ref) => `${ref.projectId}/${ref.repoId}/${ref.prId}`).join(",");

    //the cache is not reactive by itself, so the rows subscribe to its changes
    useSyncExternalStore(PullRequestStates.subscribe, () => PullRequestStates.snapshot(accountId, refs));

    useEffect(() => {
        if (!refsKey) return;
        PullRequestStates.ensure(accountId, workItem._collectionName, refs);
    }, [accountId, workItem._collectionName, refsKey]);

    if (!refs.length) return null;

    const views = PullRequestStates.describe(accountId, refs);
    const state = aggregatePullRequestStates(views.map((view) => view.state));
    if (!state) return null;

    const linked = views.filter((view) => view.state !== "abandoned");
    const target = relevance.map((st) => linked.find((view) => view.state === st)).find((view) => !!view);

    //the list starts with what still needs attention, so the tooltip is useful without scrolling
    const rank = (state: TPullRequestState) => {
        const index = relevance.indexOf(state);
        return index === -1 ? relevance.length : index;
    };
    const ordered = [...views].sort((a, b) => rank(a.state) - rank(b.state));

    const lines = ordered.map((view) =>
        `#${view.ref.prId} ${s(stateLabels[view.state])} ${shrink(view.title)}`.trimEnd()
    );
    const visibleLines = lines.slice(0, MAX_TOOLTIP_LINES);
    const hiddenCount = lines.length - visibleLines.length;

    const title = [s("prIndicatorHint")]
        .concat(visibleLines)
        .concat(hiddenCount > 0 ? [s("prIndicatorMore").replace("{count}", String(hiddenCount))] : [])
        .join("\n");

    const open = (e: MouseEvent) => {
        e.stopPropagation();
        if (target?.url) Platform.current.openUrl(target.url);
    };

    return (
        <span
            className={`wiIndicatorPr ${classNames[state]}`}
            title={title}
            onClick={open}
            onDoubleClick={(e) => e.stopPropagation()}
        >
            <Icon name="level up alternate" />
        </span>
    );
}
