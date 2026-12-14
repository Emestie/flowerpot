import type { ReactNode } from "react";
import type { IContextMenuController } from "../../ui/context-menu";
import { Label, type TColor } from "../../ui/label";
import { Icon } from "../../ui/icon";
import { Table } from "../../ui/table";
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

/** The left border of a row says which list the item is in, or that it is assigned to me. */
export function workItemRowClass(query: Query, item: WorkItem): string {
    if (Lists.isIn(query.accountId, "favorites", query.collectionName, item.id)) return "workItemFavorite";
    if (Lists.isIn(query.accountId, "forwarded", query.collectionName, item.id)) return "workItemForwarded";
    if (Lists.isIn(query.accountId, "pinned", query.collectionName, item.id)) return "workItemPinned";
    if (Lists.isIn(query.accountId, "deferred", query.collectionName, item.id)) return "workItemDeferred";
    if (Lists.isIn(query.accountId, "permawatch", query.collectionName, item.id)) return "workItemPermawatch";
    if (Lists.isInText(query.accountId, "keywords", item.titleFull)) return "workItemKeyword";
    if (item._isMine) return "workItemIsMine";
    return "workItemHasNoCanges";
}

interface IProps {
    item: WorkItem;
    query: Query;
    onUpdate: (wi: WorkItem) => void;
    menu: IContextMenuController;
    /** Rendered before the id: a hierarchical row puts its indent and open/close control there. */
    leading?: ReactNode;
    /** A hierarchical row shows its children itself; the counter would fetch them a second time. */
    showChildrenCounter?: boolean;
}

/**
 * The cells of a work item row.
 *
 * Both the flat row and the hierarchical one render exactly these, so the two tables never
 * drift apart; the row wrapper keeps only its own chrome (the highlight class, the handler
 * that clears the unread mark, the context menu) and, in a hierarchical block, the indent
 * and the open/close control of its level.
 */
export function WorkItemCells(props: IProps) {
    const showUnreads = useSettingsStore((state) => state.showUnreads);
    const showWorkItemExtraInfo = useSettingsStore((state) => state.showWorkItemExtraInfo);
    const changesCollection = useDataStore((state) => state.changesCollection);

    const item = props.item;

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
                <span className="wiIndicatorPermawatch">
                    <Icon name="eye" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "deferred", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorDeferred">
                    <Icon name="clock outline" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "favorites", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorFavorite">
                    <Icon name="star" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "pinned", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorPinned">
                    <Icon name="pin" />
                </span>
            );

        if (Lists.isIn(props.query.accountId, "forwarded", props.query.collectionName, item.id))
            return (
                <span className="wiIndicatorForwarded">
                    <Icon name="arrow right" />
                </span>
            );

        return undefined;
    };

    const hasChanges = showUnreads ? !!changesCollection[item.id] : false; //TODO: FL-11

    const idElement = (
        <span
            onDoubleClick={() => {
                Platform.current.copyString(item.id.toString());
            }}
        >
            <Id item={item} hasChanges={hasChanges} />
        </span>
    );

    const tags = item.tags
        ? item.tags
              .split(";")
              .map((x) => x.trim())
              .map((x, i) => <Tag key={i} text={x} />)
        : null;

    return (
        <>
            <Table.Cell collapsing className={"cellRelative " + workItemRowClass(props.query, item)}>
                <span className="wi-flex-id">
                    {props.leading ? (
                        <span className="wi-tree-id">
                            {props.leading}
                            {idElement}
                        </span>
                    ) : (
                        idElement
                    )}
                    <span>{promptnessEl}</span>
                </span>
                <WorkItemRowContextMenu
                    menu={props.menu}
                    query={props.query}
                    workItem={item}
                    onUpdate={props.onUpdate}
                />
            </Table.Cell>
            <Table.Cell>
                {/*
                    a flex row, not a column of its own: a table column reserves its widest badge in
                    every row and would take that width from the title even when the row has none.
                    The badges are centred against a title of any number of lines, and an empty
                    badge block is hidden (`:empty`) so it takes no space at all.
                */}
                <div className="wi-title-row">
                    <span className="wi-title-body">
                        {getListIndicator()}
                        <IterationPath item={item} />
                        <span title={item.requestNumber}>
                            {item.requestNumber ? <Icon name="phone volume" /> : <></>}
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
                    </span>
                    {showWorkItemExtraInfo && (
                        <span className="wi-row-indicators">
                            <WorkItemBranchIndicator workItem={item} />
                            <WorkItemPrIndicator workItem={item} accountId={props.query.accountId} />
                            {props.showChildrenCounter !== false && (
                                <WorkItemChildrenCounter workItem={item} accountId={props.query.accountId} />
                            )}
                        </span>
                    )}
                </div>
            </Table.Cell>
            <Table.Cell collapsing>
                <Status workItem={item} query={props.query} onUpdate={props.onUpdate} />
            </Table.Cell>
            <Table.Cell collapsing>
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
            </Table.Cell>
            <Table.Cell collapsing>
                {revEl} {freshnessEl}
            </Table.Cell>
        </>
    );
}
