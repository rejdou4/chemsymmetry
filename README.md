# ChemSymmetry

Webová aplikácia o symetrii molekúl pre vysokoškolskú chémiu, v slovenčine a češtine.

**Otvoriť aplikáciu: https://rejdou4.github.io/chemsymmetry/**

- 499 molekúl a iónov s 3D modelom, prvkami symetrie a bodovou grupou
- Lewisove vzorce, rezonančné štruktúry a tvar podľa VSEPR
- slovenské a české názvoslovie
- tabuľky charakterov a rozklad vibrácií

Geometrie molekúl sú vypočítané alebo idealizované, nie namerané. Použité zdroje sú v aplikácii v okne „Zdroje a overenie“.

## Štruktúra

- `index.html`, `molekuly/`, `bodove-grupy/`, `lewisove-vzorce/`, `nazvoslovie/`, `o-aplikacii/` a `cs/` sú statické stránky. Vytvára ich `node tools/build.js`, ručne ich neupravujte.
- `tools/content.js` obsahuje texty stránok v slovenčine a češtine.
- `aplikacia/` je samotná aplikácia, molekuly sú v `aplikacia/molecules.json`.
- `assets/` obsahuje štýl, písmo, logo a obrázky.

Pri zmene adresy webu stačí upraviť `BASE` v `tools/build.js` a stránky vytvoriť znova.

Používa three.js (MIT, `three-LICENSE.txt`) a písmo Geist (OFL, `geist-LICENSE.txt`).
