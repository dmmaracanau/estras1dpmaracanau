import { ref, get, update } from 'firebase/database';
import { db } from '../firebase';
import { UserProfile, Shift } from '../types';

export interface DuplicatePair {
  primaryUser: UserProfile;
  secondaryUser: UserProfile;
  reason: string;
}

/**
 * Scans a list of users and finds duplicate pairs based on:
 * - Matching normalized email
 * - Matching Matrícula or CPF
 * - Matching name or full name
 */
export function findDuplicateUsers(users: UserProfile[]): DuplicatePair[] {
  const duplicates: DuplicatePair[] = [];
  const seenPairs = new Set<string>();

  for (let i = 0; i < users.length; i++) {
    for (let j = i + 1; j < users.length; j++) {
      const u1 = users[i];
      const u2 = users[j];

      const pairKey = [u1.uid, u2.uid].sort().join('_');
      if (seenPairs.has(pairKey)) continue;

      const email1 = u1.email.trim().toLowerCase();
      const email2 = u2.email.trim().toLowerCase();

      const name1 = u1.name.trim().toLowerCase();
      const name2 = u2.name.trim().toLowerCase();

      const fullName1 = (u1.fullName || '').trim().toLowerCase();
      const fullName2 = (u2.fullName || '').trim().toLowerCase();

      const mat1 = (u1.matriculaCpf || '').replace(/\D/g, '');
      const mat2 = (u2.matriculaCpf || '').replace(/\D/g, '');

      let reason = '';

      if (email1 && email2 && email1 === email2) {
        reason = 'E-mail idêntico';
      } else if (mat1 && mat2 && mat1.length >= 5 && mat1 === mat2) {
        reason = 'Matrícula/CPF idêntico';
      } else if (
        (name1 && name2 && name1 === name2) ||
        (fullName1 && fullName2 && fullName1.length >= 3 && fullName1 === fullName2)
      ) {
        reason = 'Nome idêntico';
      }

      if (reason) {
        seenPairs.add(pairKey);
        // Decide default primary: older user (earlier createdAt) or user with admin role or more fields filled
        let primary = u1;
        let secondary = u2;

        if (u2.role === 'admin' && u1.role !== 'admin') {
          primary = u2;
          secondary = u1;
        } else if (u2.createdAt && u1.createdAt && u2.createdAt < u1.createdAt) {
          primary = u2;
          secondary = u1;
        }

        duplicates.push({
          primaryUser: primary,
          secondaryUser: secondary,
          reason,
        });
      }
    }
  }

  return duplicates;
}

/**
 * Atomically merges secondaryUser into primaryUser in Firebase Realtime Database.
 * - Enriches primaryUser with any missing fields (fullName, matriculaCpf, etc.)
 * - Reassigns all shifts/vagas from secondaryUser to primaryUser (both officerUid and name)
 * - Deletes secondaryUser record
 */
export async function mergeUsersAtomically(
  primaryUid: string,
  secondaryUid: string,
  allUsers: UserProfile[]
): Promise<{ success: boolean; reassignedShiftsCount: number; message: string }> {
  if (!primaryUid || !secondaryUid || primaryUid === secondaryUid) {
    throw new Error('IDs dos usuários primário e secundário devem ser distintos e válidos.');
  }

  const primaryUser = allUsers.find((u) => u.uid === primaryUid);
  const secondaryUser = allUsers.find((u) => u.uid === secondaryUid);

  if (!primaryUser || !secondaryUser) {
    throw new Error('Um ou ambos os usuários não foram encontrados no banco de dados.');
  }

  const updates: Record<string, any> = {};

  // 1. Merge metadata fields into primaryUser
  const mergedFullName =
    (primaryUser.fullName && primaryUser.fullName.trim()) ||
    secondaryUser.fullName ||
    primaryUser.name;

  const mergedMatriculaCpf = primaryUser.matriculaCpf || secondaryUser.matriculaCpf || '';
  const mergedCustomPwd = primaryUser.customPasswordOverride || secondaryUser.customPasswordOverride || '';

  updates[`users/${primaryUid}/fullName`] = mergedFullName;
  if (mergedMatriculaCpf) updates[`users/${primaryUid}/matriculaCpf`] = mergedMatriculaCpf;
  if (mergedCustomPwd) updates[`users/${primaryUid}/customPasswordOverride`] = mergedCustomPwd;
  updates[`users/${primaryUid}/updatedAt`] = Date.now();

  let reassignedShiftsCount = 0;

  // 2. Scan escala_dados/shifts for shifts belonging to secondaryUser
  const escalaRef = ref(db, 'escala_dados/shifts');
  const escalaSnap = await get(escalaRef);

  if (escalaSnap.exists()) {
    const escalaShiftsByDate = escalaSnap.val(); // { "2026-07-30": [ Shift, Shift, ... ] }
    const secNameLower = (secondaryUser.name || '').trim().toLowerCase();
    const secFullNameLower = (secondaryUser.fullName || '').trim().toLowerCase();

    Object.entries(escalaShiftsByDate).forEach(([dateStr, shiftList]: [string, any]) => {
      if (Array.isArray(shiftList)) {
        let hasChangesInDate = false;
        const updatedList = shiftList.map((shift: Shift) => {
          if (!shift) return shift;

          const isOfficerUidMatch = shift.officerUid === secondaryUid;
          const shiftNameLower = (shift.name || '').trim().toLowerCase();
          const isNameMatch =
            Boolean(shiftNameLower) &&
            (shiftNameLower === secNameLower || (secFullNameLower && shiftNameLower === secFullNameLower));

          if (isOfficerUidMatch || isNameMatch) {
            hasChangesInDate = true;
            reassignedShiftsCount++;
            return {
              ...shift,
              officerUid: primaryUid,
              name: primaryUser.name,
            };
          }
          return shift;
        });

        if (hasChangesInDate) {
          updates[`escala_dados/shifts/${dateStr}`] = updatedList;
        }
      }
    });
  }

  // 3. Scan legacy shifts path if present
  const legacyShiftsRef = ref(db, 'shifts');
  const legacySnap = await get(legacyShiftsRef);

  if (legacySnap.exists()) {
    const legacyShiftsData = legacySnap.val();
    const secNameLower = (secondaryUser.name || '').trim().toLowerCase();
    const secFullNameLower = (secondaryUser.fullName || '').trim().toLowerCase();

    Object.entries(legacyShiftsData).forEach(([shiftId, shiftObj]: [string, any]) => {
      if (shiftObj) {
        const isOfficerUidMatch = shiftObj.officerUid === secondaryUid;
        const shiftNameLower = (shiftObj.name || '').trim().toLowerCase();
        const isNameMatch =
          Boolean(shiftNameLower) &&
          (shiftNameLower === secNameLower || (secFullNameLower && shiftNameLower === secFullNameLower));

        if (isOfficerUidMatch || isNameMatch) {
          updates[`shifts/${shiftId}/officerUid`] = primaryUid;
          updates[`shifts/${shiftId}/name`] = primaryUser.name;
        }
      }
    });
  }

  // 4. Delete secondary user entry atomically
  updates[`users/${secondaryUid}`] = null;

  // Execute atomic update across all paths in Realtime Database
  await update(ref(db), updates);

  return {
    success: true,
    reassignedShiftsCount,
    message: `Usuários unificados com sucesso! ${reassignedShiftsCount} vaga(s)/plantão(ões) transferido(s) para a conta de ${primaryUser.fullName || primaryUser.name}.`,
  };
}
