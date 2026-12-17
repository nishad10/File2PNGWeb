import { useEffect, useRef, useState } from 'react'
import { fileToPng, pngToFile, MAX_FILE_BYTES } from '../../lib/file2png.mjs'
import styles from '../../styles/Home.module.css'

const MODES = {
  store: {
    label: 'File → PNG',
    hint: 'Drop any file here, or click to choose one',
  },
  restore: {
    label: 'PNG → File',
    hint: 'Drop a PNG made by File2PNG here, or click to choose one',
  },
}

const formatBytes = (n) => {
  if (n < 1024) return `${n} bytes`
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB (${n} bytes)`
  return `${(n / 1024 / 1024).toFixed(2)} MB (${n} bytes)`
}

const Row = ({ label, children }) => (
  <tr>
    <th>{label}</th>
    <td>{children}</td>
  </tr>
)

const Upload = () => {
  const [mode, setMode] = useState('store')
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const inputRef = useRef(null)

  // free the download link when the result changes or the page goes away
  useEffect(() => {
    return () => {
      if (result) URL.revokeObjectURL(result.url)
    }
  }, [result])

  const switchMode = (next) => {
    setMode(next)
    setResult(null)
    setError(null)
  }

  const handleFile = async (file) => {
    if (!file) return
    setError(null)
    setResult(null)
    setBusy(true)
    try {
      if (file.size > MAX_FILE_BYTES) {
        throw new Error('That file is too large to convert in the browser (limit 100 MB).')
      }
      const bytes = new Uint8Array(await file.arrayBuffer())
      if (mode === 'store') {
        const stored = await fileToPng(bytes, file.name)
        const url = URL.createObjectURL(new Blob([stored.png], { type: 'image/png' }))
        setResult({ kind: 'store', url, downloadName: `${file.name}.png`, ...stored })
      } else {
        const restored = await pngToFile(bytes)
        const url = URL.createObjectURL(new Blob([restored.bytes]))
        const downloadName = restored.name || file.name.replace(/\.png$/i, '') + '.restored'
        setResult({ kind: 'restore', url, downloadName, ...restored })
      }
    } catch (err) {
      setError(err.message || 'Something went wrong.')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const onDrop = (event) => {
    event.preventDefault()
    setDragging(false)
    handleFile(event.dataTransfer.files[0])
  }

  return (
    <div className={styles.upload}>
      <div className={styles.modes} role="tablist">
        {Object.keys(MODES).map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={mode === key}
            className={mode === key ? styles.modeActive : styles.mode}
            onClick={() => switchMode(key)}
          >
            {MODES[key].label}
          </button>
        ))}
      </div>

      <label
        className={dragging ? styles.dropzoneActive : styles.dropzone}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        <input
          ref={inputRef}
          type="file"
          className={styles.fileInput}
          accept={mode === 'restore' ? 'image/png' : undefined}
          onChange={(event) => handleFile(event.target.files[0])}
        />
        <span>{busy ? 'Working…' : MODES[mode].hint}</span>
        <small>Everything happens in your browser. The file is not uploaded anywhere.</small>
      </label>

      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}

      {result && result.kind === 'store' && (
        <div className={styles.result}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className={styles.preview}
            src={result.url}
            alt={`${result.name} as an image`}
            width={Math.max(128, Math.min(result.width, 256))}
            height={Math.max(128, Math.min(result.height, 256))}
          />
          <table className={styles.details}>
            <tbody>
              <Row label="File">{result.name}</Row>
              <Row label="File size">{formatBytes(result.fileBytes)}</Row>
              <Row label="Image">
                {result.width} × {result.height} px, 8-bit RGB
              </Row>
              <Row label="Room in image">
                {result.containerBytes} bytes ({result.paddingBytes} bytes of padding)
              </Row>
              <Row label="PNG size">{formatBytes(result.pngBytes)}</Row>
              <Row label="SHA-256">
                <code>{result.sha256}</code>
              </Row>
            </tbody>
          </table>
          <a className={styles.download} href={result.url} download={result.downloadName}>
            Download {result.downloadName}
          </a>
        </div>
      )}

      {result && result.kind === 'restore' && (
        <div className={styles.result}>
          <table className={styles.details}>
            <tbody>
              <Row label="File">{result.name || 'unknown (no File2PNG info in this image)'}</Row>
              <Row label="File size">{formatBytes(result.fileBytes)}</Row>
              <Row label="Image">
                {result.width} × {result.height} px
              </Row>
              <Row label="SHA-256">
                <code>{result.sha256}</code>
              </Row>
              <Row label="Check">
                {result.verified
                  ? 'OK, matches the checksum stored in the image'
                  : result.hasTrailer
                  ? 'Checksum does NOT match, the image was probably changed'
                  : 'Nothing to check against, giving back the raw pixel bytes'}
              </Row>
            </tbody>
          </table>
          <a className={styles.download} href={result.url} download={result.downloadName}>
            Download {result.downloadName}
          </a>
        </div>
      )}
    </div>
  )
}

export default Upload
