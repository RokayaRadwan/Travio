# Sequence diagram: Create Trip & Invite Members (UC-08, UC-09)

Each message follows the numbered basic path of the use case descriptions and the code in
`server/src/routes/trips.js`. Solid arrows are calls, dashed arrows are replies.
Messages 1–6 and 9–12 follow UC-08; 13–25 follow UC-09.

GitHub renders it (in VS Code, add the "Markdown Preview Mermaid Support" extension). To export a PNG or SVG for the
report, paste the code block into https://mermaid.live.

```mermaid
sequenceDiagram
    autonumber
    actor Org as Trip organizer
    participant Client as Web client (React)
    participant API as REST API (Express)
    participant DB as Database (SQLite via Prisma)

    Note over Org,DB: UC-08 Create trip
    Org->>Client: Select "Create trip"
    Client-->>Org: Show trip form
    Org->>Client: Enter name, destination, dates, description; submit
    Client->>API: POST /api/trips (session cookie)
    API->>API: requireAuth: verify session
    API->>API: validateTrip(input)
    alt input invalid
        API-->>Client: 400 + message per field
        Client-->>Org: Show field messages
    else input valid
        API->>DB: create Trip + organizer Membership (one transaction)
        DB-->>API: trip
        API-->>Client: 201 { trip }
        Client-->>Org: Open trip page
    end

    Note over Org,DB: UC-09 Invite members (extends UC-08 at "Invite members")
    Org->>Client: Select "Create invite link" (optional email)
    Client->>API: POST /api/trips/:tripId/invitations
    API->>API: requireAuth: verify session
    API->>DB: find Membership(tripId, userId)
    DB-->>API: membership + role
    alt not a member
        API-->>Client: 404 Trip not found
    else participant
        API-->>Client: 403 Only the trip organizer can do this
    else organizer
        API->>API: random token, expiresAt = now + 7 days
        API->>DB: create Invitation
        DB-->>API: invitation
        API-->>Client: 201 { link, expiresAt }
        Client-->>Org: Show link with Copy button
        Org->>Org: Send link to invitee (outside Travio)
    end
```
