/**
 * A drawer tab's count badge (part 9a.4) from what the record already holds — never a request:
 * a `<name>_count` attribute, else the loaded hasMany (`hasMany(name).value()`, null when not loaded), else a plain
 * array. Returns a number, or undefined when the count is unknown (the tab then shows no badge).
 */
export default function relationCount(record, name, countKey = `${name}_count`) {
    if (!record || !name) return undefined;

    const counted = typeof record.get === 'function' ? record.get(countKey) : record[countKey];
    if (counted !== undefined && counted !== null && counted !== '' && !isNaN(Number(counted))) {
        return Number(counted);
    }

    if (typeof record.hasMany === 'function') {
        try {
            const loaded = record.hasMany(name).value();
            if (loaded) return loaded.length;
            return undefined;
        } catch {
            // not a relationship on this model: fall through to a plain attribute
        }
    }

    const value = record[name];
    return Array.isArray(value) ? value.length : undefined;
}
