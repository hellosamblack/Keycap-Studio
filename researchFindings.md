# Keycap dimension research findings

Researched 2026-12-30. Covers the open questions left by `researchNotes.md`. Research only: nothing here has been applied.

**How to read this**
- Rows are always `[F, 1, Q, A, Z, Spc]`. Vendors number rows in opposite directions, so vendor row names are kept only in "source" columns.
- App angle: `+` = rear edge high. SP / KeyV2 sign: `-` = rear edge high. So **app angle = -(SP angle)**.
- "Centre" = the app's `heights` value: rim plane at the middle of the top face, before the dish.
- **Derived** = I calculated or measured it from a drawing. Everything else is printed in the source.
- "As drawn" = measured from the vector outlines in SP's PDFs, which are approximately full size (drawn bases are 2-3% narrower than the printed base width). Treat as ±0.3 mm.

## Headline

1. The common published figure is the **tallest edge, measured from the skirt bottom**, not the centre. The app stores tallest-edge figures as centre heights and then tilts them, which is why its peaks are too high. For SA, a 16.5 peak needs a centre of about 14.9.
2. The tallest edge is **not usually the rear edge**. On the lower rows, and on QWERTY and home for several profiles, it is the front edge.
3. **Several app angles have the wrong sign or size.** QWERTY is rear-high in the app for Cherry, OEM, DCS, DSS and ASA; the sources show it flat or front-high. Fixing heights without angles would still be wrong.
4. SP drawings are the exception to (1): SP's single printed height is close to the **dish floor at the key centre**.

---

## Q1. What published heights measure

| Profile | Published figure is | Datum | Confidence |
|---|---|---|---|
| KSA, MDA | Both edges, front and rear, each row | Skirt bottom (drawn) | High: Keychron charts show the dimension lines |
| ASA | Both edges, each row | Skirt bottom (drawn) | High: Akko chart |
| Cherry | Tallest edge, each row | Skirt bottom (drawn) | High for the Akko/Keychron 9.81 series. The 9.4 figure: datum not found |
| SA (16.5) | Consistent with R1 rear edge | Skirt bottom (derived) | Medium: no source defines 16.5, but it fits SP's drawing |
| SA (0.462 in), DSA (0.291 in), DSS (0.285 in), DCS (0.248 in) | About the dish floor at the key centre | Skirt bottom (drawn) | Medium: the leader line ends at the key centre, and measured floors agree within about 0.4 mm |
| OSA (Keychron) | One figure per row, datum not marked | Not stated | Low: probably the tallest edge, by analogy only |
| OEM (11.9) | Not stated anywhere I opened | Not found | Low |
| KAT, MT3, MTNU | No primary per-row figure found | Not found | - |

### Both-edge figures (these settle it)

| Profile / row | Rear | Front | Centre (derived, mean) | App angle (derived) | App now (height / angle) |
|---|---|---|---|---|---|
| KSA F (R5) | 16.3 | 13.4 | 14.85 | +13 | 16.2 / +12 |
| KSA 1 (R4) | 14.4 | 13.2 | 13.8 | +5.5 | 16.2 / +12 |
| KSA Q (R3) | 11.3 | 10.1 | 10.7 | +6 | 14.2 / +6 |
| KSA A (R2) | 10.1 | 11.4 | 10.75 | -6.5 | 12.6 / 0 |
| KSA Z, Spc (R1) | 9.9 | 12.8 | 11.35 | -14 | 13.8 / -5 |
| MDA F (R5) | 12.4 | 10.0 | 11.2 | +11 | 11.7 / +8 |
| MDA 1 (R4) | 10.1 | 8.7 | 9.4 | +7 | 11.7 / +8 |
| MDA Q (R3) | 7.6 | 6.7 | 7.15 | +4.5 | 9.6 / +3 |
| MDA A (R2) | 6.5 | 7.6 | 7.05 | -5.5 | 8.6 / -1 |
| MDA Z, Spc (R1) | 7.0 | 8.8 | 7.9 | -9 | 9.4 / -4 |
| ASA F, 1 (R4) | 11.81 | 11.9 | 11.86 | -0.5 | 11.9 / +9 |
| ASA Q (R3) | 10.03 | 10.35 | 10.19 | -1.5 | 10.35 / +4 |
| ASA A (R2) | 8.97 | 9.65 | 9.31 | -3.5 | 9.65 / 0 |
| ASA Z, Spc (R1) | 9.19 | 10.65 | 9.92 | -7 | 10.65 / -4 |

- Angle derivation: `atan((rear - front) / span)`. The span is scaled from the image: KSA 11.1-12.6 mm, MDA 11.1-12.5 mm, ASA about 11.6 mm. Expect ±1.5°.
- The app's ASA heights are exactly Akko's **front-edge** column. This is the clearest proof of the mix-up.
- KSA and MDA have a separate F row, so top-down they are `1-2-3-4-5-5`, not `1-1-2-3-4-4`.

Sources:
- KSA chart: https://cdn.shopify.com/s/files/1/0059/0630/1017/files/blog-o-20261115-s08-ksa-profile-row-heights.jpg, from https://www.keychron.com/blogs/news/keycap-profiles, which says: "The Cherry and OSA charts print one height per key. The KSA and MDA charts print two, one for each edge of the key."
- MDA chart: https://cdn.shopify.com/s/files/1/0059/0630/1017/files/MDA-Profile-Height_24291a8b-c99e-4bc8-bd13-ce31d153bf56.jpg, from https://www.keychron.com/products/mda-dye-sub-pbt-full-set-keycap-set-new-york. This is Keychron's MDA; I found no MelGeek drawing.
- ASA, Cherry and OEM chart: https://en.akkogear.com/wp-content/uploads/2021/01/akko-keycap-set-profile.jpg ("Keycap Profile Specification (unit: mm)").

### Cherry

| Row | Tallest edge (Akko) | Which edge | KeyV2 centre / angle | Centre (derived) | App angle | App now |
|---|---|---|---|---|---|---|
| F, 1 | 9.81 | Rear | 9.8 / 0 | 9.8 | 0 | 9.4 / +10 |
| Q | 7.85 | Front | 7.45 / 2.5 | 7.5 | -2.5 | 7.4 / +5.5 |
| A | 7.22 | Front | 6.55 / 5 | 6.6 | -5 | 7.0 / +0.5 |
| Z, Spc | 8.59 | Front | 7.35 / 11.5 | 7.1 | -11.5 | 8.2 / -6 |

- Derivation: tallest edge minus `(14.64/2) * sin(angle)`. For Z: 8.59 - 7.32 * sin 11.5° = 7.13. Two separate sources agree within 0.25 mm, which is why I rate this high.
- KeyV2 is commented "based off GMK keycap set". Its nominal heights appear to be from the skirt; it notes a 0.6 mm stem inset. It also gives base 18.16, top 11.85 x 14.64 and dish 0.65. Source: https://raw.githubusercontent.com/rsheldiii/KeyV2/v2.5.0/src/key_profiles/cherry.scad
- Keychron publishes the same four numbers, but its chart attaches them to the wrong caps: the flat top-row cap is labelled 8.59 and the steep bottom-row cap 9.81. The drawn shapes match Akko's order, so use Akko's.
- Conflict: Yuzu lists about 9.4 / 9.0 / 8.75 / 8.1 with no drawing or datum (https://yuzukeycaps.com/guides/keycap-profiles/cherry). It does not fit either source above.
- GMK's own CYL page gives only "1.5mm thick" (https://www.gmk.net/en/products/keycaps-keyboards-accessories/cyl-keycaps).

### SA

SP drawing: https://web.archive.org/web/2016/http://keycapsdirect.com/pdfs/SAFamily.pdf. Prints 0.462 in (11.73 mm), base 0.725 in (18.42), top 0.500 in (12.70).

| Row | SP angle | Rear as drawn | Front as drawn | Centre x 1.033 | KeyV2 centre | App angle | App now |
|---|---|---|---|---|---|---|---|
| F, 1 (R1) | -13 | 15.7 | 13.1 | 14.9 | 14.89 | +13 | 16.5 / +13 |
| Q (R2) | -7 | 13.1 | 11.7 | 12.8 | 12.93 | +7 | 14.5 / +7 |
| A (R3) | 0 | 11.8 | 11.8 | 12.2 | 12.5 | 0 | 12.5 / 0 |
| Z (R4) | 7 | 11.7 | 13.1 | 12.8 | 12.93 | -7 | 14.5 / -7 |
| Spc (R3) | 0 | 11.5 rim | 11.5 rim | 11.9 rim | 12.5 | 0 | 12.5 / 0 |

- The 1.033 factor calibrates the drawn R3 dish floor (11.36) to the printed 11.73.
- Peak check: 14.89 + 6.35 * sin 13° = **16.3**, against the published 16.5.
- KeyV2 may itself come from this drawing, so do not count it as independent. It defines `$total_depth` as "How deep the key is, before adding a dish", the same as the app.

### Others

- **OEM (superseded, see Follow-up; KeyV2's rows are offset by one):** KeyV2 has centres 11.2 / 9.45 / 9.0 / 9.25 / 9.25 and SP-sign angles -3 / 1 / 6 / 9 / 10, with no stated provenance. Akko prints 10.5 / 10.5 / 8.3 / 6.9 / 7.1 / 7.1, but the caps in its own picture are not drawn in those proportions, so I would not use them. Direction is consistent: F slightly rear-high, Q to Z front-high.
- **OSA (Keychron):** 11.5 / 11.5 / 9.57 / 9.22 / 10.27 / 10.27 (Keychron blog above). Keychron's silhouettes show F flat and the rest front-high (https://keychronsupport.zendesk.com/hc/article_attachments/12707931783447). No printed angles. Akko's "OSA" column (14.4 peak) is a different profile with the same name.
- **KAT:** only riskable's OpenSCAD model: F 13.8, 1 11.9, Q 10.9, A 9.15, Z 10.95, wall "1.658mm" (https://raw.githubusercontent.com/riskable/keycap_playground/master/profiles.scad). Datum and angle sign are unclear. It suggests the number row is well below the F row; the app has both at 13.5.
- **MT3:** KeyV2 calls its version "an imperfect attempt to clone the MT3 profile", so not usable. Matt3o publishes no heights, but confirms R3 is tilted to sit level on a 5-7° board, and expected walls "around 1.8mm" before production (https://matt3o.com/about-mt3-profile-and-devtty-set/).
- **MTNU:** GMK gives only "1.5mm thick" (https://www.gmk.net/en/products/keycaps-keyboards-accessories/mtnu-keycaps).

---

## Q2. DCS

**Answer:** SP's angles are confirmed, and so is the sign flip. The bottom row being as tall as the number row is **real**, not an error: SP's drawing shows both peaking at about 8.7 mm. It only looked wrong because the notes' angles were being combined with the app's 8.8 mm centre height.
**Confidence:** high for angles, sign and top size; medium for heights; medium for wall.

SP drawing: https://web.archive.org/web/2016/http://keycapsdirect.com/pdfs/DCSFamily.pdf. The 2009 copy has the same figures.

| Row | SP row / angle | App angle | Rear as drawn | Front as drawn | Centre (derived) | KeyV2 | riskable | App now |
|---|---|---|---|---|---|---|---|---|
| F | R5 / -6 | +6 | 11.75 | 10.5 | 11.1 | 11.5 | 12.5 | 9.1 / +11 |
| 1 | R1 / -1 | +1 | 8.6 | 8.0 | 8.3 | 8.5 | 9.5 | 9.1 / +11 |
| Q | R2 / 3 | -3 | 6.2 | 6.8 | 6.5 | 7.5 | 7.39 | 7.6 / +5.5 |
| A | R3 / 7 | -7 | 5.0 | 6.8 | 5.9 | 6.0 | 7.39 | 7.3 / -1 |
| Z | R4 / 16 | -16 | 5.0 | 8.6 | 6.8 | 6.0 | 9.0 | 8.8 / -7 |
| Spc | R4 / 16, convex | -16 | 6.1 | 9.4 | 7.75 (rim) | 6.0 | 9.0 | 8.8 / 0 |

- Printed: top 0.470 x 0.557 in (**11.94 W x 14.15 D**), base 0.715 in (18.16). The narrow side is X, so the app's `topW < topD` is correct.
- **Wall:** 0.83 mm, one blogger's own measurement, with GMK CYL at 1.48 by the same method (https://snacksclacks.com/2025/12/08/profiles-on-profiles-signature-plastics-dcs-profile/). SP's 0.040 in (1.02 mm) figure is for DSS and DSA, not DCS.
- **Label:** `5-1-2-3-4-4` matches the drawing. The same blog says most recent kits reuse R1 for the F row, making `1-1-2-3-4-4` equally valid.

**Conflict:** the blog measured 9.6 at the top of R1, 6.3 at the bottom of R4 and about 7 on the home row. The drawing gives 8.6, 5.0 and 6.8. The home row agrees; R1 and R4 are 1.0-1.3 mm lower in the drawing. Not resolved.

---

## Q3. DSS

**Answer:** yes to both. SP's drawing has only rows 1-4, and its spacebar column is labelled Row 3. The app's `1-1-2-3-4-3` is right.
**Confidence:** high for sculpt, angles and wall; medium for heights.

SP drawing: https://web.archive.org/web/20090508213500/http://keycapsdirect.com:80/pdfs/DSSFamily.pdf. Prints 0.285 in (7.24 mm), base 0.725 in (18.42), top 0.500 in (12.70).

| Row | SP row / angle | App angle | Rear as drawn | Front as drawn | Centre (derived) | KeyV2 | App now |
|---|---|---|---|---|---|---|---|
| F, 1 | R1 / -1 | +1 | 10.6 | 10.4 | 10.5 | 10.5 | 11.2 / +10 |
| Q | R2 / 3 | -3 | 8.2 | 8.8 | 8.5 | 8.6 | 9.5 / +4 |
| A | R3 / 8 | -8 | 7.1 | 8.8 | 7.9 | 7.9 | 8.4 / 0 |
| Z | R4 / 16 | -16 | 6.9 | 10.0 | 8.5 | 9.1 | 9.8 / -5 |
| Spc | R3 / 8, convex | -8 | 7.1 | 8.8 | 7.9 (rim) | 7.9 | 8.4 / 0 |

- F row on R1: the drawing has no separate F row, and https://snacksclacks.com/2026/07/22/profiles-on-profiles-signature-plastics-dss-profile/ says "the F-row and the number row are the same height and shape".
- Spacebar on R3: SP staff also refer to "a 6.25 R3 space bar" and "A R3 6u SB is already tooled" (https://geekhack.org/index.php?topic=93584.0).
- **Wall:** the SP poster in that thread says "DSS has the same wall thickness as DSA (.040")" = **1.02 mm**. The app has 1.3.

---

## Q4. LSA and nSA

**Answer:** they are different profiles and both are well under the app's 6.0 mm. LSA is about 4.3-4.4 mm, nSA 4.8-5.5 mm.
**Confidence:** medium for LSA height, low-medium for nSA height, low for the rest. Keychron and NuPhy product pages rate-limited me (HTTP 429), so neither maker's own page was opened.

| Field | LSA | nSA | App now |
|---|---|---|---|
| Height | 4.3 (Dygma). 4.4 (Keychron listing, search snippet only) | 4.8 (Dygma). 5.5 "maximum height" (TechPowerUp, citing NuPhy) | 6.0 |
| Base | Not found | 18.2 x 18.2 (Dygma) | 18.0 |
| Top size | Not found | Not found | 14.4 x 14.2 |
| Dish depth | Not found | Not found ("spherical") | 0.38 |
| Wall | 1.4 (Keychron UK listing, search snippet only) | 1.3 (GearScout review, weak) | 1.15 |
| Tilt | "every row is slightly angled forward", no number given | Uniform | 0 |

Sources: https://dygma.com/blogs/product-development/low-profile-keycaps-the-ultimate-guide, https://www.techpowerup.com/347073/nuphy-launches-low-profile-creative-engine-mechanical-keyboard-keycaps-inspired-by-adobe-illustrator-ui, https://www.gearscout.co/reviews/nuphy-nsa-profile-keycaps. Dygma does not state how it measured.

---

## Q5. Lower priority

- **OSA wall: 1.3 mm.** High. Keychron: "The double-shot PBT OSA set is 1.3 mm, the double-shot PBT Cherry profile set is 1.5 mm, and the double-shot PBT KSA set is 1.6 mm." The 1.6 side-printed claim was not verified (page rate-limited).
- **DSA 7.39 vs 7.6:** probably not a contradiction. Medium. SP's 0.291 in (7.39 mm) sits near the dish floor: as drawn, the floor is 7.14 and the rim 7.6 (https://web.archive.org/web/20090508213454/http://keycapsdirect.com:80/pdfs/DSAFamily.pdf). Scaled to the printed figure the rim is about 7.9. The app's 7.6 as a rim height is defensible.
- **Spacebar arch:** SP's four convex spacebars all measure about **0.5-0.6 mm** as drawn, not 1.45. Medium, and SP only.

| | Rear rim | Front rim | Curve above chord midpoint (derived) |
|---|---|---|---|
| SA | 11.5 | 11.5 | 0.5 |
| DSA | 7.2 | 7.2 | 0.5 |
| DSS | 7.1 | 8.8 | 0.6 |
| DCS | 6.1 | 9.4 | 0.5 |

DCS and DSS spacebars are also tilted front-high (16° and 8°). The app forces zero tilt. No arch data found for non-SP profiles.

---

## Dataset changes the evidence supports

Apply heights and angles **together** for each profile.

| Profile | Field | Current | Proposed | Source | Confidence |
|---|---|---|---|---|---|
| cherry | heights | 9.4, 9.4, 7.4, 7.0, 8.2, 8.2 | 9.8, 9.8, 7.5, 6.6, 7.1, 7.1 | Akko + KeyV2 | High |
| cherry | angles | 10, 10, 5.5, 0.5, -6, -6 | 0, 0, -2.5, -5, -11.5, -11.5 | KeyV2 (GMK), direction confirmed by Akko | High |
| cherry | topW x topD | 12.4 x 14.0 | 11.85 x 14.64 | KeyV2 (GMK) | Medium |
| sa | heights | 16.5, 16.5, 14.5, 12.5, 14.5, 12.5 | 14.9, 14.9, 12.8, 12.2, 12.8, 11.9 | SP drawing + KeyV2 | Medium-high |
| sa | angles | 13, 13, 7, 0, -7, 0 | No change | SP drawing | High |
| ksa | heights | 16.2, 16.2, 14.2, 12.6, 13.8, 13.8 | 14.85, 13.8, 10.7, 10.75, 11.35, 11.35 | Keychron chart | High |
| ksa | angles | 12, 12, 6, 0, -5, -5 | 13, 5.5, 6, -6.5, -14, -14 | Keychron chart (derived) | Medium-high |
| mda (**Keychron's version only, see Follow-up**) | heights | 11.7, 11.7, 9.6, 8.6, 9.4, 9.4 | 11.2, 9.4, 7.15, 7.05, 7.9, 7.9 | Keychron chart | High for Keychron's MDA |
| mda | angles | 8, 8, 3, -1, -4, -4 | 11, 7, 4.5, -5.5, -9, -9 | Keychron chart (derived) | Medium-high |
| ksa, mda | sculptLabel | 1-1-2-3-4-4 | 1-2-3-4-5-5 | Keychron charts | High |
| asa | heights | 11.9, 11.9, 10.35, 9.65, 10.65, 10.65 | 11.86, 11.86, 10.19, 9.31, 9.92, 9.92 | Akko chart | High |
| asa | angles | 9, 9, 4, 0, -4, -4 | -0.5, -0.5, -1.5, -3.5, -7, -7 | Akko chart (derived) | Medium-high |
| dcs | heights | 9.1, 9.1, 7.6, 7.3, 8.8, 8.8 | 11.1, 8.3, 6.5, 5.9, 6.8, 7.75 | SP drawing | Medium, see conflict |
| dcs | angles | 11, 11, 5.5, -1, -7, -7 | 6, 1, -3, -7, -16, -16 | SP drawing | High |
| dcs | topW x topD | 12.3 x 13.8 | 11.94 x 14.15 | SP drawing | High |
| dcs | wallThick | 1.15 | 0.83 | Snacks Clacks | Medium |
| dcs | sculptLabel | 1-1-2-3-4-4 | 5-1-2-3-4-4 | SP drawing | High |
| dss | heights | 11.2, 11.2, 9.5, 8.4, 9.8, 8.4 | 10.5, 10.5, 8.5, 7.9, 8.5, 7.9 | SP drawing + KeyV2 | Medium-high |
| dss | angles | 10, 10, 4, 0, -5, 0 | 1, 1, -3, -8, -16, -8 | SP drawing | High |
| dss | wallThick | 1.3 | 1.02 | SP staff post | High |
| osa | wallThick | 1.45 | 1.3 | Keychron | High |
| lsa / nsa | split, height | combined, 6.0 | LSA 4.3; nSA 4.8 (base 18.2) | Dygma | Medium / low-medium |
| (global) | `SPACEBAR_ARCH` | 1.45 | About 0.55 | SP drawings | Medium, SP only |

- The app currently ignores the spacebar entry in `angles`; tilted spacebars need a code change.
- If DCS uses R1 for the F row instead, set its F entry to 8.3 / +1 and keep the current label.

## Unresolved

- **DCS R1 and R4 heights:** drawing and calipers differ by 1.0-1.3 mm.
- **MT3, MTNU:** no usable per-row heights or angles. Checked matt3o.com, GMK, Drop (404) and web search.
- **KAT:** no Keyreative drawing. One hobby model, with unclear datum and angle sign.
- **OEM:** resolved in the Follow-up.
- **OSA:** per-row angles, and which point its heights refer to.
- **Origin of the 9.4 (Cherry), 11.9 (OEM) and 16.5 (SA) figures:** repeated across retail guides, never with a definition.
- **LSA:** base, top, dish and tilt angle. **nSA:** top and dish, and 4.8 vs 5.5 height. Worth opening the Keychron and NuPhy product pages by hand.
- **Spacebar arch** for any profile not made by SP.
- **Not researched:** the uniform profiles other than DSA. Cubic, MG and SAL are in the Follow-up.

---

## Follow-up: Cubic, MG, SAL, OEM

Added 2026-12-30. "Image-derived" = measured from the outline in a maker's picture; expect about ±0.4 mm and ±2°.

**Is the rear-high QWERTY tilt right?** MG: yes. SAL: no, it is flat. OEM: no, it is slightly front-high. Cubic: no data.
**Are the stored heights tallest-edge figures?** OEM and SAL: yes. MG: no, its stored 16.5 is above even MelGeek's highest point (15.3). Cubic: looks like it, but unsourced.

### OEM: resolved (medium-high)

OSHID, a keycap factory, publishes side views "from our tooling drawings". Page: https://oshid.net/guides/keycap-profiles/ Drawing: https://oshid.net/assets/layouts/keycap-profile-heights-mm.webp

| Row | OSHID printed | Edge it matches | Image-derived rear / front | Centre | App angle | KeyV2 centre / app angle (re-aligned) | App now |
|---|---|---|---|---|---|---|---|
| F, 1 | 11.65 | Rear | 11.65 / 11.2 | 11.4 | +1 to +2 | 11.2 / +3 | 11.9 / +10 |
| Q | 9.72 | Front | 9.1 / 9.7 | 9.4 | -3 | 9.45 / -1 | 9.8 / +5 |
| A | 9.62 | Front | 8.4 / 9.6 | 9.0 | -6 | 9.0 / -6 | 9.2 / 0 |
| Z, Spc | 10.30 | Front | 8.2 / 10.3 | 9.25 | -10 | 9.25 / -9 | 10.4 / -5 |

- The drawing is to scale for OEM: heights give 4.8 px/mm on every row, and the base then measures 18.1 mm.
- KeyV2's OEM file fits only if its rows are read one step off (its "row 1" is the QWERTY cap). Read that way, both sources agree within 0.25 mm. The re-alignment is my inference.
- Akko's 10.5 / 8.3 / 6.9 / 7.1 should be disregarded: its own drawings do not match those numbers.
- KeyV2 also gives top 12.25 W x 14.05 D, base 18.05. Wall: 1.3 mm in one blogger's list, method not stated (https://pacificdebates.substack.com/p/all-the-keycap-profiles-compared).
- Other rows of the OSHID chart are its own moulds. Its "SA" peaks at 11.9, so it is not SP SA; do not use it.

### MG (medium)

MelGeek's own chart: https://cdn.shopify.com/s/files/1/0078/2863/5712/files/Profile.jpg, from https://melgeek.com/blogs/guide/the-type-of-keycaps-profiles. It prints only the overall highest (H) and lowest (L) point: **MG H 15.3, L 10.6**. The R1, R1, R2, R3, R4, R4/R3 columns match a `1-1-2-3-4-3` sculpt, since the drawn spacebar-row cap is flat like R3.

| Row | Rear | Front | Centre | App angle | App now |
|---|---|---|---|---|---|
| F, 1 | 15.3 | 13.1 | 14.2 | +10 | 16.5 / +13 |
| Q | 12.5 | 11.7 | 12.1 | +4 | 14.3 / +6.5 |
| A | 11.3 | 11.3 | 11.3 | 0 | 12.8 / 0 |
| Z | 11.3 | 12.8 | 12.0 | -7 | 14.0 / -6 |
| Spc | 11.3 | 11.3 | 11.3 | 0 | 13.2 / -3 |

- Row values are image-derived. I calibrated the picture on its SA row using the SP drawing, then trimmed 0.1-0.2 mm so the peak equals the printed 15.3.
- L 10.6 against an 11.3 rim suggests a dish near 0.7-0.8 mm, not the app's 1.58. Low confidence, so not proposed.
- KeyV2's `hipro` is Topre Hi-Pro, not MG. Wall: 1.5 mm in one retailer listing (search snippet only). Top size: not found.

### SAL (medium-high)

Akko prints **13.95 / 13.95 / 12.7 / 12.7 / 12.7 / 12.7**, labelled R4, R4, R3, R3, R3, R3: https://en.akkogear.com/wp-content/uploads/2025/01/sal-profile.png, from https://en.akkogear.com/blog-ultimate-guide-to-keycap-profiles

| Row | Printed | Shape in picture | Centre | App angle | App now |
|---|---|---|---|---|---|
| F, 1 | 13.95 | Rear edge high, front about 1.0-1.1 lower | 13.4 | +5.5 | 14.0 / +8 |
| Q | 12.7 | Flat | 12.7 | 0 | 13.1 / +3 |
| A, Z, Spc | 12.7 | Flat | 12.7 | 0 | 12.7 / 0 |

- QWERTY uses the same cap as the rows below, so the label should be `1-1-3-3-3-3`.
- Akko's "OSA" (14.4 peak) is a separate profile, listed separately in the same guide.
- Top size, wall and dish: not found.

### Cubic (not found)

- The only evidence is that it has an "OEM height profile" and a cylindrical top (https://deskthority.net/wiki/Tai-Hao_TA_series). No drawing, row heights, angles, top size, wall or dish. The Drop page returned 404.
- The app's 11.7 / 9.7 / 9.1 / 10.2 sit close to OSHID's OEM **tallest-edge** figures, so they probably have the same fault.
- Option, by analogy only: give Cubic the corrected OEM heights and angles and mark it as an estimate. Leaving it as it is would keep a tilt that OEM evidence contradicts.

### New evidence for earlier sections

The MelGeek chart also prints other profiles:

- **SA H 16.3, L 11.4.** Matches the proposed SA values (peak 16.3; drawn R3 dish floor 11.4). SA confidence goes up to **high**.
- **DSA H 7.9, L 7.0.** Supports a 7.9 rim height rather than 7.6, with 7.39 not being the rim. Dish about 0.9 against the app's 0.55.
- **MDA H 11.7, L 6.3.** MelGeek's MDA is **not** the same as Keychron's (12.4 peak), and it repeats the same cap for F and number rows. The app's entry is credited to MelGeek and already has 11.7, stored as a centre. So the Keychron-based MDA values above fit only if the entry is relabelled as Keychron's.

| MelGeek MDA row | Centre (image-derived) | App angle |
|---|---|---|
| F, 1 | 11.0 | +6 |
| Q | 8.1 | +2.5 |
| A | 7.3 | -4 |
| Z, Spc | 7.9 | -7.5 |

### Proposed changes `[F, 1, Q, A, Z, Spc]`

| Profile | Heights | Angles | Other | Confidence |
|---|---|---|---|---|
| oem | 11.4, 11.4, 9.4, 9.0, 9.25, 9.25 | 2, 2, -2, -6, -10, -10 | top 12.25 x 14.05 (KeyV2, medium) | Medium-high |
| mg | 14.2, 14.2, 12.1, 11.3, 12.0, 11.3 | 10, 10, 4, 0, -7, 0 | sculpt 1-1-2-3-4-3 | Medium |
| sal | 13.4, 13.4, 12.7, 12.7, 12.7, 12.7 | 5.5, 5.5, 0, 0, 0, 0 | sculpt 1-1-3-3-3-3 | Medium-high |
| mda, as MelGeek | 11.0, 11.0, 8.1, 7.3, 7.9, 7.9 | 6, 6, 2.5, -4, -7.5, -7.5 | keep sculpt 1-1-2-3-4-4 | Medium |
| dsa | 7.9 (all) | 0 | | Medium-high |
| cubic | none supported | none supported | | - |

### Still unresolved

- Cubic: everything except "OEM height".
- MG and SAL: top size, wall and dish. MG per-row heights are image-derived, not printed.
- OEM: exact F-row tilt (1° to 3° depending on source).
