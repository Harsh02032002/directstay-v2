import type { Request } from "express";
import { validateBookingOrCheckinRecord } from "@directstay/shared/validation/idValidation";
import {
  TENANT_PRIVATE_EXTRA_STATE_KEYS,
  TENANT_SCOPED_STATE_KEYS,
  preserveGatewaySecretsFromPrev,
} from "../../legacy/core";

/**
 * A hotel-scoped caller may only change its own rows of a per-hotel list; other hotels' rows are kept as
 * they were and rows naming another hotel are ignored.
 */
function mergeOwnHotelRows(data: Record<string, any>, prevData: Record<string, any>, hotelId: string): void {
  for (const key of TENANT_PRIVATE_EXTRA_STATE_KEYS) {
    if (!(key in data)) continue;
    const prevArr: any[] = Array.isArray(prevData[key]) ? prevData[key] : [];
    if (!Array.isArray(data[key])) {
      if (key in prevData) data[key] = prevData[key];
      else delete data[key];
      continue;
    }
    const others = prevArr.filter((item: any) => item && item.hotelId !== hotelId);
    const own = data[key]
      .filter((item: any) => item && (!item.hotelId || item.hotelId === hotelId))
      .map((item: any) => ({ ...item, hotelId }));
    data[key] = [...others, ...own];
  }
}
import type { LegacyRouteContext } from "../../legacy/routeContext";
import { mergeOwnItemsInPlace } from "./stableTenantMerge";

/*
 * Clients send their whole audit-log list with every logged action: the new entry plus the ~250 that
 * GET /api/db/state returned. Those older entries now live in the audit_logs collection, not in prevData.auditLogs,
 * so the merge took every one of them for a new entry: it put them back into the state, rewrote them to audit_logs
 * (a no-op, the writes are $setOnInsert) and then moved them out of the state again — hundreds of row writes in the
 * background of each save, which the next save had to wait for. An entry whose id is already stored is history the
 * client is only echoing, exactly what the merge does with ids found in prevData.auditLogs, so it is left out.
 */

/** Ids of incoming audit logs that are not in prevData.auditLogs (as the merge compares them). */
export function auditLogIdsToLookUp(data: Record<string, any>, prevData: Record<string, any>): string[] {
  if (!Array.isArray(data.auditLogs) || data.auditLogs.length === 0) return [];
  const windowIds = new Set<string>();
  for (const l of Array.isArray(prevData.auditLogs) ? prevData.auditLogs : []) {
    if (l && l.id) windowIds.add(String(l.id));
  }
  const ids = new Set<string>();
  for (const l of data.auditLogs) {
    const id = l && typeof l === "object" && l.id ? String(l.id).trim() : "";
    if (id && !windowIds.has(id)) ids.add(id);
  }
  return [...ids];
}

/**
 * Drops incoming entries whose id is already stored. An entry that would trip the cross-hotel check is kept, so the
 * request is still refused exactly as before. Without the lookup result (null) every entry is kept.
 */
function withoutEchoedStoredAuditLogs(
  incoming: any[],
  storedIds: Set<string> | null | undefined,
  isSuperAdminCaller: boolean,
  callerHotelId: string
): any[] {
  if (!storedIds || storedIds.size === 0) return incoming;
  const kept = incoming.filter((l) => {
    const id = l && typeof l === "object" && l.id ? String(l.id).trim() : "";
    if (!id || !storedIds.has(id)) return true;
    const requestedHotelId = l.hotelId ? String(l.hotelId).trim() : "";
    return !isSuperAdminCaller && Boolean(requestedHotelId) && requestedHotelId !== callerHotelId;
  });
  return kept.length === incoming.length ? incoming : kept;
}

export function enforceSyncTenantAndValidation(params: {
  req: Request;
  data: Record<string, any>;
  prevData: Record<string, any>;
  changedKeys: Set<string>;
  caller: any;
  callerRole: string;
  callerHotelId: string;
  legacyCtx: LegacyRouteContext;
  /** Result of findStoredAuditLogIds(auditLogIdsToLookUp(data, prevData)); null/undefined keeps every entry. */
  storedAuditLogIds?: Set<string> | null;
}): {
  errorResponse?: { status: number; body: Record<string, any> };
  explicitDeletedInvSet?: Set<string>;
  explicitDeletedBkgSet?: Set<string>;
  isPrivilegedAdmin?: boolean;
  isSuperAdminCaller?: boolean;
  scopedSuperAdminHotelId?: string;
} {
  const { req, data, prevData, changedKeys, caller, callerRole, callerHotelId, legacyCtx } = params;
  const { mergeAuditLogsAppendOnly } = legacyCtx;
  let isPrivilegedAdmin = callerRole === "SuperAdmin" || callerRole === "Admin" || callerRole === "Manager" || callerRole === "HotelOwner";

        // Guard against unhydrated client tabs accidentally sending empty hotels[] when hotels exist in DB
        if (
          Array.isArray(data.hotels) &&
          data.hotels.length === 0 &&
          Array.isArray(prevData.hotels) &&
          prevData.hotels.length > 0 &&
          req.headers["x-allow-empty-hotels"] !== "true"
        ) {
          data.hotels = prevData.hotels;
          changedKeys.delete("hotels");
        }

        // Backend ID-Type & Corporate GSTIN Validation on newly added / modified bookings & checkins
        // (Untouched historical records already in MongoDB are preserved without blocking sync.)
        if (Array.isArray(data.bookings)) {
          const prevBookingMap = new Map<string, any>();
          if (Array.isArray(prevData.bookings)) {
            for (const pb of prevData.bookings) {
              if (pb && pb.id) prevBookingMap.set(String(pb.id), pb);
            }
          }
          for (const incomingBkg of data.bookings) {
            if (!incomingBkg || typeof incomingBkg !== "object") continue;
            const prevMatch = incomingBkg.id ? prevBookingMap.get(String(incomingBkg.id)) : null;
            const idCheck = validateBookingOrCheckinRecord(incomingBkg, prevMatch || null);
            if (!idCheck.valid) {
              return { errorResponse: { status: 400, body: { success: false, error: idCheck.error } } };
            }
          }
        }
        if (Array.isArray(data.checkins)) {
          const prevCheckinMap = new Map<string, any>();
          if (Array.isArray(prevData.checkins)) {
            for (const pc of prevData.checkins) {
              if (pc && pc.id) prevCheckinMap.set(String(pc.id), pc);
            }
          }
          for (const incomingChk of data.checkins) {
            if (!incomingChk || typeof incomingChk !== "object") continue;
            const prevMatch = incomingChk.id ? prevCheckinMap.get(String(incomingChk.id)) : null;
            const idCheck = validateBookingOrCheckinRecord(incomingChk, prevMatch || null);
            if (!idCheck.valid) {
              return { errorResponse: { status: 400, body: { success: false, error: idCheck.error } } };
            }
          }
        }

        // Enforce non-SuperAdmin privilege & tenant boundaries on state sync
        const isSuperAdminCaller =
          callerRole === "SuperAdmin" ||
          caller.isSuperAdmin === true ||
          String(req.headers["x-user-role"] || "").toLowerCase() === "superadmin" ||
          String(req.headers["x-hotel-id"] || "").toUpperCase() === "SUPERADMIN";

        // Whenever a SuperAdmin session sends a real hotel id in x-hotel-id (e.g. View mode: /admin/...?hotelId=X),
        // ALWAYS merge per hotel so a partial/single-hotel payload can never overwrite other hotels or global config.
        // The SuperAdmin portal sends x-hotel-id: SUPERADMIN and keeps full global sync behaviour.
        const rawHeaderHotelId = String(req.headers["x-hotel-id"] || "").trim();
        const scopedSuperAdminHotelId = isSuperAdminCaller
          ? rawHeaderHotelId && rawHeaderHotelId.toUpperCase() !== "SUPERADMIN"
            ? rawHeaderHotelId
            : !rawHeaderHotelId && callerHotelId && callerHotelId.toUpperCase() !== "SUPERADMIN"
            ? callerHotelId
            : ""
          : "";

        const mergeHotelEntry = (ph: any, nh: any, lockStatusForTenant: boolean) => {
          const mergedHotel = {
            ...ph,
            ...nh,
            dailySalesReportSchedule: ph.dailySalesReportSchedule,
            // Channel Manager access and the details form are written only by their own endpoints / SuperAdmin.
            ...(lockStatusForTenant
              ? {
                  channelManagerEnabled: ph.channelManagerEnabled,
                  channelManagerDetails: ph.channelManagerDetails,
                  // Function / Banquet Menu module is a paid add-on switched ON only by SuperAdmin.
                  functionMenuEnabled: ph.functionMenuEnabled,
                }
              : {}),
            status: lockStatusForTenant
              ? ph.status === "Approved"
                ? "Approved"
                : ph.status || nh.status
              : nh.status ?? ph.status,
            password:
              nh.password && nh.password !== "[REDACTED]" ? nh.password : ph.password,
            ownerPassword:
              nh.ownerPassword && nh.ownerPassword !== "[REDACTED]"
                ? nh.ownerPassword
                : ph.ownerPassword,
          };
          if (ph.emailSettings?.pass && (!nh.emailSettings?.pass || nh.emailSettings.pass === "[REDACTED]")) {
            mergedHotel.emailSettings = {
              ...(nh.emailSettings || ph.emailSettings),
              pass: ph.emailSettings.pass,
            };
          }
          if (Array.isArray(ph.paymentModes) && Array.isArray(nh.paymentModes)) {
            mergedHotel.paymentModes = preserveGatewaySecretsFromPrev(ph.paymentModes, nh.paymentModes);
          }
          if (ph.paymentGateway && nh.paymentGateway) {
            mergedHotel.paymentGateway = preserveGatewaySecretsFromPrev(ph.paymentGateway, nh.paymentGateway);
          }
          if (ph.gatewaySettings && nh.gatewaySettings) {
            mergedHotel.gatewaySettings = preserveGatewaySecretsFromPrev(ph.gatewaySettings, nh.gatewaySettings);
          }
          return preserveGatewaySecretsFromPrev(ph, mergedHotel);
        };

        // Enforce append-only immutability, tenant isolation & authoritative attribution on auditLogs
        if ("auditLogs" in data) {
          const auditMerge = mergeAuditLogsAppendOnly({
            existingLogs: Array.isArray(prevData.auditLogs) ? prevData.auditLogs : [],
            incomingLogs: withoutEchoedStoredAuditLogs(
              Array.isArray(data.auditLogs) ? data.auditLogs : [],
              params.storedAuditLogIds,
              isSuperAdminCaller,
              callerHotelId || "hotel-1"
            ),
            caller: {
              ...caller,
              role: callerRole,
              hotelId: callerHotelId,
            },
            isSuperAdminCaller,
          });

          if (auditMerge.crossHotelViolation) {
            return { errorResponse: { status: 403, body: { success: false, error: auditMerge.crossHotelViolation } } };
          }
          if (
            auditMerge.immutabilityViolation &&
            req.headers["x-strict-audit-immutability"] === "true"
          ) {
            return { errorResponse: {
              status: 403,
              body: { success: false, error: auditMerge.immutabilityViolation },
            } };
          }

          data.auditLogs = auditMerge.mergedLogs;
          if (auditMerge.newlyAdded.length === 0) {
            changedKeys.delete("auditLogs");
          }
        } else if (Array.isArray(prevData.auditLogs)) {
          data.auditLogs = prevData.auditLogs;
        }

        if (!isSuperAdminCaller) {
          if (
            req.headers["x-strict-rbac"] === "true" &&
            (data.packages || data.customPages)
          ) {
            return { errorResponse: {
              status: 403,
              body: {
                success: false,
                error: "Forbidden: Only SuperAdmin can modify global SaaS packages or CMS pages.",
              },
            } };
          }
          if (prevData.packages) data.packages = prevData.packages;
          if (prevData.customPages) data.customPages = prevData.customPages;
          if (prevData.systemWebsite) data.systemWebsite = prevData.systemWebsite;

          if (callerHotelId && Array.isArray(data.hotels) && Array.isArray(prevData.hotels)) {
            const prevOwnHotel = prevData.hotels.find((h: any) => h && h.id === callerHotelId);
            const nextOwnHotel = data.hotels.find((h: any) => h && h.id === callerHotelId);
            if (
              prevOwnHotel &&
              nextOwnHotel &&
              prevOwnHotel.status !== "Approved" &&
              nextOwnHotel.status === "Approved"
            ) {
              return { errorResponse: {
                status: 403,
                body: {
                  success: false,
                  error:
                    "Forbidden: Only SuperAdmin can approve a Pending, Suspended, or Rejected hotel.",
                },
              } };
            }
            // Preserve all other hotels untouched and restore stripped credentials unless explicitly updated
            data.hotels = prevData.hotels.map((ph: any) => {
              if (!ph || ph.id !== callerHotelId || !nextOwnHotel) return ph;
              return mergeHotelEntry(ph, nextOwnHotel, true);
            });
          } else if (Array.isArray(prevData.hotels)) {
            data.hotels = prevData.hotels;
          }

          if (callerHotelId) {
            mergeOwnHotelRows(data, prevData, callerHotelId);
            const prevStaffMap = new Map<string, any>();
            if (Array.isArray(prevData.staff)) {
              for (const ps of prevData.staff) {
                if (ps && ps.id) prevStaffMap.set(String(ps.id), ps);
              }
            }

            for (const key of TENANT_SCOPED_STATE_KEYS) {
              if (Array.isArray(data[key])) {
                const hasCrossTenantWrite = data[key].some(
                  (item: any) => item && item.hotelId && item.hotelId !== callerHotelId
                );
                if (hasCrossTenantWrite) {
                  return { errorResponse: {
                    status: 403,
                    body: {
                      success: false,
                      error: `Forbidden: Cross-hotel write attempt detected in collection "${key}" by tenant "${callerHotelId}".`,
                    },
                  } };
                }
                const prevArr: any[] = Array.isArray(prevData[key]) ? prevData[key] : [];
                const otherHotelItems = prevArr.filter(
                  (item: any) => item && item.hotelId !== callerHotelId
                );
                const ownHotelItems = data[key]
                  .filter((item: any) => item && (!item.hotelId || item.hotelId === callerHotelId))
                  .map((item: any) => {
                    const tagged = { ...item, hotelId: callerHotelId };
                    if (key === "staff" && tagged.id) {
                      const prevS = prevStaffMap.get(String(tagged.id));
                      if (prevS && (!tagged.password || tagged.password === "[REDACTED]")) {
                        tagged.password = prevS.password;
                      }
                      if (prevS && !tagged.plainPassword && prevS.plainPassword) {
                        tagged.plainPassword = prevS.plainPassword;
                      }
                    }
                    return tagged;
                  });
                data[key] =
                  mergeOwnItemsInPlace(prevArr, (item) => item.hotelId === callerHotelId, ownHotelItems) ??
                  [...otherHotelItems, ...ownHotelItems];
              } else if (Array.isArray(prevData[key])) {
                data[key] = prevData[key];
              }
            }
          }
        } else if (scopedSuperAdminHotelId) {
          // Scoped SuperAdmin (View mode): global keys are read-only, hotels[] updates only the scoped hotel,
          // and every tenant-scoped collection merges per hotel so no other hotel's records can ever be deleted.
          for (const globalKey of ["packages", "customPages", "systemWebsite"] as const) {
            if (globalKey in prevData) {
              data[globalKey] = prevData[globalKey];
            } else {
              delete data[globalKey];
            }
            changedKeys.delete(globalKey);
          }

          if (Array.isArray(data.hotels) && Array.isArray(prevData.hotels)) {
            const nextScopedHotel = data.hotels.find((h: any) => h && h.id === scopedSuperAdminHotelId);
            if (nextScopedHotel) {
              data.hotels = prevData.hotels.map((ph: any) => {
                if (!ph || ph.id !== scopedSuperAdminHotelId) return ph;
                return mergeHotelEntry(ph, nextScopedHotel, false);
              });
            } else {
              data.hotels = prevData.hotels;
              changedKeys.delete("hotels");
            }
          } else if (Array.isArray(prevData.hotels)) {
            data.hotels = prevData.hotels;
            changedKeys.delete("hotels");
          }

          mergeOwnHotelRows(data, prevData, scopedSuperAdminHotelId);
          const prevStaffMap = new Map<string, any>();
          if (Array.isArray(prevData.staff)) {
            for (const ps of prevData.staff) {
              if (ps && ps.id) prevStaffMap.set(String(ps.id), ps);
            }
          }

          for (const key of TENANT_SCOPED_STATE_KEYS) {
            if (Array.isArray(data[key])) {
              const prevArr: any[] = Array.isArray(prevData[key]) ? prevData[key] : [];
              const otherHotelItems = prevArr.filter(
                (item: any) => item && item.hotelId !== scopedSuperAdminHotelId
              );
              const ownHotelItems = data[key]
                .filter((item: any) => item && (!item.hotelId || item.hotelId === scopedSuperAdminHotelId))
                .map((item: any) => {
                  const tagged = { ...item, hotelId: scopedSuperAdminHotelId };
                  if (key === "staff" && tagged.id) {
                    const prevS = prevStaffMap.get(String(tagged.id));
                    if (prevS) {
                      if (!tagged.password || tagged.password === "[REDACTED]") {
                        tagged.password = prevS.password;
                      }
                      if (
                        (!tagged.plainPassword || tagged.plainPassword === "[REDACTED]") &&
                        prevS.plainPassword !== undefined
                      ) {
                        tagged.plainPassword = prevS.plainPassword;
                      }
                    }
                  }
                  return tagged;
                });
              data[key] =
                mergeOwnItemsInPlace(prevArr, (item) => item.hotelId === scopedSuperAdminHotelId, ownHotelItems) ??
                [...otherHotelItems, ...ownHotelItems];
            } else if (Array.isArray(prevData[key])) {
              data[key] = prevData[key];
            }
          }

          if (Array.isArray(data.notifications) && Array.isArray(prevData.notifications)) {
            const otherNotifs = prevData.notifications.filter(
              (n: any) => n && n.hotelId !== scopedSuperAdminHotelId
            );
            const ownNotifs = data.notifications
              .filter((n: any) => n && (!n.hotelId || n.hotelId === scopedSuperAdminHotelId))
              .map((n: any) => ({ ...n, hotelId: scopedSuperAdminHotelId }));
            data.notifications =
              mergeOwnItemsInPlace(prevData.notifications, (n) => n.hotelId === scopedSuperAdminHotelId, ownNotifs) ??
              [...otherNotifs, ...ownNotifs];
          } else if (Array.isArray(prevData.notifications)) {
            data.notifications = prevData.notifications;
          }
        } else {
          // Unscoped SuperAdmin portal caller: restore stripped passwords on hotels and staff if omitted or redacted
          if (Array.isArray(data.hotels) && Array.isArray(prevData.hotels)) {
            const prevHotelMap = new Map<string, any>();
            for (const ph of prevData.hotels) {
              if (ph && ph.id) prevHotelMap.set(String(ph.id), ph);
            }
            data.hotels = data.hotels.map((nh: any) => {
              if (!nh || !nh.id) return nh;
              const ph = prevHotelMap.get(String(nh.id));
              if (!ph) return nh;
              return mergeHotelEntry(ph, nh, false);
            });
          }
          if (Array.isArray(data.staff) && Array.isArray(prevData.staff)) {
            const prevStaffMap = new Map<string, any>();
            for (const ps of prevData.staff) {
              if (ps && ps.id) prevStaffMap.set(String(ps.id), ps);
            }
            data.staff = data.staff.map((ns: any) => {
              if (!ns || !ns.id) return ns;
              const ps = prevStaffMap.get(String(ns.id));
              if (!ps) return ns;
              return {
                ...ps,
                ...ns,
                password:
                  ns.password && ns.password !== "[REDACTED]" ? ns.password : ps.password,
                plainPassword:
                  ns.plainPassword && ns.plainPassword !== "[REDACTED]" ? ns.plainPassword : ps.plainPassword,
              };
            });
          }
        }

        // Compute caller privilege before room & HRM guards
        const callerRoleLower = String(caller.rawRole || callerRole || "").trim().toLowerCase();
        isPrivilegedAdmin =
          isSuperAdminCaller ||
          callerRoleLower === "admin" ||
          callerRoleLower === "owner" ||
          callerRoleLower === "hoteladmin" ||
          callerRoleLower === "superadmin";

        // Extract and strip transient explicit room deletion directive so it is never persisted
        const rawExplicitDelRoomIds: string[] = Array.isArray((data as any).explicitDeletedRoomIds)
          ? (data as any).explicitDeletedRoomIds.map((x: any) => String(x || "").trim()).filter(Boolean)
          : [];
        delete (data as any).explicitDeletedRoomIds;
        changedKeys.delete("explicitDeletedRoomIds");

        // Check whether caller is authorized to delete rooms for their tenant hotel
        const fallbackRoomHotelId =
          scopedSuperAdminHotelId ||
          (callerHotelId && callerHotelId.toUpperCase() !== "SUPERADMIN" ? callerHotelId : "");
        const callerCanDeleteRooms = (() => {
          if (isPrivilegedAdmin) return true;
          if (!fallbackRoomHotelId) return false;
          const hotelRoles: any[] = Array.isArray(prevData.rolePermissions)
            ? prevData.rolePermissions.filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === fallbackRoomHotelId))
            : [];
          const matchedRole = hotelRoles.find(
            (rp: any) => String(rp.roleName || "").trim().toLowerCase() === callerRoleLower
          );
          return Boolean(matchedRole?.modulePermissions?.rooms?.deleteCancel || callerRoleLower === "manager");
        })();
        const explicitDeletedRoomSet = new Set<string>(callerCanDeleteRooms ? rawExplicitDelRoomIds : []);

        // Protect rooms: ensure room sync is additive and non-destructive so client tabs with partial rooms never wipe existing rooms,
        // while honouring explicit tenant-scoped deletions sent in `explicitDeletedRoomIds` by authorized callers.
        if (Array.isArray(data.rooms) && Array.isArray(prevData.rooms)) {
          const allowAnyHotelDelete = isSuperAdminCaller && !scopedSuperAdminHotelId;
          const firstHotelId = Array.isArray(prevData.hotels) ? String(prevData.hotels[0]?.id || "") : "";
          const incomingIds = new Set(
            data.rooms
              .filter((r: any) => r && r.id)
              .map((r: any) => `${r.hotelId || fallbackRoomHotelId || ""}:${String(r.id).trim()}`)
          );
          const roomMap = new Map<string, any>();
          for (const r of prevData.rooms) {
            if (!r) continue;
            const rawHotelId = String(r.hotelId || "").trim();
            const hId = rawHotelId || firstHotelId || "";
            const rId = String(r.id || "").trim();
            const num = String(r.number || r.id || "").trim();
            const belongsToAuthorizedHotel =
              allowAnyHotelDelete ||
              (Boolean(fallbackRoomHotelId) &&
                (rawHotelId === fallbackRoomHotelId || (!rawHotelId && fallbackRoomHotelId === firstHotelId)));
            if (
              explicitDeletedRoomSet.size > 0 &&
              belongsToAuthorizedHotel &&
              ((rId && explicitDeletedRoomSet.has(rId)) || (num && explicitDeletedRoomSet.has(num)))
            ) {
              continue;
            }
            // If an existing room with the same id was renamed to a new room number in data.rooms, drop the old number entry
            if (rId && belongsToAuthorizedHotel && incomingIds.has(`${hId}:${rId}`)) {
              const incomingSameId = data.rooms.find(
                (nr: any) =>
                  nr &&
                  String(nr.id || "").trim() === rId &&
                  (String(nr.hotelId || "").trim() || fallbackRoomHotelId || firstHotelId || "") === hId
              );
              if (incomingSameId && String(incomingSameId.number || "").trim() !== num) {
                continue;
              }
            }
            if (num) roomMap.set(`${hId}:${num}`, r);
          }
          for (const r of data.rooms) {
            if (r) {
              const hId = String(r.hotelId || "").trim() || fallbackRoomHotelId || firstHotelId || "";
              const num = String(r.number || r.id || "").trim();
              if (num) {
                const key = `${hId}:${num}`;
                const prev = roomMap.get(key);
                roomMap.set(key, prev === r ? prev : { ...prev, ...r, hotelId: hId });
              }
            }
          }
          data.rooms = Array.from(roomMap.values());
        }

        // Backend RBAC & Last-Admin Protection for sensitive HRM/Role mutations

        if (!isPrivilegedAdmin && callerHotelId) {
          const hotelRoles: any[] = Array.isArray(prevData.rolePermissions)
            ? prevData.rolePermissions.filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === callerHotelId))
            : [];
          const matchedRolePerm = hotelRoles.find(
            (rp: any) => String(rp.roleName || "").trim().toLowerCase() === callerRoleLower
          );
          const canManageStaffOrRoles = Boolean(
            matchedRolePerm?.canManageStaff ||
            matchedRolePerm?.modulePermissions?.staff?.manage ||
            matchedRolePerm?.modulePermissions?.staff?.edit ||
            matchedRolePerm?.modulePermissions?.roles?.manage ||
            callerRoleLower === "manager"
          );

          if (Array.isArray(data.rolePermissions)) {
            const prevOwnRoles = hotelRoles;
            const nextOwnRoles = data.rolePermissions.filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === callerHotelId));
            if (JSON.stringify(prevOwnRoles) !== JSON.stringify(nextOwnRoles) && !canManageStaffOrRoles) {
              return { errorResponse: {
                status: 403,
                body: { success: false, error: `Forbidden: Role "${caller.rawRole || callerRole}" does not have permission to modify Staff Roles & Permissions.` },
              } };
            }
          }

          if (Array.isArray(data.staff)) {
            const prevOwnStaff = (Array.isArray(prevData.staff) ? prevData.staff : []).filter((s: any) => s && (!s.hotelId || s.hotelId === callerHotelId));
            const nextOwnStaff = data.staff.filter((s: any) => s && (!s.hotelId || s.hotelId === callerHotelId));
            if (prevOwnStaff.length !== nextOwnStaff.length && !canManageStaffOrRoles) {
              return { errorResponse: {
                status: 403,
                body: { success: false, error: `Forbidden: Role "${caller.rawRole || callerRole}" does not have permission to add or remove staff accounts.` },
              } };
            }
          }

          if (Array.isArray(data.leaveRequests)) {
            const prevOwnLeaves = (Array.isArray(prevData.leaveRequests) ? prevData.leaveRequests : []).filter((l: any) => l && (!l.hotelId || l.hotelId === callerHotelId));
            const prevLeaveMap = new Map(prevOwnLeaves.map((l: any) => [String(l.id), l]));
            const nextOwnLeaves = data.leaveRequests.filter((l: any) => l && (!l.hotelId || l.hotelId === callerHotelId));
            const attemptedApproval = nextOwnLeaves.some((nl: any) => {
              const pl: any = prevLeaveMap.get(String(nl.id));
              const nextStatus = String(nl.status || "");
              const prevStatus = String(pl?.status || "Pending");
              return nextStatus !== prevStatus && (nextStatus === "Approved" || nextStatus === "Rejected");
            });
            const canApproveLeaves = Boolean(
              canManageStaffOrRoles ||
              matchedRolePerm?.modulePermissions?.leaves?.approve ||
              matchedRolePerm?.modulePermissions?.staff?.approve
            );
            if (attemptedApproval && !canApproveLeaves) {
              return { errorResponse: {
                status: 403,
                body: { success: false, error: `Forbidden: Role "${caller.rawRole || callerRole}" is not authorized to approve or reject staff leave requests.` },
              } };
            }
          }
        }

        // Last-Admin & In-Use Role Protection on rolePermissions sync
        const roleGuardHotelId = scopedSuperAdminHotelId || callerHotelId;
        if (Array.isArray(data.rolePermissions) && roleGuardHotelId && roleGuardHotelId.toUpperCase() !== "SUPERADMIN") {
          const prevOwnRoles = (Array.isArray(prevData.rolePermissions) ? prevData.rolePermissions : [])
            .filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === roleGuardHotelId));
          const nextOwnRoles = data.rolePermissions.filter((rp: any) => rp && (!rp.hotelId || rp.hotelId === roleGuardHotelId));
          const hadAdminRole = prevOwnRoles.some((rp: any) => String(rp.roleName || "").trim().toLowerCase() === "admin");
          const hasAdminRole = nextOwnRoles.some((rp: any) => String(rp.roleName || "").trim().toLowerCase() === "admin");
          if (hadAdminRole && !hasAdminRole) {
            return { errorResponse: {
              status: 400,
              body: { success: false, error: "Protected System Role: The Admin role cannot be deleted." },
            } };
          }
        }

        // Super Admin credentials & transient cascade-delete directives can never be persisted in pms_app_state
        delete (data as any).superAdminPass;
        delete (data as any).superAdminEmail;
        const rawExplicitDelInvIds: string[] = Array.isArray((data as any).explicitDeletedInvoiceIds)
          ? (data as any).explicitDeletedInvoiceIds.map((x: any) => String(x || "").trim()).filter(Boolean)
          : [];
        const rawExplicitDelBkgIds: string[] = Array.isArray((data as any).explicitDeletedBookingIds)
          ? (data as any).explicitDeletedBookingIds.map((x: any) => String(x || "").trim()).filter(Boolean)
          : [];
        delete (data as any).explicitDeletedInvoiceIds;
        delete (data as any).explicitDeletedBookingIds;
        changedKeys.delete("explicitDeletedInvoiceIds");
        changedKeys.delete("explicitDeletedBookingIds");
        const explicitDeletedInvSet = new Set<string>(isPrivilegedAdmin ? rawExplicitDelInvIds : []);
        const explicitDeletedBkgSet = new Set<string>(isPrivilegedAdmin ? rawExplicitDelBkgIds : []);

        if (!scopedSuperAdminHotelId && data.systemWebsite && typeof data.systemWebsite === "object" && prevData.systemWebsite) {
          data.systemWebsite = preserveGatewaySecretsFromPrev(prevData.systemWebsite, data.systemWebsite);
        }

  return {
    explicitDeletedInvSet,
    explicitDeletedBkgSet,
    isPrivilegedAdmin,
    isSuperAdminCaller,
    scopedSuperAdminHotelId: scopedSuperAdminHotelId || undefined,
  };
}
