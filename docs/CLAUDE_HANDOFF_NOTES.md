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


---

# Additional Feature Requests — Next Work Session

These are new ideas the user explicitly asked to add to the handoff. They are backlog notes, not authorization to interrupt Claude's current work. Confirm priority and implementation order with the user when work resumes.

## MyTeam

1. **Card Gallery / Collection Index**
   - Add a gallery showing every card available in the game, not only cards the user owns.
   - Owned cards should display normally.
   - Unowned cards should appear dimmed/locked and still show the card/player name, so users can see what exists and what they are missing.

2. **CPU Opponents**
   - Add CPU-controlled opponents so users can play MyTeam games offline/single-player against the computer.
   - Provide sensible difficulty and team-selection behavior as part of the mode design.

3. **Auto Pick Lineup**
   - Add an **Auto Pick** button that automatically sorts the user's available cards and selects a lineup.
   - Optimize for lineup fit/overall strength while respecting position eligibility and lineup rules.

4. **Auto Sell**
   - Add an auto-sell option for cards in the **Low** through **Lower Mid** tiers.
   - Confirm the exact tier boundaries and whether users can exclude/favorite cards before enabling bulk sales. Avoid selling cards without a clear confirmation step.

5. **Online / Watch Mode (temporary first version)**
   - Add an online mode where, for now, users can watch games together.
   - Treat this as a watch-together spectator experience first; do not assume live multiplayer gameplay is part of this initial scope.

## MyCareer → Road to the Ring

1. **Remove Character Creation for Now**
   - Temporarily remove or disable the current character-creation flow. Do not delete underlying work/data if it can be preserved for a future return.

2. **Career Progression**
   - Add a progression system that advances as the user plays through the game.
   - Define progression milestones, rewards/unlocks, and how gameplay performance contributes before implementation.

3. **Revamped Build Creator**
   - Redesign the build creator with a hybrid direction inspired by **NBA 2K27 build depth** and **Practical Basketball's** more direct basketball-game feel.
   - Keep the implementation original to Courtside and avoid copying protected branding or UI assets.

## Quality of Life / Other Modes

1. **Leaderboard (Future)**
   - Record a leaderboard as a future feature, not a blocker for the current core release.

2. **Rename Modes to Establish Courtside's Own Identity**
   - Rename modes so the game does not look or feel like a direct 2K copy.
   - **MyCareer → Road to the Ring**
   - **MyTeam → Court Vault** (working name selected for the card-collection/team-building mode; confirm with the user before finalizing UI-wide naming).
   - **MyNBA → MyFranchise**
   - **Fantasy → Fantasy** (keep the current name).

3. **Settings Menu**
   - Add a **Create a Player** entry to Settings.
   - Its icon should be a blacked-out player face-shot/silhouette.
   - Add the basic expected settings controls and organize them into a functional settings page (for example, audio, display, gameplay, and account preferences where applicable). Do not show controls that do nothing.

4. **Created Players in MyFranchise**
   - Allow players created through Create a Player to be added to a MyFranchise save.
   - Make sure created-player data is scoped/saved correctly and does not unexpectedly alter other users' franchises.

5. **Wager Mode — Spin the Wheel**
   - Add a Spin the Wheel feature to Wager Mode.
   - Keep it **locked/disabled for now**; show it as a future/locked feature rather than making it playable.

6. **Events and Settings Placement**
   - Reposition the Events and Settings entries into the area currently used for the coming-later items.
   - Make Events and Settings match the size and visual treatment of the other items in that area.

7. **Separate MyNews Feeds**
   - Create two distinct MyNews experiences:
     - **Main MyNews:** real-world NBA games, news context where available, and final scores.
     - **MyFranchise MyNews:** news and results generated from that specific franchise save, including that save's Finals.
   - Keep real-world results and simulated franchise results clearly separated so they cannot be confused.

8. **Training Limit and Sim Scheduling**
   - Limit training a player to **once per in-game week**.
   - When the player has used that week's training, disable/blank out the **Sim Week** option for that save state.
   - The user should still be able to advance by simulating **one day at a time**.
   - Reset the training eligibility at the next in-game week. Make the UI explain why Sim Week is unavailable.

9. **Christmas Theme**
   - Add a Christmas visual theme across every UI in the game, including seasonal details such as snow and Christmas trees.
   - Implement as a coherent theme layer so it can be enabled/disabled or removed after the holiday period without rebuilding every screen. Confirm timing and persistence behavior with the user.

## New Request Status Checklist

### MyTeam
- [ ] Card gallery shows all cards, with unowned cards dimmed and named.
- [ ] CPU opponents playable.
- [ ] Auto Pick lineup button.
- [ ] Auto Sell for Low–Lower Mid cards, with safe confirmation/exclusion rules.
- [ ] Online watch-together mode (spectator-only first version).

### Road to the Ring
- [ ] Character creation temporarily removed/disabled without losing reusable work.
- [ ] Career progression system designed and implemented.
- [ ] Build Creator redesigned with the requested 2K27 × Practical Basketball direction.

### Quality of Life / Other Modes
- [ ] Future leaderboard recorded.
- [ ] Mode names updated to **HardwoodVault** throughout the app.
- [ ] Settings menu and Create a Player entry/icon added.
- [ ] Created players can be added to MyFranchise.
- [ ] Wager Mode Spin the Wheel visible but locked.
- [ ] Events and Settings repositioned and resized in the coming-later area.
- [ ] Main MyNews and MyFranchise MyNews separated.
- [ ] Weekly training limit and day-by-day sim fallback working.
- [ ] Christmas theme applied consistently and designed for seasonal removal.
