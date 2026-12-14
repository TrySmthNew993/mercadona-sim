# CAJERO! — Mercadona Cashier Sim

A fan-made browser game about scanning groceries at checkout n.º 3, climbing the Mercadona ladder, or leaving it all behind to open your own corner shop.

Everything is plain HTML/CSS/JavaScript — no build step, no dependencies, no external assets.

## Run it

Double-click **`index.html`**, or open it in any modern browser.

Works directly from `file://` (the game uses classic `<script>` tags and synthesises its audio with the Web Audio API).

## Controls

| Input | Action |
| --- | --- |
| **Click / tap item** | Scan it |
| **Click scanner** | Unjam it when it gets stuck |
| **Click "TAP CARD" / Space** | Stop the card marker in the green zone |
| **Click coins & bills** | Give the exact change |
| **Space** | Activate Focus (Senior Cashier and above) |
| **Esc** | Pause / quit the shift |
| **M** | Mute / unmute |

## How the loop works

1. A customer puts shopping on the belt. It keeps moving toward the scanner.
2. Scan items before they fall off the end. Scanning inside the green **PERFECT ZONE** builds a combo, fills your Focus meter, and earns bigger tips.
3. When the belt is clear, take payment:
   - **Card:** tap when the marker crosses the green window. Fewer attempts, bigger tip.
   - **Cash:** click coins and bills until the amount equals the change due. Exact change gives the best tip.
4. At the end of the shift you earn salary, tips, and a star bonus. Badges and XP are saved in `localStorage`.
5. Spend money between shifts on permanent upgrades (faster scanner, slower belt, patient customers, bigger card window, smart cash drawer, charm, and snacks).

## Career progression

**Trainee → Cashier → Senior Cashier → Shift Lead → Assistant Manager → Store Manager → Regional Director → Retail Legend**

- At **Senior Cashier** you unlock the **Focus** ability.
- At **Shift Lead** the story forks: stay on the Mercadona management track, or take the keys to **Mi Mercado**, a tiny shop tycoon of your own.
- At **Assistant Manager**, Tomás joins your till and helps scan.
- The corporate path can end with you running the whole company. The entrepreneur path ends when your shop empire is big enough.

### Mi Mercado

Buy stock, hire cashiers, add shelves, run local ads, set prices, and open new stores — while dodging health inspections, dead fridges, and banks that smile the way banks do.

Win condition: **3 stores, 75 reputation, €3,500 cash**.

## Save data

The game saves automatically to `localStorage` under `cajero_mercadona_save_v2`. Use **New game** on the menu to start over (badges included), or **New game +** from an ending to keep your badges.

## Notes

- Shift length is 2 in-game minutes, presented as a 09:00–15:00 workday.
- All sound is generated in the browser; there are no audio files.
- A save from a much older version may not have every new field. Use New game if anything looks odd.

This is a fan project. Not affiliated with Mercadona — just a love letter to the checkout queue.
