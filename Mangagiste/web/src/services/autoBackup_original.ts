import { db } from '../db/database';

interface BackupData {
  exportDate: string;
  version: number;
  users: any[];
  mangas: any[];
}

class AutoBackupService {
  private readonly BACKUP_KEY = 'mangagiste_auto_backup';
  private readonly BACKUP_TIMESTAMP_KEY = 'mangagiste_last_backup';

  // Sauvegarder toutes les données
  async createBackup(): Promise<boolean> {
    try {
      console.log('🔄 Création sauvegarde automatique...');

      // Récupérer tous les utilisateurs
      const users = await db.users.toArray();
      
      // Récupérer tous les mangas
      const mangas = await db.mangas.toArray();

      const backupData: BackupData = {
        exportDate: new Date().toISOString(),
        version: 1,
        users: users,
        mangas: mangas,
      };

      // Sauvegarder dans localStorage
      const dataStr = JSON.stringify(backupData);
      localStorage.setItem(this.BACKUP_KEY, dataStr);
      localStorage.setItem(this.BACKUP_TIMESTAMP_KEY, new Date().toISOString());

      console.log(`✅ Sauvegarde créée: ${users.length} users, ${mangas.length} mangas`);
      return true;
    } catch (error) {
      console.error('❌ Erreur sauvegarde:', error);
      return false;
    }
  }

  // Télécharger la sauvegarde en fichier JSON
  downloadBackup(): void {
    try {
      const backupStr = localStorage.getItem(this.BACKUP_KEY);
      
      if (!backupStr) {
        alert('Aucune sauvegarde trouvée');
        return;
      }

      const backupData = JSON.parse(backupStr);
      const dataBlob = new Blob([JSON.stringify(backupData, null, 2)], {
        type: 'application/json',
      });
      
      const url = URL.createObjectURL(dataBlob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `mangagiste-backup-${new Date().toISOString().split('T')[0]}.json`;
      link.click();
      URL.revokeObjectURL(url);

      alert(`✅ Sauvegarde téléchargée !\n\n${backupData.users.length} utilisateurs\n${backupData.mangas.length} mangas`);
    } catch (error) {
      console.error('❌ Erreur téléchargement:', error);
      alert('Erreur lors du téléchargement');
    }
  }

  // Restaurer depuis localStorage
  async restoreFromLocalStorage(): Promise<boolean> {
    try {
      const backupStr = localStorage.getItem(this.BACKUP_KEY);
      
      if (!backupStr) {
        console.log('Aucune sauvegarde locale trouvée');
        return false;
      }

      const backupData: BackupData = JSON.parse(backupStr);
      console.log(`📦 Sauvegarde trouvée: ${backupData.users.length} users, ${backupData.mangas.length} mangas`);

      // Vérifier si la DB est vide
      const currentUsers = await db.users.count();
      const currentMangas = await db.mangas.count();

      if (currentUsers > 0 || currentMangas > 0) {
        console.log('⚠️ Des données existent déjà, restauration annulée');
        return false;
      }

      // Restaurer les utilisateurs
      if (backupData.users.length > 0) {
        await db.users.bulkAdd(backupData.users);
        console.log(`✅ ${backupData.users.length} utilisateurs restaurés`);
      }

      // Restaurer les mangas
      if (backupData.mangas.length > 0) {
        await db.mangas.bulkAdd(backupData.mangas);
        console.log(`✅ ${backupData.mangas.length} mangas restaurés`);
      }

      alert(`🎉 Restauration réussie !\n\n${backupData.users.length} utilisateurs\n${backupData.mangas.length} mangas\n\nVeuillez recharger la page.`);
      return true;
    } catch (error) {
      console.error('❌ Erreur restauration:', error);
      alert('Erreur lors de la restauration');
      return false;
    }
  }

  // Obtenir la date de la dernière sauvegarde
  getLastBackupDate(): Date | null {
    const timestamp = localStorage.getItem(this.BACKUP_TIMESTAMP_KEY);
    return timestamp ? new Date(timestamp) : null;
  }

  // Vérifier si une sauvegarde existe
  hasBackup(): boolean {
    return localStorage.getItem(this.BACKUP_KEY) !== null;
  }

  // Obtenir les stats de la sauvegarde
  getBackupStats(): { users: number; mangas: number; date: string } | null {
    try {
      const backupStr = localStorage.getItem(this.BACKUP_KEY);
      if (!backupStr) return null;

      const backupData: BackupData = JSON.parse(backupStr);
      return {
        users: backupData.users.length,
        mangas: backupData.mangas.length,
        date: backupData.exportDate,
      };
    } catch {
      return null;
    }
  }
}

export const autoBackup = new AutoBackupService();
