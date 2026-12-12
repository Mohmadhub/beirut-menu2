import type { DeliveryZoneDTO } from '../types/menu';

/**
 * Returns delivery zones belonging to the given branchId.
 * Falls back to unlinked zones or all zones only when a custom branch has zero dedicated zones.
 */
export function resolveZonesForBranch(
  zones: DeliveryZoneDTO[],
  branchId?: string | null
): DeliveryZoneDTO[] {
  const activeZones = zones.filter((z) => z.isActive);
  if (!branchId) return activeZones;

  const branchSpecific = activeZones.filter((z) => z.branchId === branchId);
  if (branchSpecific.length > 0) {
    return branchSpecific;
  }

  const unlinked = activeZones.filter((z) => !z.branchId);
  return unlinked.length > 0 ? unlinked : activeZones;
}

export function resolveDefaultZoneIdForBranch(
  zones: DeliveryZoneDTO[],
  branchId?: string | null,
  currentZoneId?: string | null
): string | null {
  const scoped = resolveZonesForBranch(zones, branchId);
  if (scoped.length === 0) return null;
  if (currentZoneId && scoped.some((z) => z.id === currentZoneId)) {
    return currentZoneId;
  }
  return scoped[0].id;
}
