import { helper } from '@ember/component/helper';
import Point from '@fleetbase/fleetops-data/utils/geojson/point';

/**
 * {{point-coordinates point}} → "lat lng". With `empty=true` (drawer detail fields, part 9a.4) a missing point or
 * the 0,0 "no position" point gives '' so the field counts as empty instead of showing "0 0" / "Invalid coordinates".
 */
export default helper(function pointCoordinates([point], { empty = false } = {}) {
    if (point instanceof Point) {
        const [lng, lat] = point.coordinates;
        if (empty && !Number(lat) && !Number(lng)) return '';
        return `${lat} ${lng}`;
    }

    return empty ? '' : 'Invalid coordinates';
});
