import { Camera, CameraResultType, CameraSource } from '@capacitor/camera';

/**
 * Ouvre directement l'appareil photo natif du téléphone (avec ses propres
 * options : flash, mode scan document si le fabricant le propose, etc.)
 * et renvoie l'image capturée en base64 (data URL), ou null si annulé.
 */
export async function takePhoto(): Promise<string | null> {
  try {
    const photo = await Camera.getPhoto({
      resultType: CameraResultType.DataUrl,
      source: CameraSource.Camera,
      quality: 85,
    });
    return photo.dataUrl || null;
  } catch (error) {
    // L'utilisateur a annulé, ou permission refusée : on ignore silencieusement
    console.log('Prise de photo annulée ou refusée:', error);
    return null;
  }
}
