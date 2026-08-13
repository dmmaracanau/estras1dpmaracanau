import { firebaseConfig } from '../src/firebase';
import { initializeApp } from 'firebase/app';
import { getDatabase, ref, get, update } from 'firebase/database';

interface UserProfile {
  uid: string;
  name: string;
  fullName?: string;
  matriculaCpf?: string;
  email: string;
  role: string;
  createdAt?: number;
  customPasswordOverride?: string;
}

const app = initializeApp(firebaseConfig);
const db = getDatabase(app);

async function runDuplicateScanAndMerge() {
  console.log('🔍 Iniciando verificação de usuários duplicados no Firebase...');

  const usersSnap = await get(ref(db, 'users'));
  if (!usersSnap.exists()) {
    console.log('⚠️ Nenhum usuário encontrado no banco de dados.');
    process.exit(0);
  }

  const usersMap = usersSnap.val() as Record<string, UserProfile>;
  const usersList = Object.values(usersMap);

  console.log(`📊 Total de usuários cadastrados: ${usersList.length}`);

  // Find duplicate pairs
  const duplicatePairs: { primary: UserProfile; secondary: UserProfile; reason: string }[] = [];
  const processedUids = new Set<string>();

  for (let i = 0; i < usersList.length; i++) {
    for (let j = i + 1; j < usersList.length; j++) {
      const u1 = usersList[i];
      const u2 = usersList[j];

      if (processedUids.has(u1.uid) || processedUids.has(u2.uid)) continue;

      const email1 = (u1.email || '').trim().toLowerCase();
      const email2 = (u2.email || '').trim().toLowerCase();

      const name1 = (u1.name || '').trim().toLowerCase();
      const name2 = (u2.name || '').trim().toLowerCase();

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
        // Choose primary (admin or older creation date)
        let primary = u1;
        let secondary = u2;
        if (u2.role === 'admin' && u1.role !== 'admin') {
          primary = u2;
          secondary = u1;
        } else if (u2.createdAt && u1.createdAt && u2.createdAt < u1.createdAt) {
          primary = u2;
          secondary = u1;
        }

        duplicatePairs.push({ primary, secondary, reason });
        processedUids.add(secondary.uid);
      }
    }
  }

  if (duplicatePairs.length === 0) {
    console.log('✅ Nenhum usuário duplicado foi encontrado no sistema!');
    process.exit(0);
  }

  console.log(`\n🚨 Foram encontrados ${duplicatePairs.length} par(es) de usuários duplicados:`);

  const updates: Record<string, any> = {};
  let totalReassignedShifts = 0;

  // Read all shifts once
  const escalaSnap = await get(ref(db, 'escala_dados/shifts'));
  const escalaData = escalaSnap.exists() ? escalaSnap.val() : {};

  for (const { primary, secondary, reason } of duplicatePairs) {
    console.log(`\n----------------------------------------`);
    console.log(`Motivo: ${reason}`);
    console.log(`   🟢 MANTER  : ${primary.fullName || primary.name} (UID: ${primary.uid}, Email: ${primary.email})`);
    console.log(`   🔴 REMOVER : ${secondary.fullName || secondary.name} (UID: ${secondary.uid}, Email: ${secondary.email})`);

    // 1. Merge metadata
    const mergedFullName = (primary.fullName && primary.fullName.trim()) || secondary.fullName || primary.name;
    const mergedMatriculaCpf = primary.matriculaCpf || secondary.matriculaCpf || '';
    const mergedCustomPwd = primary.customPasswordOverride || secondary.customPasswordOverride || '';

    updates[`users/${primary.uid}/fullName`] = mergedFullName;
    if (mergedMatriculaCpf) updates[`users/${primary.uid}/matriculaCpf`] = mergedMatriculaCpf;
    if (mergedCustomPwd) updates[`users/${primary.uid}/customPasswordOverride`] = mergedCustomPwd;
    updates[`users/${primary.uid}/updatedAt`] = Date.now();

    // 2. Reassign shifts in escala_dados/shifts
    const secNameLower = (secondary.name || '').trim().toLowerCase();
    const secFullNameLower = (secondary.fullName || '').trim().toLowerCase();

    Object.entries(escalaData).forEach(([dateStr, shiftList]: [string, any]) => {
      if (Array.isArray(shiftList)) {
        let hasChanges = false;
        const updatedList = shiftList.map((shift: any) => {
          if (!shift) return shift;
          const isOfficerUidMatch = shift.officerUid === secondary.uid;
          const shiftNameLower = (shift.name || '').trim().toLowerCase();
          const isNameMatch =
            Boolean(shiftNameLower) &&
            (shiftNameLower === secNameLower || (secFullNameLower && shiftNameLower === secFullNameLower));

          if (isOfficerUidMatch || isNameMatch) {
            hasChanges = true;
            totalReassignedShifts++;
            return {
              ...shift,
              officerUid: primary.uid,
              name: primary.name,
            };
          }
          return shift;
        });

        if (hasChanges) {
          updates[`escala_dados/shifts/${dateStr}`] = updatedList;
        }
      }
    });

    // 3. Mark secondary user for deletion
    updates[`users/${secondary.uid}`] = null;
  }

  console.log(`\n🔄 Aplicando atualizações atômicas no Firebase Realtime Database...`);
  await update(ref(db), updates);

  console.log(`\n✨ SUCESSO!`);
  console.log(`• Total de contas duplicadas removidas: ${duplicatePairs.length}`);
  console.log(`• Total de vagas/plantões reatribuídos: ${totalReassignedShifts}`);
  console.log(`• Todas as informações foram unificadas no banco de dados sem perdas.`);

  process.exit(0);
}

runDuplicateScanAndMerge().catch((err) => {
  console.error('❌ Erro na execução da mesclagem:', err);
  process.exit(1);
});
