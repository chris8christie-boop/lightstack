# Lightstack design tokens

Taken from the prototype's stylesheet (`design/prototype/index.html`). Sizes are in points on phones and CSS pixels on the web.

## Colour

| Token | Light | Dark | Use |
|---|---|---|---|
| bg | #FFFFFF | #000000 | Screen background |
| bg2 | #FAFAFA | #121212 | Camera card, quiet panels |
| elev | #FFFFFF | #1C1C1E | Sheets and dialogs |
| ink | #000000 | #F5F5F5 | Main text and icons |
| ink2 | #737373 | #A8A8A8 | Secondary text, times, placeholders |
| ink3 | #A8A8A8 | #6B6B6B | Inactive dots, sheet handle |
| sep | #DBDBDB | #262626 | Hairlines (0.5) |
| fill | #EFEFEF | #363636 | Buttons, search field, menu rows |
| fillh | #DBDBDB | #262626 | Pressed or hovered fill |
| fill2 | #F5F5F5 | #1A1A1A | Photo placeholder |
| tint | #0095F6 | #0095F6 | Primary buttons, active carousel dot, Done and Share |
| tinth | #1877F2 | #1877F2 | Primary button pressed |
| link | #3A54F0 | #8A9BFF | Hashtags and text links |
| heart | #FF3040 | #FF3040 | Liked heart |
| red | #ED4956 | #FF5A65 | Delete and errors |
| green | #34C759 | #30D158 | Switch on |
| greent | #248A3D | #30D158 | Success text |
| brand | #FF4A00 | #FF4A00 | Logo dot, verified seal |
| glass | white at 80% | rgb(30, 30, 32) at 76% | Top bar, with a 20 to 24 blur |
| shadow | black at 12% | black at 60% | Sheets |

## Type

* System font: San Francisco on Apple devices, Roboto on Android, and the system stack on the web. Body is 15 with 1.4 line height and a letter spacing of minus 0.01 em.

| Text | Size | Weight |
|---|---|---|
| Wordmark | 20 (side bar 23) | 700, tracking minus 0.035 em |
| Screen title | 26 (wide screens 28) | 700 |
| Sheet title | 16 | 700 |
| Name in post header | 14 | 600 |
| Post header line | 12 | 400, ink2 |
| Caption and comments | 14 (comment text 15) | 400 |
| Time under a post | 12 | 400, ink2 |
| Tabs (Posts, Photographers) | 15 | 600 |
| Buttons | 14 | 600 |
| Counts beside icons | 14 | 600 |

## Shape and spacing

| Element | Value |
|---|---|
| Tab bar | Full width, height 50 plus the bottom safe area, solid background, hairline top border, icons 24 |
| Feed spacing | 26 between posts; the time line sits 3 below the comments |
| Picks tray | Square thumbnails 86, gap 6, radius 6 |
| Profile grid | Square tiles, three across, gap 2 (4 on wide screens), no radius, edge to edge on phones |
| Post header | Height 56, padding left 12 |
| Action row | Height 48, icons 26 |
| Carousel dots | Dots 6 wide with a gap of 4, sitting 10 below the photo |
| Buttons | Height 36, radius 8, padding 16 |
| Chips | Height 32, radius 8, padding 14 |
| Search field | Height 40, radius 10 |
| Sheets | Top radius 16, padding 16; on wide screens centred with radius 14 |
| Sheet header | Height 52; Cancel on the left, title in the centre, Done in tint on the right |
| Menu rows | Height 54, radius 16, padding 18, icon 22 |
| Camera card | Radius 12, hairline border, bg2 |
| Touch targets | At least 44 |

## Motion

* Sheets rise over 0.34 s with an ease out curve.
* The heart pops on like, and a large white heart bursts in the centre of the photo on double tap.
* Respect Reduce Motion.
