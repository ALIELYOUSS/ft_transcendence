# Slots: WeMeet's module of choice (Major, 2 points)

A **Slot** is a short-lived, real-life meetup: a title, a place on the map, a time window, a category and a target number of people. Users publish Slots, others join while seats remain, and every Slot comes with its own real-time group chat. When the time window ends, the server closes the Slot and its chat by itself.

Slots are the reason WeMeet exists. The chat, the map, the calendar and the AI assistant all lead to one action: **joining a Slot and meeting in person**.

| | |
|---|---|
| Owner | maboulah (Marwan Boulahrouf) |
| Backend | `backend/src/slots/` (NestJS module, service, DTOs, tests) |
| Frontend | `frontend/components/slot/` (calendar, booking dialog, Slot editor), `frontend/components/map/` |
| Database | `Slot`, `SlotParticipant`, linked one-to-one to `GroupChat` |
| Category | IV.10 Modules of choice, **Major** |

## Why it deserves Major status

The subject asks a custom module to answer four questions. Here are the answers, each tied to the code.

```mermaid
mindmap
  root((Slots, Major module))
    Why we chose it
      Core of the product
      Turns online interest into real meetups
      No listed module covers it
    Technical challenges
      Concurrent seat booking
      Serializable transactions with retry
      Server-driven lifecycle
      Background expiry job
      Chat membership kept in sync
      Time and geographic validation
    Value added
      Feeds the chat rooms
      Feeds the calendar and the map
      Feeds AI recommendations
    Why 2 points
      Database plus backend plus real time plus 3 UIs
      Solves a real race condition
      As large as the listed Major modules
```

1. **Why we chose it.** WeMeet's goal is to get people off the screen. A Slot is the object that does it: a place, a time and a group. Without Slots the project would be one more social feed.
2. **Technical challenges it addresses.**
   - *Overbooking under concurrency.* Two users clicking "Join" on the last seat at the same millisecond must not both get it. Booking runs in a **PostgreSQL serializable transaction** and retries up to 3 times on a serialization conflict (`P2034`).
   - *A lifecycle owned by the server.* The status (`OPEN`, `FULL`, `CLOSED`) is never trusted from the client. It is recomputed in the same transaction as every join, leave and edit.
   - *Time.* A Slot must start in the future and end after it starts. Nobody can join once it has started, and a background job closes ended Slots every 15 seconds.
   - *Consistency with real time.* Joining adds the user to the Slot's chat; leaving removes them from the chat and from the live Socket.IO room; deleting a Slot deletes its chat and disconnects everyone in it, in one transaction.
3. **How it adds value.** Slots connect every feature: the chat rooms, the calendar, the map pins, and the AI assistant's recommendations all come from the Slots module.
4. **Why Major (2 points) and not Minor.** It covers four layers (schema and migrations, a transactional service, a WebSocket integration, and three frontend views) and solves real concurrency and consistency problems instead of plain CRUD. That is the scope of the listed Major modules, such as "Real-time features" or "Standard user management".

## Where Slots sit in WeMeet

```mermaid
flowchart TB
    subgraph Frontend["Frontend (Next.js)"]
        CAL["Calendar<br/>week and agenda views"]
        MAP["Map<br/>Leaflet pins"]
        BOT["AI assistant<br/>Slot recommendation cards"]
        DLG["Booking dialog and<br/>Slot editor"]
    end
    subgraph Backend["Backend (NestJS)"]
        CTRL["SlotsController<br/>JwtGuard on every route"]
        SVC["SlotsService<br/>validation, transactions,<br/>lifecycle, expiry job"]
        CHAT["ChatService and ChatGateway<br/>one room per Slot"]
        RANK["RankingService<br/>scores open Slots by interest"]
    end
    DB[("PostgreSQL<br/>Slot, SlotParticipant,<br/>GroupChat")]

    CAL -->|"GET /slots, POST, PATCH, DELETE"| CTRL
    DLG -->|"POST /slots/:id/join, leave"| CTRL
    MAP -->|"GET /slots/locations"| CTRL
    BOT -->|"join from the card"| CTRL
    CTRL --> SVC
    SVC -->|"Prisma"| DB
    SVC -->|"openChat, addParticipant,<br/>closeChat, removeUserFromRoom"| CHAT
    RANK -->|"reads open Slots"| DB
```

## Lifecycle

The status is derived on the server from three facts: how many people joined (the host is not counted), the capacity target, and whether the time window has ended.

```mermaid
stateDiagram-v2
    [*] --> OPEN: Host creates it (host joined, chat opened)
    OPEN --> OPEN: Join or leave, seats remain
    OPEN --> FULL: Join reaches capacityTarget
    FULL --> OPEN: A participant leaves or capacity rises
    OPEN --> CLOSED: endAt passed (expiry job)
    FULL --> CLOSED: endAt passed (expiry job)
    CLOSED --> [*]: Chat closed, Slot hidden
```

| State | Join | Leave | Chat |
|---|---|---|---|
| `OPEN` | Allowed until `startAt` | Allowed (not for the host) | Active for participants |
| `FULL` | Refused: "Slot is full" | Allowed, and the Slot reopens | Active |
| `CLOSED` | Refused: "Slot is closed" | Not available | Closed (`isActive = false`), new messages refused |

## The booking engine: joining a Slot safely

```mermaid
sequenceDiagram
    autonumber
    participant U as User
    participant C as SlotsController
    participant S as SlotsService
    participant D as PostgreSQL
    participant CH as ChatService
    U->>C: POST /slots/:id/join (JWT cookie)
    C->>S: join(id, userId from JwtGuard)
    loop up to 3 attempts
        S->>D: BEGIN ISOLATION LEVEL SERIALIZABLE
        S->>D: read the Slot and its participants
        Note over S: reject if ended, started, CLOSED,<br/>or full (unless the host)
        S->>D: already a participant? return it (idempotent)
        S->>D: INSERT SlotParticipant
        S->>D: UPDATE status = FULL or OPEN
        D-->>S: COMMIT, or P2034 serialization conflict
        Note over S: on P2034 retry, after 3 conflicts<br/>409 "Slot is being updated"
    end
    S->>CH: openChat(slotId), addParticipant(slotId, userId)
    S-->>U: 200 updated Slot (attendeeCount, status, isJoined)
```

**Why serializable?** At the default isolation level, two transactions can both read "5 of 6 seats taken", both insert a participant, and leave the Slot at 7 of 6. Serializable isolation makes PostgreSQL abort one of them with a serialization error, the service retries it, and the retry sees the seat is gone. The unique key `(slotId, userId)` is a second safety net against double joins.

```mermaid
flowchart LR
    A["User A: Join<br/>(last seat)"] --> T1["Transaction 1<br/>reads 5 of 6"]
    B["User B: Join<br/>(last seat)"] --> T2["Transaction 2<br/>reads 5 of 6"]
    T1 --> OK["Commit: 6 of 6, FULL"]
    T2 --> X["Serialization conflict P2034"]
    X --> R["Retry: reads 6 of 6"]
    R --> F["400 Slot is full"]
```

## Automatic expiry

```mermaid
flowchart LR
    T["Every 15 s, and before<br/>every Slot read"] --> Q["Find Slots with endAt passed"]
    Q --> G{"Chat still active?"}
    G -- yes --> CC["closeChat: isActive = false"]
    G -- no --> U
    CC --> U["status = CLOSED"]
    U --> H["Hidden from lists, calendar and map"]
```

- The job starts with the module (`onModuleInit`) and stops with it (`onModuleDestroy`).
- A flag stops two clean-ups from running at the same time.
- Each Slot is handled on its own, so one failure is logged and does not block the others.

## API

Every route requires a logged-in user (`JwtGuard`). The acting user's id comes from the token through `@CurrentUserId()`, never from the request body.

| Method | Path (behind `/api`) | Purpose |
|---|---|---|
| `POST` | `/slots` | Create a Slot. The host is added as a participant and the chat is opened. |
| `GET` | `/slots` | Upcoming Slots, sorted by start time, each with `attendeeCount`, `status` and `isJoined` |
| `GET` | `/slots/locations` | Light payload for the map: id, title, host, coordinates, end time |
| `GET` | `/slots/:id` | One upcoming Slot |
| `PATCH` | `/slots/:id` | Edit the title, place, category, time or capacity; the status is recomputed |
| `DELETE` | `/slots/:id` | Delete the Slot, its participants, its chat and its messages in one transaction |
| `POST` | `/slots/:id/join` | Book a seat (serializable transaction, see above) |
| `POST` | `/slots/:id/leave` | Free a seat; the Slot may reopen and the user leaves the chat room |

### Validation (CreateSlotDto)

| Field | Rule |
|---|---|
| `title` | string, at most 70 characters |
| `location.name` | string, at most 80 characters |
| `location.x` / `location.y` | longitude −180 to 180, latitude −90 to 90 |
| `category` | optional, at most 40 characters, default `General` |
| `capacityTarget` | integer from 1 to 1000 |
| `startAt` / `endAt` | ISO dates; `startAt` in the future, `endAt` after `startAt` |

The global `ValidationPipe` rejects unknown fields, so a client cannot set `status` or `hostId` on its own.

## Data model

```mermaid
erDiagram
    User ||--o{ Slot : "hosts"
    User ||--o{ SlotParticipant : "joins"
    Slot ||--o{ SlotParticipant : "has"
    Slot ||--o| GroupChat : "owns exactly one"
    GroupChat ||--o{ GroupChatParticipant : "members"
    GroupChat ||--o{ Message : "contains"

    Slot {
        uuid id PK
        uuid host_id FK
        string title
        string location_name
        float location_x "longitude"
        float location_y "latitude"
        string category
        datetime start_at
        datetime end_at
        datetime expires_at
        int capacity_target
        enum status "OPEN | FULL | CLOSED"
    }
    SlotParticipant {
        uuid id PK
        uuid slot_id FK
        uuid user_id FK
        datetime joined_at
    }
    GroupChat {
        uuid id PK
        uuid slot_id FK "unique"
        boolean is_active
    }
```

- `SlotParticipant (slotId, userId)` is **unique**, so a user can't join the same Slot twice.
- `GroupChat.slotId` is **unique**: one chat per Slot, and creating it twice in a race falls back to the existing chat.
- Deleting a user cascades to their Slots and participations.

## Frontend

| View | What the user does |
|---|---|
| **Calendar** (`/slot`, week and agenda views) | Sees upcoming Slots in time, opens the booking dialog, joins or leaves, and creates or edits a Slot with the Slot editor (title, place, category, time window, capacity) |
| **Map** (`/map`) | Sees a pin per upcoming Slot at its coordinates; pins at the same spot are spread so each stays clickable |
| **AI assistant** | Gets Slot recommendation cards ranked by interest, with seats left and a Join button |

```mermaid
journey
    title A Slot from creation to meetup
    section Host
      Opens the calendar: 5: Host
      Creates a football Slot for six people: 5: Host
    section Participants
      Find it on the map or through the assistant: 4: Participant
      Join and see the seats update: 5: Participant
      Slot becomes FULL: 5: Participant
    section Together
      Plan details in the Slot chat: 5: Host, Participant
      Meet in person: 5: Host, Participant
      Slot closes by itself after endAt: 4: Host, Participant
```

## Tests

- `slots.service.spec.ts` and `slots.controller.spec.ts` check that the module wires up with its dependencies (Prisma, ChatService, ChatGateway).
- Run them with `npm test` in `backend/`.

## Defense checklist

What to show the evaluators, in order:

1. Create a Slot in the calendar with capacity 1. The host is listed, the status is `OPEN`, and the Slot appears on the map.
2. With a second account, join it. The status becomes `FULL` and the second user can open the Slot chat.
3. With a third account, try to join: "Slot is full".
4. With the second account, leave. The Slot is `OPEN` again and the user is gone from the chat.
5. Create a Slot that ends in about a minute and wait. It closes by itself and its chat turns read-only.
6. Explain the booking sequence above: a serializable transaction, a retry on `P2034`, and the unique `(slotId, userId)` key.
