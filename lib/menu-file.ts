// The backend enforces the same rules; checking first spares a failed upload.
export const menuImageTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
export const menuAccept = ['application/pdf', ...menuImageTypes].join(',');
const maxPdfBytes = 10 * 1024 * 1024;
const maxImageBytes = 20 * 1024 * 1024;

/** Why `file` cannot be uploaded as a menu, or null when it can. */
export const menuFileError = (file: Pick<File, 'type' | 'size'>): string | null => {
  if (file.type === 'application/pdf') {
    return file.size > maxPdfBytes ? 'Die PDF-Datei darf höchstens 10 MB groß sein.' : null;
  }
  if (menuImageTypes.includes(file.type)) {
    return file.size > maxImageBytes ? 'Das Bild darf höchstens 20 MB groß sein.' : null;
  }
  return 'Bitte die Speisekarte als PDF oder Bild (JPG, PNG, WebP, AVIF) hochladen.';
};
