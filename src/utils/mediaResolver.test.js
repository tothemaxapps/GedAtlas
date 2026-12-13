import { describe, it, expect } from 'vitest';
import {
  isSafeMediaUrl,
  resolveMediaUrl,
  isPdfPath
} from './mediaResolver';

describe('mediaResolver — sécurité des URLs', () => {
  it('autorise les schémas sûrs et les chemins relatifs', () => {
    expect(isSafeMediaUrl('https://example.org/acte.jpg')).toBe(true);
    expect(isSafeMediaUrl('http://localhost:5173/img.png')).toBe(true);
    expect(isSafeMediaUrl('blob:http://localhost:5173/1234')).toBe(true);
    expect(isSafeMediaUrl('asset://localhost/path/to/img.jpg')).toBe(true);
    expect(isSafeMediaUrl('data:image/png;base64,AAAA')).toBe(true);
    expect(isSafeMediaUrl('actes/naissance.jpg')).toBe(true);
  });

  it('bloque les schémas dangereux (javascript, data:text/html, protocol-relative)', () => {
    expect(isSafeMediaUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeMediaUrl('  JAVASCRIPT:alert(1)')).toBe(false);
    expect(isSafeMediaUrl('vbscript:msgbox(1)')).toBe(false);
    expect(isSafeMediaUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeMediaUrl('//evil.example/payload.js')).toBe(false);
    expect(isSafeMediaUrl('')).toBe(false);
  });
});

describe('mediaResolver — résolution des chemins locaux', () => {
  const mockIndex = {
    byRelPath: {
      'ad32/naissance_1901.jpg': 'asset://localhost/media/ad32/naissance_1901.jpg',
      'contrat_1890.pdf': 'asset://localhost/media/contrat_1890.pdf'
    },
    byName: {
      'naissance_1901.jpg': 'asset://localhost/media/ad32/naissance_1901.jpg',
      'contrat_1890.pdf': 'asset://localhost/media/contrat_1890.pdf'
    }
  };

  it('résout les chemins Windows, Unix et par nom de fichier', () => {
    expect(resolveMediaUrl('C:\\Users\\Alice\\Documents\\ad32\\naissance_1901.jpg', mockIndex)).toBe(
      'asset://localhost/media/ad32/naissance_1901.jpg'
    );
    expect(resolveMediaUrl('/autre/dossier/contrat_1890.pdf', mockIndex)).toBe(
      'asset://localhost/media/contrat_1890.pdf'
    );
    expect(resolveMediaUrl('javascript:alert(1)', mockIndex)).toBe('');
  });

  it('détecte correctement les fichiers PDF', () => {
    expect(isPdfPath('contrat_1890.pdf')).toBe(true);
    expect(isPdfPath('https://example.org/doc.PDF?page=1')).toBe(true);
    expect(isPdfPath('acte.jpg')).toBe(false);
  });
});
