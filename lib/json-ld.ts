const LINE_SEPARATOR = new RegExp(String.fromCharCode(0x2028), 'g')
const PARAGRAPH_SEPARATOR = new RegExp(String.fromCharCode(0x2029), 'g')

/**
 * Serialise a JSON-LD payload for `<script type="application/ld+json">`.
 *
 * `JSON.stringify` alone is unsafe inside a script tag: admin-authored text containing
 * `</script>` would close the tag and inject markup (see Next's JSON-LD guide). `<`, `>` and `&`
 * are escaped to their unicode forms, which JSON parsers read back identically. U+2028/U+2029 are
 * escaped because they are line terminators in JavaScript but legal inside JSON strings.
 */
export const serializeJsonLd = (value: unknown): string =>
  JSON.stringify(value)
    .replace(/</g, '\u003c')
    .replace(/>/g, '\u003e')
    .replace(/&/g, '\u0026')
    .replace(LINE_SEPARATOR, '\u2028')
    .replace(PARAGRAPH_SEPARATOR, '\u2029')
