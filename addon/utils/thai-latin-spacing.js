/**
 * Thai text runs words together, but a Latin word inside it needs a space on each side: "สร้าง Fleet ใหม่",
 * "ลบ Part (…)?" — while Thai-only text stays as written ("ลบอะไหล่ (…)?"). Applied to every Thai translation
 * (9a-2 review 6), so interpolated model names / brand words never glue to the Thai around them.
 */
const THAI_THEN_LATIN = /([฀-๿])([A-Za-z])/g;
const LATIN_THEN_THAI = /([A-Za-z])([฀-๿])/g;

export default function thaiLatinSpacing(text) {
    if (typeof text !== 'string' || !text) return text;
    return text.replace(THAI_THEN_LATIN, '$1 $2').replace(LATIN_THEN_THAI, '$1 $2');
}
