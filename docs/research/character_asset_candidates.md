# Character asset candidates (research only, nothing downloaded)

Date: 2026-12-12. Method: plain web search and page reads with generic terms. No downloads, accounts or terms accepted.
Legend: **[CC0]** = public-domain dedication. **[NOT CC0]** = anything else; usable only with extra obligations or not at all.
Quotes are the exact wording found on the licence page named, under 15 words each.

## 0. Key finding

No ready-made, rigged, period-correct (1913/14) clothed male worker exists under CC0. The realistic route is
**compose from CC0 parts**: the MakeHuman CC0 body (already in use) plus CC0 community clothes, with the missing
garments (waistcoat, bib apron, collarless shirt, work boots) built by re-shaping CC0 garments or by cloth/garment
generation in Blender on the CC0 body. Plain wool trousers, a newsboy cap, a male suit with jacket and ankle boots exist as CC0 today.

## 1. MakeHuman core and community asset packs

- Asset pages: https://static.makehumancommunity.org/assets/assetpacks/index.html (pack index, licence per pack)
- Licence statement: https://static.makehumancommunity.org/about/license.html
- Quote: "All core assets are shared under Creative Commons, CC0." Also: "You do not need to pay anything, include any copyright notices nor give attribution."
- Per-asset rule (FAQ https://static.makehumancommunity.org/oldsite/faq/what_do_i_need_to_do_when_i_use_a_ccby_asset.html):
  "you don't need to do anything in particular at all" for CC0; community repository assets can be CC0 or CC-BY, so check each pack.
- Format: MakeHuman `.mhclo` + `.obj` + material/texture files (not glTF). Fit to the MakeHuman basemesh via vertex weights/proxy, so they follow body targets. Need MPFB or MakeHuman 1.x to apply and export to glTF.
- Licence of exports/characters: the licence page does not discuss exports; the MPFB wording is "split licence" (code GPL/AGPL, graphics CC0). Not verified by an explicit FAQ answer (the FAQ pages "Can I use models made with MPFB in a closed-source game" did not load). Treat as likely fine, confirm before shipping.

### CC0 packs (clothes, from pack index; each listed as CC0)

| Pack | Page | Items useful for us | Size | Download (mirror 1) |
|---|---|---|---|---|
| Pants 01 | https://static.makehumancommunity.org/assets/assetpacks/pants01.html | `toigo_wool_pants` (wool trousers, best match), `cortu_cargo_pants`, `toigo_harem_pants` | 20 MB | https://files.makehumancommunity.org/asset_packs/pants01/pants01_cc0.zip |
| Shirts 01 | .../shirts01.html | `toigo_basic_tucked_t-shirt`, `namuhekam_male_polo_shirt`, `toigo_fisherman_sweater` (no collarless work shirt; base for re-modelling) | 23 MB | https://files.makehumancommunity.org/asset_packs/shirts01/shirts01_cc0.zip |
| Suits 01 | .../suits01.html | `toigo_male_suit_tie_and_jacket`, `toigo_male_suit_3`, `toigo_suit_with_jacket_and_bowtie` (jacket/vest geometry could be cut into a waistcoat; by Margaret Toigo) | 40 MB | https://files.makehumancommunity.org/asset_packs/suits01/suits01_cc0.zip |
| Shoes 01 | .../shoes01.html | `ankle_boots_male` (Toigo), `male_boots` (culturalibre); 23 items, mostly female/fantasy | 79 MB | https://files.makehumancommunity.org/asset_packs/shoes01/shoes01_cc0.zip |
| Hats 01 | .../hats01.html | `jujube_newsboy_cap` (closest to a flat cap; also `grinsegold_uncle_joshis_hat`) | 6 MB | https://files.makehumancommunity.org/asset_packs/hats01/hats01_cc0.zip |
| System clothes materials 01 | .../system_clothes_materials01.html | alternate materials for core clothes | size not read | listed on index page, URL not confirmed |

Each page also offers a second mirror (files2.makehumancommunity.org, same path).

### NOT CC0 packs (CC-BY; attribution required, listed for completeness)

- Hats 03 (72 MB, https://static.makehumancommunity.org/assets/assetpacks/hats03.html): "A set of hats and caps shared under CC-BY." Contains `elvs_male_flat_cap1` and `culturalibre_cl_bowler_hat`, the best period caps. **[NOT CC0]**
- Shirts 02, 03, Pants 02, 03, Shoes 02, 03 (boots), Suits 03 (includes `elvs_male_coveralls_1`, 100 MB), Equipment 03 (bags, tools): CC-BY. **[NOT CC0]**
- Waistcoat, bib apron, collarless shirt: no pack found with these names in any licence group (search plus pack indexes). Not verified exhaustively because individual pack pages for CC-BY packs were not all read.

### Variation and problems
- Variation: body targets and ethnicity/age sliders (already in use), face targets, skins, hair, 3 to 5 trouser/shirt/cap meshes with alternate material textures, plus per-instance colour tint.
- Problems: garments are modern or generic, tight-fitting proxy meshes with limited fold detail and no collar/placket; triangle counts are not stated on the pages (not verified); clothes are skin-tight by design so loose period cloth (apron, rolled sleeves) needs re-modelling. Total body+clothes will probably fit 15k to 40k tris but this is unverified.

## 2. MPFB (MakeHuman plugin for Blender)

- URL: https://static.makehumancommunity.org/mpfb.html ; licence: https://static.makehumancommunity.org/about/license.html
- Wording found by search summary (page text): source code GPL (MPFB), AGPL (MakeHuman); graphics "almost no restrictions". The exact graphics quote above applies to core assets.
- Contains: character creator inside Blender, asset library (the packs above), rigs (default, game engine, Rigify, Mixamo-compatible; per docs links), clothes fitting tools, MakeClothes/MakeTarget for authoring clothes (https://static.makehumancommunity.org/mpfb/docs/assets/creating_clothes.html: "All faces must have the same number of vertices").
- Does it export glTF: not stated on the pages read (Blender itself exports glTF; pipeline is Blender then glTF).
- Role: the tool to assemble, fit and export, not an asset itself. Already implied by the existing MakeHuman use. Add-on download not needed if already installed (version not checked).
- Problem: addon is GPL code; generated meshes are not code, but confirm the FAQ answer on closed/public use.

## 3. Quaternius

- Page: https://quaternius.com/packs/universalbasecharacters.html ; licence: https://quaternius.com/license.html
- Quote: "No attribution is required." Also "free of charge, in personal, educational, and commercial games". **[CC0]** (pack page says CC0).
- Universal Base Characters: 6 base models (Superhero/Regular/Teen, male and female), humanoid rig, average about 13k triangles, FBX/glTF/OBJ/Blend (Blend and engine integration in the paid Source version; Standard version free). 20 hairstyles; **no clothing** mentioned. Stylised proportions.
- Fit: rig and triangle budget fine, but stylised look and no period clothing fails the "lifelike faces and cloth" bar. Useful only as rig/animation-retargeting reference (compatible with the Universal Animation Library, also by Quaternius).
- Download size: not stated.

## 4. Kenney

- Licence: https://kenney.nl/support : "all game assets on the asset pages are public domain licensed (CC0)." **[CC0]**
- 3D category lists "Animated Characters Protagonists" and "Mini Characters" (only page 1 of 4 read). Blocky/low-poly style, no lifelike face or period clothing. Not suitable.

## 5. Poly Haven and ambientCG

- Poly Haven licence: https://polyhaven.com/license : "Our assets are all licensed as CC0." **[CC0]**. Offers HDRIs, textures, models; no human characters found on the page read (not verified in catalogue). Useful for fabric/wool/leather textures (colour/normal/roughness, 1k to 8k).
- ambientCG: https://docs.ambientcg.com/license/ : "All ambientCG assets are provided under the Creative Commons CC0 1.0 Universal License." **[CC0]**. Fabric, wool, denim, leather material sets (names not individually checked). Direct downloads are per-material zips (sizes shown per material page, not read).

## 6. Sketchfab (CC0 filter)

- Licence summary: Sketchfab licence page https://sketchfab.com/licenses covers paid store licences only (no CC0 wording found); CC0 is set per model. Downloading free models normally needs a Sketchfab login; I did not create an account.
- Search did not find a CC0, rigged, 1900s worker. Hits were CC-BY or not rigged. **[NOT CC0 unless model page says CC0]**. Not verified: site not well indexed, a manual CC0-filtered search by the owner is needed.
- Note: each model page lists its own licence; the owner would have to read each one.

## 7. OpenGameArt (CC0)

- Modular RPG Characters (System G6): https://opengameart.org/content/modular-rpg-characters . Search snippet: male and female modular characters, "2-3k tris", textures 512 to 1024 px, rigged, about 45 animations each, CC0. Page fetch timed out; licence wording not verified directly.
- Problems: far too low-poly and stylised for arm's length; fantasy outfits.
- Low Poly Dude, Low-Poly Rigged Man, Low Poly Male Model: CC0 per search, blocky/basic. Unsuitable.
- Avoid: Adventurer-militia-peasant (Danimal) is CC-BY-SA 3.0 **[NOT CC0]**.
- OpenGameArt hosts a CC0 hats/props set related to MakeHuman (https://opengameart.org/content/hats-clothing-props); contents not read.

## 8. Blender Studio characters

- Pages: https://studio.blender.org/characters/ (403/404 for fetch); search results for individual pages (Vincent, Ellie, Snow) show **CC-BY**, credit required ("Snow Rig (CC) Blender Foundation | studio.blender.org"). Library blog says all characters are CC-BY. **[NOT CC0]**
- Human Base Meshes bundle (Blender Studio, 2023) reported as CC0 via cgchannel: https://www.cgchannel.com/2023/06/download-blender-studios-free-human-base-meshes . Static base meshes, not rigged or clothed; no use beyond sculpting reference. Licence not verified on the Blender Studio page itself.

## 9. Mixamo / Adobe

- Official FAQ https://helpx.adobe.com/creative-cloud/faq/mixamo-faq.html returned 403; terms known only via Adobe community threads (secondhand): the only prohibited thing is distributing the raw character and animation files; one reply says redistributing files in a public repository goes against the licence. Credit not required. **[NOT CC0, custom EULA]**
- Verdict: cannot go in the public git repo as raw files. Could be used only if baked into the shipped site, not in the repo, and even then the repo issue (source files) remains. Stock characters are modern clothes anyway. Reject.

## 10. Ready Player Me, Reallusion

- Ready Player Me: terms page https://docs.readyplayer.me/ready-player-me/support/terms-of-use (did not load in fetch). Search summary: avatars under "Creative Commons 4.0 ... non-commercial use"; commercial use needs developer sign-up. **[NOT CC0]**. Stylised avatars, modern clothes, service status uncertain. Reject.
- Reallusion Character Creator: https://www.reallusion.com/Content/EULA/EULA.htm . Quote: "You may NOT import, upload, reproduce, make available, publish, transmit, distribute" content (full phrase begins "You may NOT import..."). **[NOT CC0]**. Public git repo prohibited without enterprise-level licence. Reject.

## 11. Scans and clothed-man datasets

- Digital Forms free clothed male scan (https://www.cgchannel.com/2018/09/get-digital-forms-free-3d-scan-of-a-clothed-male-figure/): free, commercial use allowed, but not CC0 and modern clothes. **[NOT CC0]**
- Ten24 free head scan: non-commercial. **[NOT CC0]**
- Other hits (Renderhub, CGTrader, ArtStation) are paid or personal-use. No CC0 clothed male scan set found. Not verified for Sketchfab or Poly Haven scans (none seen on Poly Haven).

## 12. CC0 cloth, fabric and garment textures

- Poly Haven and ambientCG (CC0, see section 5): wool suiting, twill, denim, canvas, linen, leather. Good for trouser, waistcoat, apron and shirt albedo/normal.
- MakeHuman "system clothes materials 01" (CC0): recoloured materials for core clothes.
- Not found: CC0 garment sewing-pattern sets for 1910s menswear. Historical patterns (Arnold & Faurote era trade catalogues) would be traced by hand.

## 13. Generate clothing instead of downloading it

Option G1: Blender cloth sim over the CC0 MakeHuman body (no new download).
- Steps: (1) pose body A-pose with MPFB; (2) draw garment panels as flat meshes (collarless shirt, waistcoat, bib apron, trousers, jacket) using the CC0 clothes as shape guides; (3) Blender Cloth modifier with pinning/collision, 30 to 100 frames settling; (4) apply result, retopologise or Decimate to 3k to 8k tris per garment, UV unfold; (5) bake normal maps from the high-res sim result onto the low mesh; (6) transfer weights from body to garment (Data Transfer modifier) so it follows the rig.
- Limits: sim is for the rest pose; garments need weighted deformation in motion, so folds from the pose are baked, not dynamic. Rolled sleeves and apron strings need hand sculpt. Rough effort: a few days of agent time per garment type; cheaper than hunting assets. Risk: sim-baked cloth in A-pose can show stretching in work poses; mitigate with corrective shape keys or by simulating in a mid work pose.
- Variation: re-run with different panel dimensions, fabric textures, colour, sleeve roll, wear and dirt masks. 8 to 12 men come from face targets, body shapes, 3 shirts, 3 trouser textures, 4 caps, 2 waistcoats, 2 aprons.

Option G2: Adapt CC0 clothes by MakeClothes: take `toigo_wool_pants`, `toigo_basic_tucked_t-shirt`, suit jacket; edit vertices (add collar-less neckline, roll sleeves, cut into waistcoat) in MPFB. Small modelling work, and keeps proxy fit to body sliders.

Option G3: Sewing-pattern generators (for example the open-source GarmentCode tools) were not researched in this pass; licence and effort unknown. Not verified.

## 14. Ranked shortlist (max five)

1. **G1+G2 hybrid on the existing MakeHuman CC0 body, using CC0 shirts/pants/shoes/hats packs as shape bases.** Reason: only route that is CC0 end to end, matches the period garments, and keeps the body/face pipeline already working. Download list below.
2. **MakeHuman CC0 packs used as-is (wool trousers, newsboy cap, male suit jacket, ankle boots) with fabric textures from ambientCG/Poly Haven.** Reason: zero modelling, fastest, but garments are generic and the suit jacket is wrong for a worker.
3. **CC-BY MakeHuman packs (Hats 03 for flat cap and bowler, Suits 03 coveralls) with a credits page.** Reason: closest period items, but not CC0, so needs attribution in site and repo. Only if the owner accepts attribution.
4. **Quaternius Universal Base Characters as rig and animation reference (no clothes).** Reason: CC0 and polished humanoid rig, but stylised and clothes absent.
5. **Sketchfab or OpenGameArt hand-picked CC0 models.** Reason: no suitable model found; manual search by the owner might reveal one, lowest expected return.

Rejected: Mixamo (raw-file redistribution forbidden), Ready Player Me (non-commercial CC 4.0), Reallusion (EULA forbids distribution), Blender Studio characters (CC-BY), Kenney and OpenGameArt low-poly sets (style).

### Downloads to approve per option

Option 1 (and 2, which share the same core): 
- `pants01_cc0.zip`, 20 MB, https://files.makehumancommunity.org/asset_packs/pants01/pants01_cc0.zip
- `shirts01_cc0.zip`, 23 MB, https://files.makehumancommunity.org/asset_packs/shirts01/shirts01_cc0.zip
- `suits01_cc0.zip`, 40 MB, https://files.makehumancommunity.org/asset_packs/suits01/suits01_cc0.zip
- `shoes01_cc0.zip`, 79 MB, https://files.makehumancommunity.org/asset_packs/shoes01/shoes01_cc0.zip
- `hats01_cc0.zip`, 6 MB, https://files.makehumancommunity.org/asset_packs/hats01/hats01_cc0.zip
- ambientCG CC0 fabric material zips (wool, twill, canvas, denim, leather), choose 1K or 2K, sizes per material page, not read; from https://ambientcg.com (specific materials to be chosen)
- Poly Haven CC0 fabric textures (alternative), https://polyhaven.com/textures (specific items to be chosen)
Total for the MakeHuman packs: about 168 MB. Nothing else needed for G1 (Blender cloth is built in).

Option 3 (additional, CC-BY, not CC0):
- `hats03_cc-by.zip`, 72 MB, https://files.makehumancommunity.org/asset_packs/hats03/hats03_cc-by.zip (URL inferred from the pattern of the other packs, not confirmed)
- `suits03_cc-by.zip`, 100 MB, https://files.makehumancommunity.org/asset_packs/suits03/suits03_cc-by.zip

Option 4: Quaternius Universal Base Characters Standard (free), https://quaternius.com/packs/universalbasecharacters.html ; size not stated.

Option 5: no specific file chosen.

## 15. What could not be verified
- Per-pack triangle counts for all MakeHuman clothes (pages do not state them).
- Whether any CC-BY or CC0 pack has a waistcoat, apron or collarless shirt (none seen; CC-BY pack pages not all read).
- Explicit MPFB/MakeHuman statement on licence of exported characters (FAQ not reachable).
- Full text of Mixamo FAQ, Ready Player Me terms, Blender Studio character pages (403/404/unreachable); statements are from search summaries.
- OpenGameArt Modular RPG Characters page (timed out); Sketchfab CC0 catalogue (needs login/manual filter).
- Exact ambientCG and Poly Haven fabric material names and sizes.
- Whether the MakeHuman packs are the same versions as those the project already uses.
