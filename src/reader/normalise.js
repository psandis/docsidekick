// Capital letters, punctuation and extra spaces do not make a text different
export const normalise = (text) =>
  text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
