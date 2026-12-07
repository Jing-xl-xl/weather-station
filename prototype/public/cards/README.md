# Card art slots

The collection is a fixed set of **160** cards:

```txt
5 scenes × 8 weathers × 4 time phases = 160
```

Put each final illustration at:

```txt
public/cards/{scene}/{weather}/{phase}.webp
```

Example:

```txt
public/cards/cloud/rain/night.webp
public/cards/cliff/classic/dusk.webp
public/cards/tundra/snow/dawn.webp
```

Scenes: `cloud`, `canopy`, `dune`, `tundra`, `cliff`  
Weathers: `classic`, `cloudy`, `overcast`, `rain`, `storm`, `fog`, `snow`, `wind`  
Phases: `dawn`, `day`, `dusk`, `night`

Recommended: 3:4 portrait, WebP/AVIF, ~700×933 or 1200×1600.  
If an image is missing, the app renders a gradient placeholder using the card's weather/time colors.
