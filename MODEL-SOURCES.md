# Byt 06 – fotorealistickejšie 3D modely

## Zdrojový formát a licencia

- **Mint:** https://mint.gg/free-3d-models – samostatné GLB súbory s textúrami, licencia **CC0 1.0**.
- **Innerscene:** https://www.innerscene.com/tools/library – GLB spotrebiče, licencia **CC0 1.0**.
- **Three.js GLTFLoader r179:** oficiálna implementácia pod licenciou MIT. Je uložená lokálne v `vendor/loaders/GLTFLoader.js`, doplnok `vendor/utils/BufferGeometryUtils.js`. Licencia: `vendor/three-LICENSE.txt`.

## Náhrady

| Miestnosť | Náhrada | Zdroj |
| --- | --- | --- |
| Obývačka | 3D čalúnená sedačka, konferenčný stolík | Mint |
| Kuchyňa/jedáleň | Dubový stôl, dubové stoličky, vstavaná rúra, indukčná varná doska | Mint / Innerscene |
| Spálňa | Dvojposteľ s čelom, dva nočné stolíky, pracovný stôl, pracovná stolička | Mint |
| Kúpeľňa | Moderná voľne stojaca vaňa, skrinka s umývadlom | Mint |
| Samostatné WC | Keramické WC, malé umývadlo | Mint |

Presné URL každého GLB nájdete v `real-furniture.mjs`.

## Čo je skutočne nasadené a ako funguje záloha

Kód prepína jednotlivé časti skutočnej Three.js scény na importované GLB modely **až po úspešnom stiahnutí a dekódovaní**. Modely sa prispôsobujú reálnym rozmerom bytu a tie isté URL sa sťahujú iba raz, aj pri opakovaných stoličkách.

**GLB súbory nie sú zatiaľ skopírované do tohto repozitára:** načítavajú sa z CDN poskytovateľov. Ak poskytovateľ odmietne CORS, vypadne internet alebo súbor nebude k dispozícii, stránka ponechá pôvodnú procedurálnu verziu. Zobrazuje aj počítadlo načítaných modelov. Bez živého WebGL testu nemožno tvrdiť, že sa na každom zariadení všetky modely načítajú.

Pôvodná architektúra (steny, okná, vstavané skrine a interaktívne dvierka) zostáva zachovaná. Mení sa vybavenie, nie pôdorys a priechody. Pôvodné varianty je stále možné vyberať v nástroji Nábytok.
