## 1.1.0

- hierarchical ("tree") queries are now shown as a tree: rows are nested by their level, a click on the arrow opens and closes a level, and a big query loads only the levels you open instead of all of its items at once
- work items now show a marker of the pull requests attached to them: green when all of them have landed, yellow while at least one is still in review, red when one is rejected; clicking the marker opens the most relevant pull request
- work items with an attached git branch now show a branch icon: hovering it lists the branches
- work items with child work items now show a counter of how many of them are closed; hovering the counter lists the children
- added the "Show extra work item info" setting in Appearance (on by default): it shows or hides the pull request marker, the branch marker and the children counter
- fixed the resolved comments counter of pull requests: threads closed as "Won't Fix" or "By Design" now count as resolved

## 1.0.1

- fixed the "exceeded the quota" error in the pull requests block of the web version: notification snapshots now keep only the fields needed to detect changes, so they no longer fill up the browser's local storage
- failures to save to local storage no longer break loading: work items and pull requests keep updating even when the browser refuses to store a snapshot
- removed the stray border above priority 1 work items
- fixed the context menu of work items and pull requests: it no longer stays open after a click on another row, no longer opens by itself when the mouse button is held down, no longer hangs over the list while it scrolls, and right-clicking the same row again moves the menu instead of closing it
- adding a work item to Permawatch or removing it from there no longer redraws the whole list: the item appears or disappears immediately, and only the Permawatch block reloads itself
- the row menu inside the Permawatch block now offers only the removal from that list, so moving an item to another list from there no longer leaves the original query with a stale "remove from Permawatch" entry that did nothing
- fixed startup on Windows when the Chromium system sandbox prevents the window from being created: if the interface process crashes at startup, Flowerpot restarts in compatibility mode without the sandbox, writes a log into the data folder and shows a warning with a way back to the normal mode; a stuck instance no longer blocks the following launches

## 1.0.0

- after 7 years of Flowerpot development, 1.0 is finally here 🎉🎉🎉
- introducing plant branding: every new version will have a unique name, starting with Aglaonema
- fixed settings loss: the settings file is now written atomically and backed up
- if the settings file is damaged, the app warns about it and keeps a copy of the damaged file
- added support for Azure DevOps Services (cloud DevOps): an account can be connected by `https://dev.azure.com/organization/` or `https://organization.visualstudio.com/`
- fixed query and work item links when opening them in the browser for cloud accounts
- the maximum number of accounts is increased to 5
- fixed account flower icons: the icon is now always shown, including for accounts from imported settings
- the switches enabling queries and projects in settings are replaced with toggles
- added the Shire color scheme: a warm, earthy palette with a light and a dark side
- reworked the tray icon colour calculation: only enabled queries without "ignore icon" are counted, so the red icon no longer appears because of disabled queries and no longer flickers during refreshes
- fixed a bug that kept pull requests with nested reviewer groups out of the list: if the user belongs to a group nested inside a reviewer group, such a PR now counts as theirs

<Button id="go-to-old-changelog">Go to older versions</Button>
