// Puts values into the {named} places of a text. A place without a value is left as it is.
export const fill = (text, values) =>
  String(text).replace(/\{(\w+)\}/g, (place, name) => (Object.hasOwn(values, name) ? values[name] : place));
