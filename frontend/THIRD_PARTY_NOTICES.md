# Third-party components copied into the repository

Dependencies installed with npm carry their own licence in `node_modules`. Only copied files are listed here.

## React Bits

These files derive from components of [React Bits](https://www.reactbits.dev) and have been changed: theme colours, lucide
icons, no animation library, no unused options. They may be used in this site, but not resold or redistributed as components.

- `src/components/react-bits/pulse-heart.tsx`, from PulseHeart.
- `src/components/react-bits/dot-grid.tsx` and `dot-grid-engine.ts`, from DotGrid.
- `src/components/react-bits/rubber-segment.tsx`, from RubberSegment.
- `src/components/react-bits/count-up.tsx`, from CountUp.
- `src/components/react-bits/pixel-transition.tsx`, from PixelTransition.

> MIT + Commons Clause License Condition v1.0
>
> Copyright (c) 2026 David Haz
>
> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated
> documentation files (the "Software"), to deal in the Software without restriction, including without limitation the
> rights to use, copy, modify, merge, publish, and distribute the Software **as part of an application, website, or
> product**, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the
> Software.
>
> **Commons Clause Restriction.** You may use this Software, including for any commercial purpose, so long as you do not
> sell, sublicense, or redistribute the components themselves, whether alone, in a bundle, or as a ported version.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE
> WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
> COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR
> OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

## shadcn/ui

`src/components/ui` derives from [shadcn/ui](https://ui.shadcn.com), MIT licence, Copyright (c) 2023 shadcn.

## Typefaces

`src/fonts` contains two typefaces under the SIL Open Font License 1.1. The licence texts are in the same folder.

- [Anybody](https://github.com/Etcetera-Type-Co/Anybody), Copyright 2020 The Anybody Project Authors
- [Instrument Sans](https://github.com/Instrument/instrument-sans), Copyright 2022 The Instrument Sans Project Authors

## TMDB

`public/tmdb-black.svg` and `public/tmdb-white.svg` are the official
[TMDB](https://www.themoviedb.org/about/logos-attribution) logo, used for the attribution required by the terms of their API.
Shape and proportions are the original ones. It is in one colour, black or white, as their FAQ allows.
