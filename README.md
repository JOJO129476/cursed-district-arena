# Cursed//District

A self-contained browser arena fighter with a lightweight Node.js room server. No npm dependencies are required.

## Run locally

Requires Node.js 18 or newer:

```sh
npm start
```

Open `http://localhost:8000`. Health check: `http://localhost:8000/health`.

## GitHub Pages preview

The GitHub Pages build is a static training preview. It does not include online rooms or admin characters because Pages cannot run the Node.js server.

## Deploy the full game to your Node.js host

Upload this folder or deploy its files from your source repository. Use `npm start` as the start command and set `PORT` to the port assigned by the host. Set a private `ADMIN_ACCESS_CODE` environment variable in the host's settings to enable admin access; admin access is disabled until one is configured. Put the app behind HTTPS so admin codes and room tokens are not sent over plaintext HTTP.

The room server uses in-memory state, so rooms close when the process restarts. Run one server instance for this prototype; it is not authoritative anti-cheat or production matchmaking.

## Play

- Choose a character, then select **Enter training** to practice against the single stationary dummy.
- Choose **Online room** to create a room or join with its six-character code.
- **WASD** move; click the arena to lock the mouse and look around.
- **Space** jump, then press again to double-jump / air-dash.
- **Left Shift** sprint; **Left Click** melee combo; **F** block / parry.
- **1–4** techniques; **G** Domain Expansion; **H** instant Domain with admin access.

Domain charge comes from combat, not passive waiting. The **Admin** button accepts the code set in `ADMIN_ACCESS_CODE`.
