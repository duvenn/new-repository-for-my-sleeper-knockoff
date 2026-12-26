# Courtside — Claude Handoff Notes

> Purpose: preserve the user's outstanding ideas and priorities for the next work session.
> This is a planning/backlog document only. Do not treat it as permission to start every item immediately.
> Added on 2026-12-26. Keep this file updated as items are completed or reprioritized.

## Read this first

- The user's highest-priority next phase is the **real NBA data pipeline and reliable core fantasy experience**.
- Do not let optional career, MyTeam, cosmetic, or expansion work displace core data correctness and end-to-end fantasy reliability.
- The user asked for these notes to be staged for Claude to review when work resumes. No feature implementation is requested by this document itself.
- Preserve current work. Coordinate with the user before broad rewrites or deleting/migrating existing data.
- This handoff is on a separate branch; it is not merged into `main` and must not be deployed as a production change.

## Priority 1 — Real NBA data and fantasy foundation

### NBA player/team data
- Verify the ESPN roster import end to end.
- Verify player photos, player-to-team assignments, and player/team statistics are correct and stay current.
- Audit the legacy 1,024-player dataset. Plan a safe removal or migration path; do not delete it until the replacement is verified and the migration is reversible.
- Make sure player identity, team, position, and stats are consistent across the app.

### Live data connected to fantasy features
- Connect live game logs to player pages and fantasy scoring.
- Ensure averages and season/stat splits are calculated from the correct source data.
- Connect projections, injury status, and simulations to the same reliable player/team data.
- Check that updates flow through matchup/player views instead of leaving stale or disconnected values.
- Clearly distinguish live, projected, simulated, and historical values in the UI.

### Validation and safety
- Run end-to-end fantasy testing: player selection, roster management, matchups, scoring, projections, injuries, and simulation flows.
- Test security and permissions, including developer-only access and ordinary-user access.
- Verify loading, empty, error, and stale-data states instead of showing misleading placeholder values.
- Polish the core fantasy experience after correctness is established.

## Priority 2 — Navigation, missing sections, and quality of life

The user specifically called out these items:
- **MyLeague navigation:** add the MyLeague-related sections to the sidebar so they are easier to reach.
- **Leaders:** restore/add the Leaders section that the user expected to find.
- **Team Record:** restore/add the Team Record section and check for other missing league/team information sections.
- **Settings:** investigate why Settings was missing/not available and make sure the navigation entry and page work.
- **Update log:** list every QoL improvement as its own separate entry instead of combining multiple changes into one vague bullet.
- **Overall polish:** fix the overalls/ratings presentation and audit the surrounding screens for missing or inconsistent information.

## Priority 3 — Developer experience and access

The user raised these developer-specific issues:
- MyTeam appeared locked even though the user has developer status. Verify the developer permission path and unlock developer access where intended.
- Add/verify a **developer-only MyCareer unlock**. This should not unlock MyCareer for ordinary users.
- Add a distinct developer intro/special intro for the developer account.
- Verify that the developer status is recognized consistently across navigation, route guards, and feature access. Do not rely only on hiding/showing a sidebar item; enforce access in the actual route/action too.

## Scope guard — MyTeam and MyCareer

- The user previously prioritized the real NBA data pipeline and asked not to begin broader MyTeam/MyCareer development until the core fantasy work was in good shape.
- Recent UI work has introduced MyTeam packs and a MyCareer menu. Treat the specific developer-access fixes above as recorded requests, but hold off on expanding either mode until the user confirms the next phase.
- Do not assume that a menu entry means the mode is complete or playable.

## Work tracking for the next session

When Claude resumes:
1. Read this handoff and compare it against the current `main` branch before making changes.
2. Mark each item as **already complete**, **still broken**, **not started**, or **needs user decision** based on actual code/runtime verification.
3. Give the user a concise audit and recommended order before large or destructive changes.
4. Work in small, testable increments and keep the update log granular.
5. Do not claim a feature is fixed or deployed until it has been tested and the resulting commit/deployment is verified.

## Status

- [ ] Real NBA data pipeline audited and verified.
- [ ] ESPN roster/photo/team/stat import verified.
- [ ] Legacy 1,024-player dataset migration plan approved and completed safely.
- [ ] Live logs, averages, fantasy scoring, projections, injuries, and simulations connected and tested.
- [ ] End-to-end fantasy and security testing completed.
- [ ] MyLeague sidebar/navigation sections audited.
- [ ] Leaders and Team Record sections verified.
- [ ] Settings page/navigation verified.
- [ ] QoL update log split into individual entries.
- [ ] Overalls presentation audited.
- [ ] Developer access, developer-only MyCareer unlock, and developer intro verified.
- [ ] User has approved any move into broader MyTeam/MyCareer development.
