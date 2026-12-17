# File2PNGWeb

Website for [file2png](https://github.com/nishad10/File2PNG).

It turns any file into a PNG image and turns that PNG back into the same file.
The bytes of the file become the pixels of the image, so the picture looks like
coloured noise, but nothing is lost.

It is the browser version of the `file2png` shell script. I wrote about the idea
here: [Steganography [ folder -> image ]](https://dev.to/nishad10/steganography-folder-image-5d0m).

Live preview: https://file2pngweb.vercel.app

Everything runs in the browser. The file is never uploaded to a server.

## What it does

- **File → PNG**: pick or drop any file, get a PNG to download.
- **PNG → File**: pick or drop that PNG, get the original file back with its
  original name. The page checks the SHA-256 of the restored file against the
  one stored in the image and tells you if it matches.

To store a folder, zip or tar it first and convert the archive.

## How it works

A pixel in an 8-bit RGB image is three bytes: one for red, one for green, one
for blue. So three bytes of a file can be stored as one pixel.

1. Read the file as bytes.
2. Add a small text trailer after it with the file size, name and SHA-256.
3. Work out the image size:
   - `pixels = bytes / 3` (rounded down)
   - `side = floor(sqrt(pixels)) + 1`
   - the image is `side × side`, which always has room for all the bytes
4. Fill the leftover space with zeros.
5. Write the bytes as the R, G, B values of the pixels and save as PNG. PNG is
   lossless, so the bytes come back exactly.

Restoring is the same thing backwards: read the pixels as bytes, find the
trailer, cut the file out at the stored size, and check the SHA-256.

The trailer and the size maths follow the `file2png` shell script, which does
this with ImageMagick:

```sh
cat file | convert -size ${side}x${side} -depth 8 RGB:- out.png
```

The trailer looks like this (from the `hello.txt` example below):

```
###SIZE: 66 :EZIS###
###NAME: hello.txt :ENAM###
###SHA256: 4e97be304a6d64a1f1b0db5e670680f928b6adb2d34e65fd25849d7631836700 :652AHS###
###VERSION: 0.1 :NOISREV###
###UTIL:  Decode: https://github.com/nishad10/file2png#readme  :LITU###
```

The code for all of this is in [`lib/file2png.mjs`](lib/file2png.mjs). The page
that uses it is [`components/Upload/upload.js`](components/Upload/upload.js).

## Example

These are real numbers from running the site locally in headless Chromium,
converting each file to a PNG, converting the PNG back, and comparing the
SHA-256 of the original and the restored file.

| File | Size | Image | PNG size | Restored file identical |
| --- | --- | --- | --- | --- |
| `hello.txt` (two lines of text) | 66 bytes | 11 × 11 px | 315 bytes | yes |
| `File2PNGWeb-src.tar.gz` (this repo as an archive) | 261,224 bytes | 296 × 296 px | 261,938 bytes | yes |
| 1 MB of random bytes | 1,048,576 bytes | 592 × 592 px | 1,049,740 bytes | yes |
| 20 MB of random bytes | 20,000,000 bytes | 2583 × 2583 px | 20,007,069 bytes | yes |

Working through `hello.txt`:

- the file is 66 bytes, the trailer adds 237 bytes, so 303 bytes to store
- `303 / 3 = 101` pixels, `floor(sqrt(101)) + 1 = 11`, so an 11 × 11 image
- 11 × 11 × 3 = 363 bytes of room, so 60 bytes of zero padding
- the first pixel is R=72 G=101 B=108, which is `H`, `e`, `l`
- SHA-256 before and after: `4e97be304a6d64a1f1b0db5e670680f928b6adb2d34e65fd25849d7631836700`

The PNG ends up about the same size as the file. Files that are already
compressed (zip, tar.gz, random data) come out a little bigger. Plain text
usually comes out smaller because PNG compresses it, unless the file is tiny
like `hello.txt`, where the trailer and the PNG header are most of the image.

## Run it locally

Needs Node.js 20.9 or newer.

```sh
git clone https://github.com/nishad10/File2PNGWeb.git
cd File2PNGWeb
yarn install
yarn dev
```

Then open http://localhost:3000.

Other commands:

```sh
yarn build   # production build
yarn start   # serve the production build
yarn test    # 16 tests for the conversion code (node --test)
```

## Limits

- Files up to 100 MB. The whole file is held in memory in the browser tab.
- Only 8-bit PNGs can be restored.
- If a site re-compresses or resizes the image (most social sites do), the
  bytes change and the file cannot be restored. Share the PNG as a file.
- This hides nothing. Anyone with the PNG can get the file back.

## Built with

- [Next.js](https://nextjs.org/) 16 and React 19 (pages router). The project
  started on Next.js 10, which no longer builds on current Node.js.
- [fast-png](https://github.com/image-js/fast-png) to write and read the PNG.
  It gives the exact bytes back, which drawing to a canvas does not guarantee.
- Plain CSS modules with a dark theme. No UI library.

## License

GPL-3.0, see [LICENSE](LICENSE).
