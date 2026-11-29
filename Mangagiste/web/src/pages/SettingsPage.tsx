import React from 'react';
import { useAuth } from '../contexts/AuthContext';
import { X, User as UserIcon, Mail, IdCard } from 'lucide-react';

interface SettingsPageProps {
  onClose: () => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({ onClose }) => {
  const { user } = useAuth();

  if (!user) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="bg-blue-600 text-white p-4 flex items-center justify-between sticky top-0">
          <h2 className="text-2xl font-bold">Paramètres</h2>
          <button
            onClick={onClose}
            className="text-white hover:bg-blue-700 p-2 rounded transition-colors"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-gradient-to-r from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200">
            <h3 className="text-lg font-bold text-blue-900 mb-4">
              Informations du compte
            </h3>

            <div className="space-y-4">
              <div className="flex items-start gap-3">
                <div className="bg-blue-600 p-2 rounded-lg">
                  <IdCard size={20} className="text-white" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    ID de connexion
                  </label>
                  <div className="bg-white px-4 py-3 rounded-lg border-2 border-blue-300 font-mono text-lg font-bold text-blue-900">
                    {user.userId || 'Non défini (ancien compte)'}
                  </div>
                  <p className="text-xs text-blue-700 mt-1">
                    {user.userId 
                      ? 'Utilisez cet ID pour vous connecter rapidement'
                      : 'Connectez-vous à nouveau pour obtenir votre ID'
                    }
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="bg-green-600 p-2 rounded-lg">
                  <UserIcon size={20} className="text-white" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Nom d'utilisateur
                  </label>
                  <div className="bg-white px-4 py-2 rounded-lg border border-gray-300">
                    {user.username}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="bg-purple-600 p-2 rounded-lg">
                  <Mail size={20} className="text-white" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Email
                  </label>
                  <div className="bg-white px-4 py-2 rounded-lg border border-gray-300 break-all">
                    {user.email}
                  </div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <div className="bg-orange-600 p-2 rounded-lg">
                  <UserIcon size={20} className="text-white" />
                </div>
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Date d'inscription
                  </label>
                  <div className="bg-white px-4 py-2 rounded-lg border border-gray-300">
                    {new Date(user.createdAt).toLocaleDateString('fr-FR', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit'
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <h4 className="font-semibold text-yellow-900 mb-2">
              💡 Astuce
            </h4>
            <p className="text-sm text-yellow-800">
              {user.userId ? (
                <>
                  Conservez votre ID de connexion <span className="font-bold">{user.userId}</span> dans un endroit sûr. 
                  Vous pouvez l'utiliser à la place de votre email pour vous connecter plus rapidement.
                </>
              ) : (
                <>
                  Déconnectez-vous et reconnectez-vous avec votre email pour obtenir automatiquement un ID de connexion.
                </>
              )}
            </p>
          </div>

          <div className="bg-gray-50 border border-gray-200 rounded-lg p-4">
            <h4 className="font-semibold text-gray-700 mb-2">
              📊 Stockage des données
            </h4>
            <p className="text-sm text-gray-600">
              Toutes vos données sont stockées localement sur votre appareil via IndexedDB. 
              Aucune information n'est envoyée à un serveur externe.
            </p>
          </div>
        </div>

        <div className="p-6 border-t border-gray-200 bg-gray-50">
          <button
            onClick={onClose}
            className="w-full bg-blue-600 text-white py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
