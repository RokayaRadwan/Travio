# Travio Deliverable 05 task list

December 22, 2026 · Fouad, Jana, Rokaya

We submit two things: the full project document with a new Chapter 7: Software Testing, and the final source code with a README and any files needed to run it.

The code tasks below were checked against GitHub on 22 December 2026, at commit 7365fca on the main branch: 96 unit tests pass, and the client lints and builds. Everything merged since 21 December is in the change log. Anything still on your own laptop is not counted, so push it.

The SRS wording for every change below is written up in the Claude doc “Travio Deliverable 05: final code, tests and SRS changes”: copy it into both versions of the SRS.

## Chapter numbering

The final document has seven chapters, in the order the deliverables asked for them: requirements, models, design and implementation, then testing. The briefs fix the numbers of Chapters 2, 3 and 7. Chapters 4 to 6 are our grouping of what Deliverables 03 and 04 ask for.

| Final chapter | Sections | In the Deliverable 04 SRS | Asked for in |
| --- | --- | --- | --- |
| 1 Introduction | 1.1–1.5 | Chapter 1 | Before Deliverable 02 |
| 2 Overall description | 2.1–2.5 | Chapter 2 | Deliverable 02 |
| 3 Interfaces | 3.1–3.3 | Chapter 3 | Deliverable 02 |
| 4 Requirements | 4.1 Functional, 4.2 Non-functional | Chapters 4 and 5 | Deliverable 03 |
| 5 Use cases and sequence diagrams | 5.1 Use case diagram, 5.2 Use case descriptions, 5.3 Sequence diagrams | Chapters 6 and 7 | Deliverable 03 |
| 6 Architecture, design and implementation | 6.1 Architecture, 6.2 ERD, 6.3 Class diagram, 6.4 Implementation | 9.3, 9.1, 9.2 and Chapter 8 | Deliverable 04; implementation status from Deliverable 03 |
| 7 Software Testing | 7.1 Accounts and trips, 7.2 Itinerary and collaboration, 7.3 Budget and expenses | New | Deliverable 05 |

### After each change

Every change, in code or in the report, goes through the same steps, so the code, the SRS, this task list and Notion always agree.

1. Make the change on its own branch (a database change gets its own small pull request), run `npm test`, the client lint and build, then open a pull request. The next person in the review rotation reviews it before it is merged into main. After a database change is merged, run `npx prisma migrate deploy` once, then everyone runs `npx prisma generate`.
2. Test it on main: rerun the test cases it affects, and record the result, date, who ran it and screenshots under Test results.
3. Add a row to the Change log: the date, the change, the owner, the requirements and use cases it touches, and what to update in the final document.
4. Update the SRS in both versions, the Claude doc and the LaTeX one: requirements, use cases, figures and screenshots, the status table in 6.4.1, the changes in 6.4.2, Chapter 7, and the commit the document names.
5. If a planned feature or task won't be built, remove it from the SRS, with every place that mentions it.
6. Update this checklist: tick the finished task and Report items, add new items for anything the change leaves to do, and reword items it has made out of date. Make the same changes in Notion.
7. Check that main still builds and passes its tests, and that the SRS and the README match the code.

## Fouad: accounts, trips and renumbering

### Test cases to run and write up

- [x]  **TC-01 Register with a new email** (UC-01, FR-01). Expected: the account is created and Home opens.
- [x]  **TC-02 Register with an email already in use** (UC-01, FR-01). Expected: “This email is already registered. Log in instead.”
- [x]  **TC-03 Log in with correct details** (UC-02, FR-03). Expected: Home opens.
- [x]  **TC-04 Log in with a wrong password** (UC-02, FR-03). Expected: “Email or password is incorrect”.
- [x]  **TC-05 Create a trip** (UC-08, FR-11). Expected: the trip page opens with you as organizer.
- [x]  **TC-06 Create a trip that ends before it starts** (UC-08, FR-11). Expected: “End date must be on or after the start date”; no trip is saved.
- [x]  **TC-07 Create an invite link and accept it** (UC-09, UC-10, FR-12, FR-14). Expected: the trip opens for the new participant, who appears in Members.
- [x]  **TC-08 Open a used invite link from a third account** (UC-10, FR-14). Expected: a message says why the link no longer works; nobody is added.
- [x]  **TC-09 Remove a member whose balance is settled** (UC-12, FR-17). Expected: “[name] was removed from the trip”.
- [x]  **TC-10 Remove a member whose balance is not settled** (UC-12, FR-59). Expected: “Settle this member’s balance before removing them”; the member stays.

### Code

- [x]  Get the edit-trip feature merged (UC-11, FR-16).
- [ ]  Set the code-freeze date and share it with the team (agreed in the retrospective). Proposed: 22 December 2026 at commit 7365fca, with only fixes for failed tests after it. Fouad confirms and tells the team.
- [x]  Decide what happens to activities when a trip’s dates are shortened. The app lists the activities and open proposals on the removed days and deletes them only after “Delete them and save” (pull request 23).
- [x]  Show the suspended message when a suspended user reloads the page (NFR-09) (pull request 22).
- [x]  Open the login screen when a session expires while the page is open (UC-08, Chapter 4). It shows “Your session has ended. Please log in again.” (pull request 22)

### Agreed features not in the code yet

The brief does not require these. Finish what you can, and keep the rest listed as not built in section 6.4.

- [x]  Invitation emails (FR-13): built (pull request 29). Verification email (FR-02): dropped, removed from the SRS
- [x]  Lockout (FR-05): built, 5 wrong passwords block login for 15 minutes (pull request 28). Two-factor login (FR-04): dropped, removed from the SRS
- [x]  Password reset (FR-06) (pull request 26)
- [x]  Profile and settings (FR-08) (pull request 25)
- [x]  Notifications (FR-10) (pull request 31)
- [x]  Destination search (UC-08) (pull request 30)
- [x]  Abuse reports and the remaining health checks (UC-30, UC-31): new FR-60 (pull requests 32, 35 and 38)
- [x]  HTTPS deployment and daily backups (NFR-07, NFR-27): dropped, removed from the SRS

### Document

- [x]  Rewrite section 1.5 for the seven chapters.
- [x]  Update the Document information table: the new chapter numbers and the Deliverable 05 date.
- [x]  Remove the mention of the Use Case Register from UC-30. It is our internal document.
- [x]  Remove “Planned; not part of the first implementation” from UC-11, which now works.
- [ ]  Add the Invitations page (pull request 36), the itinerary map (pull request 38) and the other new features to the SRS, as written in the Claude doc of SRS changes.
- [ ]  Correct UC-09 and its sequence diagram: an invite link is created when the dialog opens, and the button inside says “Make a new link”. UC-09 is corrected (22 December); sequence diagram 5.2b still says “Create invite link”.
- [x]  Correct UC-10: the button says “Join trip”, not “Accept”.

## Jana: itinerary, proposals and Chapter 7

### Test cases to run and write up

- [x]  **TC-11 Add an activity** (UC-14, FR-24). Expected: “Activity added”, shown in time order.
- [x]  **TC-12 Add an activity with no name** (UC-14, FR-25). Expected: “Name is required”; nothing is saved.
- [x]  **TC-13 Add an overlapping activity** (UC-14, FR-26). Expected: a warning names the other activity; after Continue anyway, both are marked.
- [x]  **TC-14 Move an activity to another day** (UC-15, FR-28). Expected: “Activity updated”; it shows only on the new day.
- [x]  **TC-15 Delete an activity** (UC-16, FR-29). Expected: after confirming, “Activity deleted” and it leaves the list.
- [x]  **TC-16 Propose an activity for a future day** (UC-18, FR-32). Expected: “Proposal created”, with the voting deadline.
- [x]  **TC-17 Propose an activity for today** (UC-18, FR-32). Use a trip that includes today. Expected: “Activities must be proposed at least one day ahead”.
- [x]  **TC-18 Vote Yes, then switch to No** (UC-19, FR-34, FR-35). Expected: “Vote recorded”; the member is counted once.
- [x]  **TC-19 Vote after the proposal is decided** (UC-19, FR-34). Keep Decisions open as the participant while the organizer decides, then vote. Expected: “Voting on this proposal is closed”.
- [x]  **TC-20 Approve a proposal** (UC-20, FR-36, FR-38). Expected: the activity joins the itinerary, marked “Proposed by [name]”.

### Document

- [x]  Set up Chapter 7 with three sections that match section 4.1: 7.1 Accounts and trips, 7.2 Itinerary and collaboration, 7.3 Budget and expenses.
- [x]  Collect all 30 test cases and put them in the brief’s table format.
- [ ]  Proofread the whole document: chapter numbers, figure numbers, cross-references and page breaks.
- [ ]  Export the final PDF.

### Code

- [x]  Fix the message a participant gets when adding an activity through the API. The server says “Only the trip organizer can do this”, but FR-24 and UC-14 promise “Only the organizer can add or change activities directly. Propose it instead.”
- [x]  Show the proposer and who voted on decided proposals, as FR-33 says, or shorten FR-33 to match the screen.
- [x]  Follow Rokaya’s README on a fresh copy of the project, exactly as written, and report every step that fails. Done by Claude, for Fouad, on 22 December at fb4a2da with a private database: every step worked, 87 tests passed and TC-01 to TC-08 passed on it.

### Report against the code

You took this review on in the retrospective.

- [x]  Correct sections 1.2 and 2.2, which say participants add activities. FR-24 and the code allow only the organizer; participants propose them.
- [x]  Correct section 2.3 and Table 2.1, which describe a local database. Section 1.3 and the code use one shared Supabase database.
- [x]  Correct FR-37 and UC-20: votes are settled when someone next opens the trip or votes after the deadline, not exactly at 00:00.
- [x]  Match the save error in UC-15 and the vote error in UC-19 to the messages the app shows.
- [x]  Recheck the Chapter 6 diagrams and the commit they name after the last merge, and add removedAt to Membership in the ERD and class diagram.

### Agreed features not in the code yet

The brief does not require these. Finish what you can, and keep the rest listed as not built in section 6.4.

- [ ]  Weather forecasts (FR-22). Dropped: stays listed as not built in section 6.4
- [ ]  Travel times and directions (FR-23, FR-31). Dropped: stays listed as not built in section 6.4
- [x]  Live itinerary and proposal updates (FR-30, FR-39)
- [x]  Trip documents (UC-21); the tab only says “Coming soon”
- [x]  Itinerary map and place search (FR-24): built (pull requests 37 and 38). Picking a place from an OpenStreetMap search pins it on the day’s map. Remove it from the not-built list in section 6.4
- [x]  Phone bottom tab bar (NFR-14)
- [ ]  Speed, usability and accessibility tests (NFR-10 to NFR-12, NFR-16, NFR-19). NFR-10, NFR-11, NFR-12 and NFR-19 passed on 22 December (see Test results). NFR-16 is still to be run with 5 people

## Rokaya: expenses, budgets and source code

### Test cases to run and write up

- [x]  **TC-21 Add an expense split equally** (UC-22, FR-40, FR-41). Expected: the expense is listed, and the shares add up to the total.
- [x]  **TC-22 Add a custom split that doesn’t match the total** (UC-22, FR-42). Expected: “The shares must add up to the total”; nothing is saved.
- [x]  **TC-23 Add an expense with letters as the amount** (UC-22, FR-40, FR-58). Expected: an error beside the amount; nothing is saved.
- [x]  **TC-24 Reach a budget’s alert level** (UC-22, FR-54). Set Food to EGP 2,000 with an 80% alert, then add EGP 1,700. Expected: “Food has reached 85% of its budget”.
- [x]  **TC-25 Edit an expense amount** (UC-23, FR-46). Expected: the expense and everyone’s balances update.
- [x]  **TC-26 Edit another member’s expense as a participant** (UC-23, FR-46). Expected: Edit and Delete are hidden, and a direct API request returns 403.
- [x]  **TC-27 Set trip and category budgets** (UC-26, FR-52). Expected: “Budgets saved” and the bars update.
- [x]  **TC-28 Set a budget limit of 0** (UC-26, FR-52). Expected: an error; the previous budgets stay.
- [x]  **TC-29 Record a suggested repayment** (UC-28, FR-50). The payer records it and the receiver confirms it. Expected: “Recorded: A paid B EGP X. Waiting for B to confirm”; after B confirms, the balances update.
- [x]  **TC-30 Record a repayment while the server is stopped** (UC-28, FR-50). Expected: an error message; after a restart, the balances are unchanged.

### Source code

- [x]  Review, test and merge the member removal fix (FR-59), which is written with automated tests. Merge the database change first, then the fix. Members with an unsettled balance can’t be removed, and a removed member’s records are kept so the balances still add up.
- [x]  Fix the Balances card after a failed Record. The error replaces the whole card, but UC-28 says the user can select Record again.
- [x]  Move the seeded trip to future dates. “Alexandria weekend” ran from 18 to 20 December, so its sample proposal is closed. Rerunning the seed does not update a trip that already exists.
- [x]  Merge all finished work into the main branch, then run `npm test` in `Travio/server`.
- [x]  Package the code with the Prisma migrations and seed script. Leave out `node_modules` and `.env`. Travio-source-7365fca.zip, 217 files, in Fouad’s “Travio D05 submission” folder. Unzipped with the .env added, all 96 tests pass and the client builds.
- [ ]  Submit `.env` as a separate file, as in the earlier deliverables, and never commit it. Its DATABASE_URL must now use the Session pooler (port 5432) with `?connection_limit=3`, as in `server/.env.example` (pull request 34). Everyone updates their own .env the same way.
- [x]  Confirm the TA still has access to the repository. It is public since 22 December.
- [x]  Apply and merge two small patches: readme-fr54 (the README no longer mentions the alert email) and 10-remove-balances-soon (the Home side menu no longer shows Balances).

### README

- [x]  Add your use cases, UC-22 to UC-28, to the status table. They are missing completely.
- [x]  Add the expense, balance, budget and repayment routes to the API section.
- [x]  Extend the demo flow past step 5 to cover the itinerary, proposals, expenses and admin area.
- [x]  Update the project structure, which leaves out the itinerary, expense and admin files.
- [x]  Tell the reader to use the submitted `.env` file. The setup steps now say to ask our group chat for the password, which the TA can’t do.
- [x]  Add how to run the unit tests, and a known issues section.

### Agreed features not in the code yet

The brief does not require these. Finish what you can, and keep the rest listed as not built in section 6.4.

- [x]  Receipt upload (FR-44)
- [x]  Partial and deleted repayments (FR-51)
- [x]  Budget alert emails (FR-54): not built, so removed from the SRS on 22 December
- [x]  Personal budget (FR-56)
- [x]  Live expense updates (FR-57)
- [ ]  Expense speed test (NFR-26): passed on 22 December on a private database copy, 95% of loads within 82 ms and saves within 18 ms (section 6.4.1). First-time user test (NFR-29): still to be run with 5 people

### Document

- [x]  Turn old Chapter 8 into section 6.4: 6.4.1 Use case status, 6.4.2 Changes since Deliverable 03, 6.4.3 Setup and run, 6.4.4 Demonstration.
- [x]  In 6.4.1, update the commit and date, and change UC-11 and UC-21 to Working.
- [x]  In 6.4.1, add what is still missing to UC-14 and UC-15: place search.
- [x]  Update the “not implemented yet” list: remove FR-16, FR-30, FR-39 and FR-59. NFR-13 (reconnecting) and NFR-14 (phone tab bar) are now built too.
- [x]  Remove the known issue about removing members, which is now fixed, and update UC-12 and FR-59 to match. Add to FR-46 and FR-47 that an expense can’t be changed once someone in it has been removed.
- [x]  Match the setup steps in 6.4.3 to the README.
- [x]  Correct demo steps 3 and 4 in 6.4.4: the invite link is created when the dialog opens, and the button to join says “Join trip”.
- [x]  Convert Jana's latest SRS to LaTeX and add your parts to it: section 6.4, the TC-21 to TC-30 results, a Chapter 7 summary, your requirements and use cases, and new figures 3.6, 3.7, 6.1, 6.2 and 6.3.
- [x]  Make the same changes in Jana's Claude doc, so the normal version matches the LaTeX one.

### Submission

- [ ]  Upload the document, source code, README and supporting files once Fouad and Jana confirm.

## All three

- [ ]  Write each test case with every field in the brief’s table: ID and use case, preconditions, test data, steps, expected result, actual result and status, postconditions.
- [ ]  Fill in the actual result only after running the test. If it fails, record Fail, then fix the problem and run it again.
- [ ]  Create your own new trip for testing. We share one database, so testing in the same trip would change each other’s results.
- [ ]  Send Rokaya any changes to your use cases for the status table in section 6.4.1.
- [ ]  The day before the demo, run `npm run seed:demo` in `server/`. It dates the demo trips around that day. Log in as nour@travio.test (password travio123); the README lists what each account shows.
- [ ]  **This is the last sprint before submission, so check your parts of the report for planned features or tasks that were never built, and remove them from the SRS, with every place that mentions them: requirements, use cases, diagrams, tables and section 6.4.**

### Order of work

1. Fouad sets the code-freeze date. Before it, Rokaya fixes FR-59, Jana reviews the report against the code, and everyone pushes their remaining code.
2. Rokaya merges everything into the main branch and finishes the README.
3. Each of us runs our 10 tests on that merged version, while Jana also checks the README.
4. Fouad renumbers the document, and Rokaya updates section 6.4.
5. Jana adds Chapter 7, proofreads and exports the PDF.
6. Rokaya uploads everything.

## Report

### Fouad

- [x]  Reorder the chapters and sections to match the chapter table at the top of this document.
- [x]  Renumber the figures: 6.1 becomes 5.1; 7.1a–7.3b become 5.2a–5.4b; 9.3 becomes 6.1; 9.1a and 9.1b become 6.2a and 6.2b; 9.2a and 9.2b become 6.3a and 6.3b.
- [x]  Correct the references that name old numbers: “7.1” in UC-08 and UC-09 becomes 5.3.1, “7.2” in UC-14 becomes 5.3.2, “Chapter 6” in the sequence diagrams’ introduction becomes section 5.2, and “Chapter 8” in section 3.2 and under the UC-14 sequence diagram becomes section 6.4.
- [ ]  Put a profile and settings figure in section 3.1. The Settings page is now built (pull request 25), so use its screenshot (3.x-settings.png in the evidence folder) instead of the old wireframe labelled as planned.

### Jana

- [x]  Add a screenshot of the Decisions tab to section 3.1. Voting is a core feature, but its screen has no figure.

### Rokaya

- [x]  Write section 6.4.2, Changes since Deliverable 03, covering trip editing and the member removal fix. Deliverable 04 asks for this, and the SRS does not have it yet.
- [x]  Update the ERD (6.2) and class diagram (6.3): add the Receipt table, one per expense, personalBudget on Membership and confirmedAt on Repayment. Note that Expense.receiptPath is no longer used.
- [x]  In UC-27 step 4, say the limit must be greater than 0, as the app requires, instead of “0 or more”.
- [x]  In FR-44, say that only the person who recorded the expense or the organizer can attach or remove its receipt, as for editing (UC-23). Every trip member can open it.
- [x]  In FR-50, FR-51 and UC-28, describe how repayments work now: the payer records the full amount, or part of it with Other amount, and the receiver or the organizer confirms it before the balances change. While it waits, the receiver can reject it and the payer can withdraw it. Once confirmed, the payer or the organizer can delete it. A repayment the organizer records counts at once.
- [x]  Remove the budget alert email, which was planned but not built, from FR-54 and from every place that mentions it (1.3, 2.3, 3.2, 6.1, 6.4.1).
- [x]  Remove the line from UC-22 to the Email service in Figure 5.1, and fix the figure's own label, which said Figure 6.1.
- [x]  Remove the planned Balances page from the Home side menu: retake Figure 3.3 and update section 3.1.
- [x]  Run the NFR-26 timing test and record the result in section 6.4.1.

## Test results

Results of the tests we have run. Jana uses these to fill in Chapter 7.

| Test | Status | Actual result | Run by | Date | Screenshots |
| --- | --- | --- | --- | --- | --- |
| TC-01 Register with a new email | Pass | Home (/) opened with the heading “My trips” and no trips. | Claude, for Fouad | 22 Dec 2026 | TC-01-1-register-form, TC-01-2-home |
| TC-02 Register with an email already in use | Pass | “This email is already registered. Log in instead.” under the Email field; the page stayed on /register. | Claude, for Fouad | 22 Dec 2026 | TC-02-email-taken |
| TC-03 Log in with correct details | Pass | Home (/) opened with “My trips”. | Claude, for Fouad | 22 Dec 2026 | TC-03-logged-in |
| TC-04 Log in with a wrong password | Pass | “Email or password is incorrect”; the page stayed on /login. | Claude, for Fouad | 22 Dec 2026 | TC-04-wrong-password |
| TC-05 Create a trip | Pass | The trip page opened with “You’re the organizer”, “Wed 10 – Sat 13 Feb 2027 · Aswan, Egypt” and the Invite button. | Claude, for Fouad | 22 Dec 2026 | TC-05-1-form, TC-05-2-trip-page |
| TC-06 Create a trip that ends before it starts | Pass | “End date must be on or after the start date” under End date, with “Please fix the highlighted fields”. The user’s trip count was 0 before and after. | Claude, for Fouad | 22 Dec 2026 | TC-06-end-before-start |
| TC-07 Create an invite link and accept it | Pass | The dialog showed the link straight away. The join page showed the trip, and Join trip opened it. Members listed “Mona Hassan” and “Karim Adel (you)”. | Claude, for Fouad | 22 Dec 2026 | TC-07-1-invite-link, TC-07-2-join-page, TC-07-3-participant-in-members |
| TC-08 Open a used invite link from a third account | Pass | “This invite link has already been used. Ask the organizer for a new one.”, with Go to my trips and no Join trip button. Members still listed only Mona and Karim, and Salma had 0 trips. | Claude, for Fouad | 22 Dec 2026 | TC-08-used-link |
| TC-09 Remove a member whose balance is settled | Pass | The participant was removed and got “Trip not found” on the trip page. The Balances card still loaded, and the shared expense stayed in the list without Edit or Delete. | Rokaya | 21 Dec 2026 | TC-09-1-member-removed, TC-09-2-balances-after, TC-09-3-no-access |
| TC-10 Remove a member whose balance is not settled | Pass | Removal was refused with “Settle this member’s balance before removing them”, and the participant stayed in the trip. | Rokaya | 21 Dec 2026 | TC-10-removal-refused |
| TC-11 Add an activity | Pass | “Activity added” both times; Nubian Museum (09:30) was listed above Philae Temple (13:00), although it was added second. | Claude, for Jana | 21 Dec 2026 | TC-11-activity-added |
| TC-12 Add an activity with no name | Pass | “Name is required” under the Name field; the time and duration stayed in the form, and nothing was saved. | Claude, for Jana | 21 Dec 2026 | TC-12-name-required |
| TC-13 Add an overlapping activity | Pass | Warning “This overlaps with Philae Temple (13:00–15:00)”; after Continue anyway both activities were marked, for both members. | Claude, for Jana | 21 Dec 2026 | TC-13-1-overlap-warning, TC-13-2-both-marked |
| TC-14 Move an activity to another day | Pass | “Activity updated”; Felucca ride showed only on Day 3, and the old overlap marker was gone. | Claude, for Jana | 21 Dec 2026 | TC-14-1-new-day, TC-14-2-old-day |
| TC-15 Delete an activity | Pass | Asked “Delete Nubian Museum?”; after confirming, “Activity deleted” and only Philae Temple remained. | Claude, for Jana | 21 Dec 2026 | TC-15-1-confirm, TC-15-2-deleted |
| TC-16 Propose an activity for a future day | Pass | “Proposal created. Voting closes Thu 24 Dec at 00:00”; the proposal showed as Open. | Claude, for Jana | 21 Dec 2026 | TC-16-1-form, TC-16-2-created |
| TC-17 Propose an activity for today | Pass | “Activities must be proposed at least one day ahead” under the Day field; nothing was saved. | Claude, for Jana | 21 Dec 2026 | TC-17-today-refused |
| TC-18 Vote Yes, then switch to No | Pass | “Vote recorded” both times; counts went from Yes 1, No 0 to Yes 0, No 1, with one vote stored. | Claude, for Jana | 21 Dec 2026 | TC-18-1-voted-yes, TC-18-2-switched-to-no |
| TC-19 Vote after the proposal is decided | Pass | With the participant's live connection down, “Voting on this proposal is closed”; the vote stayed No. | Claude, for Jana | 21 Dec 2026 | TC-19-voting-closed |
| TC-20 Approve a proposal | Pass | “Proposal approved and added to the itinerary”; the activity appeared on Day 4, marked “Proposed by Jana Participant”. | Claude, for Jana | 21 Dec 2026 | TC-20-1-approved, TC-20-2-in-itinerary |
| TC-21 Add an expense split equally | Pass | “Added Taxi from the station · EGP 600.00”. The form showed EGP 300.00 for each member, and the expense was listed as split 2 ways. Balances: the organizer gets back EGP 300.00 and the participant owes EGP 300.00. | Claude, for Rokaya | 22 Dec 2026 | TC-21-1-equal-split-form, TC-21-2-expense-listed |
| TC-22 Add a custom split that doesn’t match the total | Pass | With EGP 200 and EGP 100 for an EGP 500 expense, the form showed “Total split: EGP 300.00 of EGP 500.00”, and Save showed “The shares must add up to the total”. The list stayed at 1 expense. | Claude, for Rokaya | 22 Dec 2026 | TC-22-shares-dont-add-up |
| TC-23 Add an expense with letters as the amount | Pass | “Enter an amount, e.g. 1500 or 1500.50” under the Amount field, which was marked invalid. The list stayed at 1 expense. | Claude, for Rokaya | 22 Dec 2026 | TC-23-amount-error |
| TC-24 Reach a budget’s alert level | Pass | “Food has reached 85% of its budget”. The Food bar showed EGP 1,700.00 / EGP 2,000.00 in amber with “Reached 85% of its budget”. | Claude, for Rokaya | 22 Dec 2026 | TC-24-budget-alert |
| TC-25 Edit an expense amount | Pass | Taxi from the station changed from EGP 600 to EGP 900: “Updated Taxi from the station · EGP 900.00”. What the participant owes went from EGP 1,150.00 to EGP 1,300.00, on both members’ screens without reloading. | Claude, for Rokaya | 22 Dec 2026 | TC-25-amount-edited |
| TC-26 Edit another member’s expense as a participant | Pass | The participant saw no Edit or Delete on the organizer’s expense. A direct PUT and DELETE both returned 403 “Only the person who recorded this expense or the organizer can change it”, and the expense was unchanged. | Claude, for Rokaya | 22 Dec 2026 | TC-26-1-no-edit-delete |
| TC-27 Set trip and category budgets | Pass | Whole trip EGP 5,000 and Transport EGP 1,000: “Budgets saved”. The bars showed EGP 2,600.00 / EGP 5,000.00 and EGP 900.00 / EGP 1,000.00 with “Reached 90% of its budget”, for the participant too. | Claude, for Rokaya | 22 Dec 2026 | TC-27-1-budgets-form, TC-27-2-budgets-saved |
| TC-28 Set a budget limit of 0 | Pass | Food set to 0: “Enter each limit as an amount, e.g. 2000 or 2000.50”, with the box marked red. Nothing was saved, and after Cancel the Food budget was still EGP 2,000.00. A direct API request with 0 returned 400 “Enter a limit greater than zero”. | Claude, for Rokaya | 22 Dec 2026 | TC-28-limit-zero |
| TC-29 Record a suggested repayment | Pass | The participant, who owed the money, selected Record: “Recorded: Test Participant paid Test Organizer EGP 1,300.00. Waiting for Test Organizer to confirm”, and the balances didn’t change. The organizer selected Confirm: “Confirmed: Test Participant paid Test Organizer EGP 1,300.00”, and both members showed as settled, on both screens without reloading. | Claude, for Rokaya | 22 Dec 2026 | TC-29-1-recorded-waiting, TC-29-2-confirmed |
| TC-30 Record a repayment while the server is stopped | Pass | “Couldn't record the repayment. Please try again.” appeared inside the Balances card, with the balances and Record still shown. Nothing was saved. After the server restarted, the participant recorded it, the organizer confirmed it, and both showed as settled. Rerun after the confirm step was added. | Rokaya; rerun by Claude | 22 Dec 2026 | TC-30-1-record-failed |
| NFR-10 Pages load within 2 s | Pass | 21 of 22 timed loads (95.5%) were under 2 s on the shared database. One proposal took 10.7 s; ten repeats of it took 1.09–1.27 s. | Claude, for Fouad | 22 Dec 2026 | nfr-raw.json |
| NFR-11 Itinerary on a slow phone connection | Pass | Over Fast 4G (165 ms, 8.1/1.35 Mbit/s), 20 of 20 under 2 s: opening the itinerary about 0.87 s, switching day about 0.06 s. | Claude, for Fouad | 22 Dec 2026 | NFR-11-day-with-20-activities |
| NFR-12 Saves within 1 s | Pass | All 100 saves under 1 s. 95th percentile: add 0.69 s, edit 0.90 s, delete 0.65 s, propose 0.70 s, vote 0.56 s. It failed first (adding took about 2.15 s); the Session pooler fix (pull request 34) made it pass. | Claude, for Fouad | 22 Dec 2026 | nfr-raw.json |
| NFR-19 Accessibility | Pass | Lighthouse accessibility 100 on Itinerary and Decisions, phone and desktop; rerun with the day’s map on screen: still 100. | Claude, for Fouad | 22 Dec 2026 | NFR-19-itinerary-mobile, NFR-19-itinerary-desktop, NFR-19-decisions-mobile, NFR-19-decisions-desktop |

## Change log

Every finished change is listed here, newest first. Rokaya uses it to write section 6.4.2, Changes since Deliverable 03.

| Finished | Change | Owner | Related to | Update in the final document |
| --- | --- | --- | --- | --- |
| 22 Dec 2026 | Checked main at 7365fca: 96 unit tests, lint and build pass. The packaged zip, unzipped with the .env, passes the same checks and the shared database is up to date | Claude, for Fouad | Whole app | Commit 7365fca in Chapter 6 and 6.4.1; test count in 6.4.1 |
| 22 Dec 2026 | Demo data: `npm run seed:demo` adds six people and four trips dated around today that show every feature; rerunning rebuilds only those (pull request 39) | Claude, for Fouad | Demo, README | 6.4.3 setup; 6.4.4 demonstration |
| 22 Dec 2026 | Itinerary map and place search: pick a place from an OpenStreetMap search, and each day shows numbered pins in time order. System health also checks the map service (pull request 38) | Claude, for Fouad | FR-24, FR-19, UC-13, UC-14, UC-31 | FR-24; FR-19; UC-13; UC-14; UC-31; itinerary screenshot in 3.1; 6.1; 6.4.1; remove FR-24’s map from the “not implemented” list; 6.4.2 |
| 22 Dec 2026 | Added lat and lng to Activity and Proposal (pull request 37, applied to the shared database) | Claude, for Fouad | FR-24 | ERD in 6.2; class diagram in 6.3 |
| 22 Dec 2026 | Invitations page: the invitations emailed to you, with Join trip and Decline (pull request 36) | Claude, for Fouad | UC-10 | UC-10; Home side menu in 3.1 (no longer Soon); 6.4.1 |
| 22 Dec 2026 | System health checks the email service by logging in to the SMTP server (Not set up without SMTP_URL); the weather tile is gone (pull request 35) | Claude, for Fouad | UC-31, FR-19 | FR-19; UC-31; screenshot UC-31-system-health; 6.4.1; 6.4.2 |
| 22 Dec 2026 | The app connects through Supabase’s Session pooler (port 5432) with at most 3 connections per server. A query takes about 65 ms instead of 305 ms, and adding an activity about 0.45 s instead of 2.15 s. Every .env, including the submitted one, needs the new DATABASE_URL (pull request 34) | Claude, for Fouad | NFR-12, NFR-10, setup | 6.4.3 setup; the submitted .env; NFR results in 6.4.1 and Chapter 7 |
| 22 Dec 2026 | README demo steps 17 to 20: the bell, Settings, Forgot password and an abuse report (pull request 33) | Claude, for Fouad | README | 6.4.4 demonstration |
| 22 Dec 2026 | Abuse reports: a member reports another member from the Members tab; the admin suspends the account or dismisses the report, and the reporter is notified (pull request 32) | Claude, for Fouad | UC-30, new FR-60 | FR-60 in 4.1; UC-30 in 5.2; screenshots in 3.1; Report in 6.2 and 6.3; 6.4.1; 6.4.2 |
| 22 Dec 2026 | Notifications behind the bell on every screen, live, with an unread count and Mark all as read (pull request 31) | Claude, for Fouad | UC-07, FR-10 | FR-10; UC-07; 3.1; Notification in 6.2 and 6.3; 6.1; 6.4.1; 6.4.2 |
| 22 Dec 2026 | Destination search: the trip form suggests places from a built-in list of 250 while typing (pull request 30) | Claude, for Fouad | UC-08, FR-11 | FR-11; UC-08 (no Maps actor); 3.2/3.3 interfaces; 6.4.1 |
| 22 Dec 2026 | Invitation emails: the organizer emails a link from the Invite dialog; an existing account is also notified (pull request 29) | Claude, for Fouad | UC-09, FR-13 | FR-13; UC-09 A2; 6.4.1; 6.4.2 |
| 22 Dec 2026 | Login lockout: 5 wrong passwords in a row block login for 15 minutes; a password reset ends it (pull request 28) | Claude, for Fouad | UC-02, FR-05 | FR-05; UC-02 E3; 6.4.1; 6.4.2 |
| 22 Dec 2026 | Added failedLogins and lockedUntil to User, and the Notification and Report tables (pull request 27, applied to the shared database) | Claude, for Fouad | FR-05, FR-10, UC-30 | ERD in 6.2; class diagram in 6.3 |
| 22 Dec 2026 | Password reset by emailed link, single use, 1 hour; logs out every other session (pull request 26) | Claude, for Fouad | UC-03, FR-06 | FR-06; UC-03; 3.1 Figure 3.2 text; 6.4.1; 6.4.2 |
| 22 Dec 2026 | Settings page: change name, email and password; a password change logs out other sessions (pull request 25) | Claude, for Fouad | UC-05, FR-08 | FR-08; UC-05; Settings screenshot in 3.1; 6.4.1; 6.4.2 |
| 22 Dec 2026 | Added the PasswordReset table and passwordChangedAt on User (pull request 24, applied to the shared database) | Claude, for Fouad | FR-06, FR-08 | ERD in 6.2; class diagram in 6.3 |
| 22 Dec 2026 | Shortening a trip’s dates lists the activities and open proposals on the removed days and deletes them only after Delete them and save (pull request 23) | Claude, for Fouad | UC-11, FR-16 | FR-16; UC-11 A1; 6.4.2 |
| 22 Dec 2026 | A suspended user who reloads sees the suspended message, and a session that ends while the page is open opens the login screen with “Your session has ended. Please log in again.” (pull request 22) | Claude, for Fouad | NFR-09, Chapter 4 rule on 401 | 6.4.1; 6.4.2 |
| 22 Dec 2026 | Removed from the SRS as not built: verification email (FR-02), two-factor login (FR-04), HTTPS deployment (NFR-07) and daily backups (NFR-27) | Fouad | FR-02, FR-04, NFR-07, NFR-27 | Every place that mentions them: Chapter 4, use cases, 6.4.1 “not implemented” list |
| 22 Dec 2026 | Checked main at e453cd9: 60 unit tests, lint and build pass; a fresh database built from the migrations and seed passes the repayment (34) and receipt (40) API checks, TC-21 to TC-30 in the browser and a 13-step smoke test of the other screens | Claude, for Rokaya | Whole app | Commit e453cd9 in Chapter 6 and 6.4.1; rerun noted in 7.3 |
| 22 Dec 2026 | The Home side menu no longer shows a planned Balances page (pull request 21) | Rokaya | UC-25 | Done: Figure 3.3 and its text in 3.1; changes in 6.4.2 |
| 22 Dec 2026 | README no longer mentions the budget alert email (pull request 20) | Rokaya | FR-54 | Done: changes in 6.4.2 |
| 22 Dec 2026 | Final SRS: Jana's SRS converted to LaTeX with Rokaya's parts added, the same changes made in the Claude doc, and the budget alert email, which was never built, removed from FR-54 | Rokaya | FR-40 – FR-59, UC-22 – UC-28 | Done in the Claude doc and the LaTeX version: 1.3, 2.3, 3.1, 3.2, Chapter 4, UC-22 – UC-28, 6.1 – 6.4, 7.3 |
| 22 Dec 2026 | Repayments: the payer records the full amount or part of it, and the receiver (or the organizer) confirms it before the balances change. While it waits, the receiver can reject it and the payer can withdraw it; once confirmed, the payer or the organizer can delete it. Nobody can record more than is still owed (pull request 19) | Rokaya | FR-50, FR-51, UC-28 | FR-50, FR-51 and UC-28 wording (see Report); Figure 3.7 text in 3.1; UC-28 in 6.4.1; remove FR-51 from the “not implemented” list; changes in 6.4.2; TC-29 in Chapter 7 |
| 22 Dec 2026 | Added the confirmedAt column to Repayment; existing repayments were marked as confirmed (pull request 18, applied to the shared database) | Rokaya | FR-50, FR-51 | ERD in 6.2; class diagram in 6.3 |
| 22 Dec 2026 | Final README: setup with the submitted .env file, a 15-step demo, the full project structure, how to run the tests, UC-22 to UC-28 in the status table and a known issues section. The client folder’s template README now points to it (pull request 17) | Rokaya | README | Match the setup steps in 6.4.3 and the demo in 6.4.4 to it |
| 22 Dec 2026 | Receipts: one JPG, PNG or PDF up to 5 MB per expense, which every trip member can open. Personal budget: a private limit on the Expenses tab, compared with your own shares. Expense, receipt, repayment and budget changes appear for every member with the trip open (pull request 16) | Rokaya | FR-44, FR-56, FR-57, UC-22, UC-27 | FR-44 and UC-27 wording (see Report); Figure 3.7 text in 3.1; UC-22 and UC-27 to Working in 6.4.1; remove FR-44, FR-56 and FR-57 from the “not implemented” list; changes in 6.4.2 |
| 22 Dec 2026 | Added the Receipt table and the personalBudget column on Membership (pull request 15, applied to the shared database) | Rokaya | FR-44, FR-56 | ERD in 6.2; class diagram in 6.3 |
| 22 Dec 2026 | The sample trip always starts a week after the seed is run. Rerunning the seed moves a trip that has started, with its activities and proposals, and reopens the sample proposal (pull request 14) | Rokaya | Seed data, demo | Setup in 6.4.3; demo in 6.4.4 |
| 21 Dec 2026 | If recording a repayment fails, the Balances card stays on screen with the error inside it, so Record can be selected again (pull request 13) | Rokaya | UC-28 | Changes in 6.4.2; the app now matches UC-28 E2 |
| 21 Dec 2026 | Live updates: activities, proposals, votes, decisions and documents appear for every member with the trip open, with “Reconnecting…” while offline (pull request 12) | Jana | FR-30, FR-39, NFR-13, UC-13 to UC-20 | Done in 1.3, Table 3.1, 5.2, 6.1. Still to do: status in 6.4.1; remove FR-30 and FR-39 from the “not implemented” list; changes in 6.4.2 |
| 21 Dec 2026 | Trip documents: members upload, open and download JPG, PNG or PDF files up to 5 MB, stored in the database (pull requests 11 and 12) | Jana | UC-21 | Done in 1.3, 3.1, 5.2, 6.1 to 6.3. Still to do: UC-21 to Working in 6.4.1; changes in 6.4.2 |
| 21 Dec 2026 | Phone bottom tab bar below 768 px (pull request 12) | Jana | NFR-14 | Still to do: remove NFR-14 from the “not implemented” list in 6.4.1; changes in 6.4.2 |
| 21 Dec 2026 | Fixed: opening a trip in several places after a voting deadline could add the approved activity twice (pull request 12) | Jana | FR-37, FR-38 | Changes in 6.4.2 |
| 21 Dec 2026 | Participants adding an activity get “Propose it instead”; decided proposals show the proposer and voters (pull request 10) | Jana | FR-24, FR-33 | Changes in 6.4.2 |
| 21 Dec 2026 | Removing a member no longer deletes their expenses, shares and repayments. A member with an unsettled balance can’t be removed (pull request 9, with 8 automated tests) | Rokaya | UC-12, FR-59 | FR-46, FR-47 and FR-59 in 4.1; UC-12 in 5.2; status in 6.4.1; changes in 6.4.2 |
| 21 Dec 2026 | Added the removedAt column to Membership, so removed members can be kept instead of deleted (pull request 8, applied to the shared database) | Rokaya | UC-12, FR-59 | ERD in 6.2; class diagram in 6.3 |
| 21 Dec 2026 | The organizer can edit a trip’s name, destination, dates and description (pull request 7) | Fouad | UC-11, FR-16 | UC-11 in 5.2; status in 6.4.1; changes in 6.4.2 |