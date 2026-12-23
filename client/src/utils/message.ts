export function isEmojiOnly(value: string) {
  const text = value.trim()
  return text.length > 0 && /^(?:\\p{Extended_Pictographic}|\\p{Regional_Indicator}|\\uFE0F|\\u200D|\\u20E3|[\\u{1F3FB}-\\u{1F3FF}]|\\s)+$/u.test(text)
}
