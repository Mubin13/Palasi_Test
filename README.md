# Palashi online · পলাশী

The Palashi card game (2nd edition rules) for 5 to 10 players, in any phone or computer browser.
The server is the gamemaster: it deals, tells each player their secrets, counts votes, shuffles chapter cards, moves the
Senapati and spy markers, and decides the winner. Players install nothing.

## Play

**Same Wi-Fi**
1. Install Node.js (LTS) from https://nodejs.org on one computer.
2. Run `start.bat` (Windows) or `./start.sh` (Mac/Linux). Keep the window open.
3. Open the "Phones on the same Wi-Fi" address it prints, create a room, and let friends scan the QR code.
   If phones cannot connect, allow Node.js through the computer's firewall.

**Friends in different places, permanent link**
1. Put this folder in a GitHub repository.
2. On https://render.com choose New > Blueprint and pick the repository. `render.yaml` sets everything up.
3. Share the address Render gives you. On the free plan the server sleeps when nobody is using it, so the
   first visit can take about a minute, and rooms are lost when it sleeps or restarts.

Any host that runs Node.js 18+ and allows WebSockets works: `npm ci --omit=dev`, then `node server.js`.

**Friends in different places, just for tonight**
With the game running on your computer, install `cloudflared` and run
`cloudflared tunnel --url http://localhost:3000`. Share the https address it prints.

Fewer than five people? The host can add computer players.

**Voice chat** needs an https address (Render or the tunnel), because browsers only allow the microphone there.
Players connect to each other directly when their networks allow it; otherwise the sound goes through the server.

## Settings

| Variable | Meaning | Default |
| --- | --- | --- |
| `PORT` | Port to listen on | `3000` |
| `DATA_DIR` | Where running games are saved, so a restart does not end them | `./data` |

## Files

- `game.js`: all rules. `bots.js`: computer players. `server.js`: rooms, connections, clock.
- `public/`: the app. Voice chat is in `voice.js`. All text, both languages, is in `public/i18n.js`. Card art is in `public/img/`.
- `npm test`: checks every rule, plays hundreds of random games, and checks that secrets never leave the server.

The card art and rules belong to the makers of Palashi. This copy is for private play with friends.
