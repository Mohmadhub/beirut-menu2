import test from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveZonesForBranch,
  resolveDefaultZoneIdForBranch,
} from './deliveryZones';
import {
  OFFICIAL_BASRA_BRANCHES,
  OFFICIAL_BASRA_DELIVERY_ZONES,
} from '../data/fallbackMenu';

test('resolveZonesForBranch returns exactly 3 official Basra zones for each of the 4 branches', () => {
  const b1 = resolveZonesForBranch(OFFICIAL_BASRA_DELIVERY_ZONES, OFFICIAL_BASRA_BRANCHES[0].id);
  assert.deepEqual(
    b1.map((z) => z.name),
    ['العباسية', 'العشار', 'الطويسة']
  );

  const b2 = resolveZonesForBranch(OFFICIAL_BASRA_DELIVERY_ZONES, OFFICIAL_BASRA_BRANCHES[1].id);
  assert.deepEqual(
    b2.map((z) => z.name),
    ['الجنينة', 'البراضعية', 'الجزائر']
  );

  const b3 = resolveZonesForBranch(OFFICIAL_BASRA_DELIVERY_ZONES, OFFICIAL_BASRA_BRANCHES[2].id);
  assert.deepEqual(
    b3.map((z) => z.name),
    ['الزبير', 'البرجسية', 'الشعيبة']
  );

  const b4 = resolveZonesForBranch(OFFICIAL_BASRA_DELIVERY_ZONES, OFFICIAL_BASRA_BRANCHES[3].id);
  assert.deepEqual(
    b4.map((z) => z.name),
    ['أبو الخصيب', 'مهيجران', 'حمدان']
  );

  // Confirm no Baghdad zones remain anywhere
  const allNames = OFFICIAL_BASRA_DELIVERY_ZONES.map((z) => z.name);
  for (const baghdadName of ['المنصور', 'الحارثية', 'الكرادة', 'الجادرية', 'زيونة', 'الأعظمية']) {
    assert.equal(allNames.includes(baghdadName), false);
  }
});

test('resolveDefaultZoneIdForBranch keeps valid zone or switches to first zone of newly selected branch', () => {
  const b1Id = OFFICIAL_BASRA_BRANCHES[0].id;
  const b3Id = OFFICIAL_BASRA_BRANCHES[2].id;
  const b1Zone2 = OFFICIAL_BASRA_DELIVERY_ZONES[1].id; // العشار (Branch 1)
  const b3Zone1 = OFFICIAL_BASRA_DELIVERY_ZONES[6].id; // الزبير (Branch 3)

  assert.equal(
    resolveDefaultZoneIdForBranch(OFFICIAL_BASRA_DELIVERY_ZONES, b1Id, b1Zone2),
    b1Zone2
  );
  assert.equal(
    resolveDefaultZoneIdForBranch(OFFICIAL_BASRA_DELIVERY_ZONES, b3Id, b1Zone2),
    b3Zone1
  );
});
