const fs = require('node:fs/promises');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const env = require('../config/env');
const v = require('../utils/validation');

function decode(image) {
  v.object(image, 'Imagem');
  const content = v.text(image.content, 'content da imagem', 3000000);
  const dataUrl = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.*)$/s.exec(content);
  const type = image.type || dataUrl?.[1];
  const base64 = dataUrl ? dataUrl[2] : content;
  if (!['image/png', 'image/jpeg', 'image/jpg', 'image/webp'].includes(type)) v.fail('Imagem deve ser PNG, JPEG ou WebP.');
  if (!/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(base64)) v.fail('Base64 da imagem inválido.');
  const buffer = Buffer.from(base64, 'base64');
  if (!buffer.length || buffer.length > 2 * 1024 * 1024) v.fail('Cada imagem deve ter até 2 MB.');
  const png = buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const jpeg = buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  const webp = buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  if (!((type === 'image/png' && png) || (['image/jpeg', 'image/jpg'].includes(type) && jpeg) || (type === 'image/webp' && webp))) v.fail('O conteúdo não corresponde ao tipo da imagem.');
  return { buffer, extension: png ? 'png' : jpeg ? 'jpg' : 'webp' };
}

async function save(image, newFiles) {
  const { buffer, extension } = decode(image);
  const filename = `${randomUUID()}.${extension}`;
  await fs.mkdir(env.uploadDir, { recursive: true });
  const file = path.join(env.uploadDir, filename);
  newFiles.push(`/uploads/${filename}`);
  await fs.writeFile(file, buffer, { flag: 'wx' });
  return `/uploads/${filename}`;
}

async function remove(files) {
  for (const file of files) {
    // Apenas arquivos gerados pela API podem ser excluídos.
    if (!/^\/uploads\/[a-f0-9-]+\.(png|jpg|webp)$/.test(file)) continue;
    await fs.unlink(path.join(env.uploadDir, path.basename(file))).catch(error => {
      if (error.code !== 'ENOENT') console.error(JSON.stringify({ event: 'image_cleanup_failed', code: error.code }));
    });
  }
}

module.exports = { save, remove };
