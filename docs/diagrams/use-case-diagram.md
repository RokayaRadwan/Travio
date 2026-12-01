# Use case diagram: Travio (Deliverable 03)

All 31 use cases from the use case register, inside the Travio boundary and grouped by area.
Mermaid has no UML use case diagram type, so this is drawn as a flowchart with these conventions:

| Element | Drawn as |
|---|---|
| Actor | rectangle outside the Travio boundary |
| External system (secondary actor) | rectangle marked «external system» |
| Use case | rounded (stadium) shape |
| Association | solid line |
| Generalisation (child → parent) | thick arrow labelled "is a" |
| «extend» (extension → base use case) | dotted arrow labelled «extend» and the extension point |

Trip organizer is a Trip participant, which is a Registered user, so the organizer inherits every
participant and registered-user line; only organizer-only use cases get their own organizer lines.

GitHub renders it (in VS Code, add the "Markdown Preview Mermaid Support" extension). To export a PNG or SVG for the
report, paste the code block into https://mermaid.live.

```mermaid
flowchart LR
    Visitor["Visitor"]
    RU["Registered user"]
    TP["Trip participant"]
    TO["Trip organizer"]
    Admin["System administrator"]

    Email["«external system»<br/>Email service"]
    Maps["«external system»<br/>Maps service"]
    Weather["«external system»<br/>Weather service"]

    TO ==>|is a| TP
    TP ==>|is a| RU

    subgraph Travio["Travio"]
        subgraph Accounts["Accounts & trip management"]
            UC01(["UC-01 Register account"])
            UC02(["UC-02 Log in"])
            UC03(["UC-03 Reset forgotten password"])
            UC04(["UC-04 Log out"])
            UC05(["UC-05 Manage profile and settings"])
            UC06(["UC-06 View my trips"])
            UC07(["UC-07 View notifications"])
            UC08(["UC-08 Create trip"])
            UC09(["UC-09 Invite members"])
            UC10(["UC-10 Respond to invitation"])
            UC11(["UC-11 Edit trip details"])
            UC12(["UC-12 Remove member"])
        end
        subgraph Itinerary["Itinerary & collaboration"]
            UC13(["UC-13 View itinerary"])
            UC14(["UC-14 Add activity"])
            UC15(["UC-15 Edit or move activity"])
            UC16(["UC-16 Delete activity"])
            UC17(["UC-17 Get directions to a place"])
            UC18(["UC-18 Create proposal"])
            UC19(["UC-19 Vote on proposal"])
            UC20(["UC-20 Decide on proposal"])
            UC21(["UC-21 Manage trip documents"])
        end
        subgraph Budget["Budget & expense management"]
            UC22(["UC-22 Add expense"])
            UC23(["UC-23 Edit or delete expense"])
            UC24(["UC-24 View expenses"])
            UC25(["UC-25 View budget and balances"])
            UC26(["UC-26 Set trip and category budgets"])
            UC27(["UC-27 Set personal budget"])
            UC28(["UC-28 Record repayment"])
        end
        subgraph Administration["Administration"]
            UC29(["UC-29 Manage user accounts"])
            UC30(["UC-30 Review abuse reports"])
            UC31(["UC-31 Monitor system health"])
        end
    end

    %% Primary actors
    Visitor --- UC01
    RU --- UC02
    RU --- UC03
    RU --- UC04
    RU --- UC05
    RU --- UC06
    RU --- UC07
    RU --- UC08
    RU --- UC10
    TO --- UC09
    TO --- UC11
    TO --- UC12
    TP --- UC13
    TP --- UC14
    TP --- UC15
    TP --- UC16
    TP --- UC17
    TP --- UC18
    TP --- UC19
    TO --- UC20
    TP --- UC21
    TP --- UC22
    TP --- UC23
    TP --- UC24
    TP --- UC25
    TO --- UC26
    TP --- UC27
    TP --- UC28
    Admin --- UC02
    Admin --- UC29
    Admin --- UC30
    Admin --- UC31

    %% Secondary actors
    UC01 --- Email
    UC03 --- Email
    UC09 --- Email
    UC22 --- Email
    UC29 --- Email
    UC08 --- Maps
    UC11 --- Maps
    UC13 --- Maps
    UC14 --- Maps
    UC15 --- Maps
    UC17 --- Maps
    UC13 --- Weather

    %% Extends: the arrow points to the base use case
    UC03 -.->|"«extend» (Forgot password?)"| UC02
    UC09 -.->|"«extend» (Invite members)"| UC08
```
