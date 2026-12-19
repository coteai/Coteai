export interface CompressedFileResult {
  blob: Blob;
  dataUrl: string;
  mimeType: string;
  isPdf: boolean;
}

/**
 * Lê um arquivo de imagem ou PDF, redimensiona imagens no navegador para ~1280px
 * com compressão JPEG leve (ideal para 4G no celular) e devolve Blob + DataURL.
 */
export async function compressInspectionFile(
  file: File,
  maxWidth = 1280,
  quality = 0.72
): Promise<CompressedFileResult> {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');

  if (isPdf) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Falha ao ler o arquivo PDF.'));
      reader.readAsDataURL(file);
    });
    return {
      blob: file,
      dataUrl,
      mimeType: 'application/pdf',
      isPdf: true,
    };
  }

  return new Promise<CompressedFileResult>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Canvas indisponível para processamento da foto.'));
          return;
        }

        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(objectUrl);
            if (!blob) {
              reject(new Error('Falha ao comprimir a imagem.'));
              return;
            }
            resolve({
              blob,
              dataUrl,
              mimeType: 'image/jpeg',
              isPdf: false,
            });
          },
          'image/jpeg',
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Arquivo de imagem inválido ou formato não suportado.'));
    };

    img.src = objectUrl;
  });
}
