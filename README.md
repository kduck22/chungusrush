# Chungus Rush

Pixel-art football runner at chungusrush.com.

- `index.html` is the whole game.
- `netlify/functions/subscribe.mjs` handles the game-over email signup at `/api/subscribe` and sends it to Beehiiv.
- Set `BEEHIIV_API_KEY` and `BEEHIIV_PUB_ID` in Netlify > Site configuration > Environment variables.
- `og.jpg`, `favicon.png` and `apple-touch-icon.png` are the share preview and icons.
- `netlify/functions/record.mjs` keeps the all-time record at `/api/record` in Netlify Blobs, with basic checks against impossible scores.
