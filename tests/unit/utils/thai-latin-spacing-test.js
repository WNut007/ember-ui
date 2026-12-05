import thaiLatinSpacing from 'dummy/utils/thai-latin-spacing';
import { module, test } from 'qunit';

module('Unit | Utility | thai-latin-spacing', function () {
    test('a Latin word inside Thai gets a space on each side', function (assert) {
        assert.strictEqual(thaiLatinSpacing('สร้างFleetใหม่'), 'สร้าง Fleet ใหม่');
        assert.strictEqual(thaiLatinSpacing('ลบPart (QA)?'), 'ลบ Part (QA)?');
        assert.strictEqual(thaiLatinSpacing('ส่งออกVendor'), 'ส่งออก Vendor');
    });

    test('Thai-only, already spaced, digits and non-strings are unchanged', function (assert) {
        assert.strictEqual(thaiLatinSpacing('ลบอะไหล่ (ทดสอบ)?'), 'ลบอะไหล่ (ทดสอบ)?');
        assert.strictEqual(thaiLatinSpacing('สร้าง Fleet ใหม่'), 'สร้าง Fleet ใหม่');
        assert.strictEqual(thaiLatinSpacing('รถ 0 คัน'), 'รถ 0 คัน');
        assert.strictEqual(thaiLatinSpacing('คนขับ3'), 'คนขับ3');
        assert.strictEqual(thaiLatinSpacing(null), null);
    });
});
