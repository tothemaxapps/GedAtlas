import { convertFileSrc, isTauri } from '@tauri-apps/api/core';

const MEDIA_EXTENSIONS = new Set([
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'bmp', 'svg', 'tif', 'tiff', 'pdf'
]);

function normalizePath(p) {
  return String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').trim();
}

function getExtension(name) {
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
}

function getBasename(p) {
  const norm = normalizePath(p);
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

/**
 * Recursively index files from a Tauri-selected directory.
 */
export async function pickTauriMediaFolder() {
  if (!isTauri()) return null;
  const { open } = await import('@tauri-apps/plugin-dialog');
  const { readDir } = await import('@tauri-apps/plugin-fs');

  const selected = await open({
    directory: true,
    multiple: false,
    title: 'Choisir le dossier des médias et actes (.jpg, .png, .pdf)'
  });

  if (!selected || typeof selected !== 'string') return null;

  const byRelPath = {};
  const byName = {};
  let count = 0;

  async function walk(dirPath, relPrefix, depth) {
    if (depth > 6) return;
    const entries = await readDir(dirPath);
    for (const entry of entries) {
      if (!entry.name || entry.name.startsWith('.')) continue;
      const sep = dirPath.endsWith('/') || dirPath.endsWith('\\') ? '' : '/';
      const fullPath = `${dirPath}${sep}${entry.name}`;
      const relPath = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

      if (entry.isDirectory) {
        await walk(fullPath, relPath, depth + 1);
      } else if (entry.isFile && MEDIA_EXTENSIONS.has(getExtension(entry.name))) {
        const assetUrl = convertFileSrc(fullPath);
        byRelPath[relPath.toLowerCase()] = assetUrl;
        const baseLower = entry.name.toLowerCase();
        if (!byName[baseLower]) {
          byName[baseLower] = assetUrl;
        }
        count++;
      }
    }
  }

  await walk(selected, '', 0);

  return {
    folderName: getBasename(selected) || selected,
    folderPath: selected,
    count,
    byRelPath,
    byName,
    objectUrls: []
  };
}

/**
 * Index files from a browser <input webkitdirectory> FileList.
 */
export function indexBrowserMediaFiles(fileList) {
  if (!fileList || fileList.length === 0) return null;
  const byRelPath = {};
  const byName = {};
  const objectUrls = [];
  let count = 0;
  let folderName = 'Dossier local';

  for (const file of Array.from(fileList)) {
    if (!MEDIA_EXTENSIONS.has(getExtension(file.name))) continue;
    const rel = normalizePath(file.webkitRelativePath || file.name);
    if (count === 0 && rel.includes('/')) {
      folderName = rel.split('/')[0];
    }
    const url = URL.createObjectURL(file);
    objectUrls.push(url);

    // Strip top-level folder name so both "sub/img.jpg" and "folder/sub/img.jpg" match
    const relWithoutRoot = rel.includes('/') ? rel.split('/').slice(1).join('/') : rel;
    byRelPath[rel.toLowerCase()] = url;
    if (relWithoutRoot) {
      byRelPath[relWithoutRoot.toLowerCase()] = url;
    }
    const baseLower = file.name.toLowerCase();
    if (!byName[baseLower]) {
      byName[baseLower] = url;
    }
    count++;
  }

  return {
    folderName,
    folderPath: '',
    count,
    byRelPath,
    byName,
    objectUrls
  };
}

export function isSafeMediaUrl(url) {
  if (!url) return false;
  const trimmed = String(url).trim();
  if (!trimmed) return false;
  // Block dangerous schemes (javascript:, vbscript:, data:text/html, file:, etc.)
  const schemeMatch = trimmed.match(/^([a-zA-Z][a-zA-Z0-9+.-]*):/);
  if (!schemeMatch) {
    // Relative path without scheme
    return !trimmed.startsWith('//');
  }
  const scheme = schemeMatch[1].toLowerCase();
  if (scheme === 'data') {
    return /^data:image\/(png|jpeg|jpg|gif|webp|bmp);base64,/i.test(trimmed);
  }
  return ['http', 'https', 'blob', 'asset', 'tauri'].includes(scheme);
}

export function resolveMediaUrl(rawPath, mediaIndex) {
  if (!rawPath) return '';
  const trimmed = String(rawPath).trim();
  if (/^(https?:|blob:|data:|asset:|tauri:)/i.test(trimmed)) {
    return isSafeMediaUrl(trimmed) ? trimmed : '';
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^[a-zA-Z]:[\\/]/.test(trimmed)) {
    // Reject unknown/dangerous URI schemes like javascript: while allowing Windows drive letters (C:\...)
    return '';
  }
  if (!mediaIndex) return trimmed;

  const norm = normalizePath(trimmed).toLowerCase();
  if (mediaIndex.byRelPath[norm]) {
    return mediaIndex.byRelPath[norm];
  }

  // Try matching trailing path segments (e.g. C:/Users/.../actes/naissance.jpg -> actes/naissance.jpg)
  const parts = norm.split('/');
  for (let i = 1; i < parts.length; i++) {
    const suffix = parts.slice(i).join('/');
    if (mediaIndex.byRelPath[suffix]) {
      return mediaIndex.byRelPath[suffix];
    }
  }

  const base = getBasename(trimmed).toLowerCase();
  if (mediaIndex.byName[base]) {
    return mediaIndex.byName[base];
  }

  return trimmed;
}

export function isPdfPath(pathOrUrl) {
  return /\.pdf(\?.*)?$/i.test(String(pathOrUrl || ''));
}
