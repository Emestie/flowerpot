import { MouseEvent, ReactNode } from "react";
import { Card } from "../../ui/card";
import { Label, type TColor } from "../../ui/label";
import { Icon } from "../../ui/icon";
import type { IContextMenuController } from "../../ui/context-menu";
import Lists from "../../helpers/Lists";
import Platform from "../../helpers/Platform";
import { Query } from "../../models/query";
import { WorkItem } from "../../models/work-item";
import { s } from "../../values/Strings";
import { useDataStore } from "../../zustand/data";
import { useSettingsStore } from "../../zustand/settings";
import { HighlightenText } from "../HighlightenText";
import { Link } from "../Link";
import { ProfileWidget } from "../profile-widget/profile-widget";
import { Tag } from "../Tag";
import { WorkItemRowContextMenu } from "./WorkItemRowContextMenu";
import { Id } from "./id";
import { IterationPath } from "./iteration-path";
import { Status } from "./status";
import { WorkItemBranchIndicator } from "./branch-indicator";
import { WorkItemPrIndicator } from "./pr-indicator";
import { WorkItemChildrenCounter } from "./children-counter";

interface IProps {
    item: WorkItem;
    query: Query;
    onUpdate: (wi: WorkItem) => void;
    menu: IContextMenuController;
    /** Rendered before the id: a hierarchical card puts its open/close control there. */
    leading?: ReactNode;
    /** A hierarchical card shows its children itself; the counter would fetch them a second time. */
    showChildrenCounter?: boolean;
}

/**
 * The body of a work item card, shared by the flat card and the hierarchical one. The card
 * wrapper keeps only its own chrome: the indentation of a level and the "⋯" menu button.
 */
export function WorkItemCardContent(props: IProps) {
    const showUnreads = useSettingsStore((state) => state.showUnreads);
    const showWorkItemExtraInfo = useSettingsStore((state) => state.showWorkItemExtraInfo);
    const changesCollection = useDataStore((state) => state.changesCollection);

    const { item, menu } = props;

    const promptnessEl = (() => {
        if (!item.priority) return undefined;
        return (
            <span title={item.priorityText} className="wi-promptness">
                <span className="font-sm">
                    <Icon name="clock outline" />
                </span>
                {item.priority}
            </span>
        );
    })();

    const revEl = (() => {
        return (
            <span title={s("revision")}>
                <span>
                    <Icon name="redo" />
                </span>
                {item.rev}
            </span>
        );
    })();

    const freshnessEl = (() => {
        return (
            <span
                title={s("timeSinceCreated") + ` (${new Date(item.createdDate).toLocaleString()})`}
                className="wi-freshness"
            >
                <span>
                    <Icon name="leaf" />
                </span>
                {item.freshness}
            </span>
        );
    })();

    const getNote = () => {
        let note = fullNote;
        if (note && note.length > 50) {
            note = note.slice(0, 50) + "...";
        }
        return note;
    };

    const fullNote = (() => {
        let note = Lists.getNote(props.query.accountId, item._collectionName, item.id);
        return note;
    })();

    const noteColor = (() => {
        let color = Lists.getNoteColor(props.query.accountId, item._collectionName, item.id);
        return color;
    })();

    const getListIndicator = () => {
        if (Lists.isIn(props.query.accountId, "permawatch", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorPermawatch" title={s("addToP")}>
                    <Icon name="eye" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "deferred", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorDeferred" title={s("addToD")}>
                    <Icon name="clock outline" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "favorites", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorFavorite" title={s("addToF")}>
                    <Icon name="star" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "pinned", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorPinned" title={s("addToPinned")}>
                    <Icon name="pin" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "forwarded", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorForwarded" title={s("addToForwarded")}>
                    <Icon name="arrow right" />
                </span>
            );

        return undefined;
    };

    const hasChanges = showUnreads ? !!changesCollection[item.id] : false;

    const openMenu = (e: MouseEvent) => {
        e.stopPropagation();
        const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
        menu.openAt({ x: rect.left, y: rect.bottom });
    };

    const tags = item.tags
        ? item.tags
              .split(";")
              .map((x) => x.trim())
              .map((x, i) => <Tag key={i} text={x} />)
        : null;

    return (
        <>
            <Card.Content className="wi-card-header">
                <span className="wi-card-id">
                    {props.leading}
                    <span
                        onDoubleClick={() => {
                            Platform.current.copyString(item.id.toString());
                        }}
                    >
                        <Id item={item} hasChanges={hasChanges} />
                    </span>
                    {promptnessEl}
                </span>
                <span className="wi-card-actions">
                    {showWorkItemExtraInfo && (
                        <>
                            <WorkItemBranchIndicator workItem={item} />
                            <WorkItemPrIndicator workItem={item} accountId={props.query.accountId} />
                            {props.showChildrenCounter !== false && (
                                <WorkItemChildrenCounter workItem={item} accountId={props.query.accountId} />
                            )}
                        </>
                    )}
                    <Status workItem={item} query={props.query} onUpdate={props.onUpdate} enableContextMenu={false} />
                    <span className="card-menu-btn" title={s("actions")} onClick={openMenu}>
                        <Icon name="ellipsis vertical" fitted />
                    </span>
                </span>
            </Card.Content>
            <Card.Content className="wi-card-content">
                <span className="wi-card-list-indicator">{getListIndicator()}</span>
                <span className="wi-card-iteration">
                    <IterationPath item={item} />
                    <span title={item.requestNumber}>{item.requestNumber ? <Icon name="phone volume" /> : <></>}</span>
                </span>
                <span>{tags}</span>
                <Link className={"WorkItemLink " + (hasChanges ? "hasChangesText" : "")} href={item.url}>
                    <HighlightenText text={item.titleFull} />
                </Link>
                {!!fullNote && (
                    <span className="wi-note-wrapper" title={s("localNoteHint") + ": " + fullNote}>
                        <Label basic color={noteColor as TColor} size="mini">
                            {getNote()}
                        </Label>
                    </span>
                )}
            </Card.Content>
            <Card.Content className="wi-card-footer">
                <span className="dual-container">
                    <span className="dual-part-half">
                        <ProfileWidget
                            accountId={props.query.accountId}
                            avatarUrl={item.assignedToImg}
                            displayName={item.assignedTo}
                            nameFull={item.assignedToFull}
                            copyName={item.assignedToTextName}
                        />
                    </span>
                    <span className="dual-part-half">
                        <ProfileWidget
                            accountId={props.query.accountId}
                            avatarUrl={item.createdByImg}
                            displayName={item.createdBy}
                            nameFull={item.createdByFull}
                            copyName={item.createdByTextName}
                        />
                    </span>
                </span>
                <span className="wi-card-meta">
                    {revEl} {freshnessEl}
                </span>
            </Card.Content>
            <WorkItemRowContextMenu menu={menu} query={props.query} workItem={item} onUpdate={props.onUpdate} />
        </>
    );
}
